import type { Colleague } from "@workspace/browser-backend";
import {
  deleteColleague,
  listColleagues,
  relayReadReply,
  relayReceive,
  relayReply,
  relayRevoke,
  relayShare,
  saveColleague,
} from "./backend-client";
import { relayFailureMessage } from "./share-create";

/*
 * Two people exchange their sharing keys once:
 *   1. The inviter uploads their name and public key, encrypted with a key that only
 *      the link holds (after `#`, which is never sent to a server).
 *   2. The colleague opens the link and leaves their own name and key as a reply,
 *      encrypted with the same key.
 *   3. The inviter's app collects the reply and removes the invite from the relay.
 * Someone who intercepts the link could still answer in the colleague's place. The
 * check code (`colleagueCheckCode`) exists to notice that.
 */

const INVITE = "ppro-invite-v1";
const REPLY = "ppro-invite-reply-v1";
const INVITE_HOURS = 7 * 24;
const MAX_NAME_LENGTH = 100;
const PUBLIC_KEY = /^[A-Za-z0-9_-]{43}$/;

export interface Person {
  key: string;
  name: string;
}

export interface ColleagueInvite {
  token: string;
  linkKey: string;
  from: Person;
}

/** What is kept, inside the encrypted database, while an invite is open. */
interface OpenInvite {
  token: string;
  revokeToken: string;
  linkKey: string;
  expiresAt: string;
}

export type InviteReply = { colleagueId: number } & (
  { status: "waiting" | "expired" | "unreadable" } | { status: "accepted"; name: string; theirName: string }
);

async function lock(type: string, person: Person, linkKey: string): Promise<string> {
  const { base64urlToBytes, encryptAesGcm } = await import("@workspace/crypto");
  const message = JSON.stringify({ v: type, name: person.name, public_key: person.key });
  return JSON.stringify(await encryptAesGcm(message, base64urlToBytes(linkKey)));
}

/** Opens an invite or a reply. Its type is checked, so an invite cannot be sent back as its own reply. */
async function unlock(type: string, text: string, linkKey: string): Promise<Person> {
  const { base64urlToBytes, decryptAesGcm } = await import("@workspace/crypto");
  const { ciphertext, nonce } = JSON.parse(text);
  const message = JSON.parse(await decryptAesGcm(ciphertext, nonce, base64urlToBytes(linkKey)));
  const name = typeof message.name === "string" ? message.name.trim().slice(0, MAX_NAME_LENGTH) : "";
  if (message.v !== type || !name || !PUBLIC_KEY.test(message.public_key)) throw new Error("Unexpected message");
  return { name, key: message.public_key };
}

export function openInviteOf(colleague: Colleague): OpenInvite | null {
  return colleague.invite ? JSON.parse(colleague.invite) : null;
}

export const inviteUrl = (appUrl: string, invite: Pick<OpenInvite, "token" | "linkKey">) =>
  `${appUrl}/invite/${invite.token}#key=${invite.linkKey}`;

export async function createInvite(input: { own: Person; colleagueName: string }): Promise<Colleague> {
  const { bytesToBase64url, generateSymmetricKey } = await import("@workspace/crypto");
  const linkKey = bytesToBase64url(generateSymmetricKey());
  const uploaded = await relayShare(await lock(INVITE, input.own, linkKey), "", INVITE_HOURS).catch((err) => {
    throw new Error(relayFailureMessage(err));
  });
  const invite: OpenInvite = {
    token: uploaded.share_token,
    revokeToken: uploaded.revoke_token ?? "",
    linkKey,
    expiresAt: uploaded.expires_at ?? new Date(Date.now() + INVITE_HOURS * 3_600_000).toISOString(),
  };
  return saveColleague({
    display_name: input.colleagueName,
    public_key: null,
    own_key: input.own.key,
    verified: false,
    invite: JSON.stringify(invite),
  });
}

export async function readInvite(token: string, fragment: string | undefined): Promise<ColleagueInvite> {
  const linkKey = new URLSearchParams(fragment ?? "").get("key");
  if (!linkKey) throw new Error("Part of this invite link is missing. Copy the whole link and open it again.");
  const stored = await relayReceive(token).catch((err) => {
    if (/expired|not found/i.test(String(err))) {
      throw new Error("This invite has expired, was cancelled or has already been used. Ask for a new one.");
    }
    throw new Error(relayFailureMessage(err));
  });
  const from = await unlock(INVITE, stored.ciphertext, linkKey).catch(() => {
    throw new Error("This invite link is damaged. Ask your colleague to send it again.");
  });
  return { token, linkKey, from };
}

/** Saves a key that was just exchanged. A key that is already known keeps its row, and its check if nothing changed. */
async function saveConnected(input: { name: string; theirKey: string; ownKey: string; inviteRow?: number }) {
  const known = (await listColleagues()).find((c) => c.public_key === input.theirKey);
  if (known && input.inviteRow !== undefined) await deleteColleague(input.inviteRow);
  return saveColleague({
    id: known?.id ?? input.inviteRow,
    display_name: input.name,
    public_key: input.theirKey,
    own_key: input.ownKey,
    verified: known?.verified === true && known.own_key === input.ownKey,
    invite: null,
  });
}

export async function acceptInvite(input: { invite: ColleagueInvite; own: Person; name: string }): Promise<Colleague> {
  const { invite, own, name } = input;
  if (invite.from.key === own.key) throw new Error("This is your own invite. Send the link to your colleague.");
  await relayReply(invite.token, await lock(REPLY, own, invite.linkKey)).catch((err) => {
    if (/already has a reply/i.test(String(err))) {
      throw new Error(
        "This invite was already accepted. If that was not you, tell your colleague and ask for a new one.",
      );
    }
    throw new Error(relayFailureMessage(err));
  });
  return saveConnected({ name, theirKey: invite.from.key, ownKey: own.key });
}

/** Looks for the reply to one open invite, and saves the colleague's key when it is there. */
export async function collectReply(colleague: Colleague): Promise<InviteReply> {
  const invite = openInviteOf(colleague)!;
  const colleagueId = colleague.id;
  const reply = await relayReadReply(invite.token, invite.revokeToken).catch((err) => {
    if (/not found or expired/i.test(String(err))) return undefined;
    throw new Error(relayFailureMessage(err));
  });
  if (reply === undefined) return { colleagueId, status: "expired" };
  if (reply === null) return { colleagueId, status: "waiting" };

  const person = await unlock(REPLY, reply, invite.linkKey).catch(() => null);
  if (!person || person.key === colleague.own_key) return { colleagueId, status: "unreadable" };
  const name = colleague.display_name;
  await saveConnected({ name, theirKey: person.key, ownKey: colleague.own_key, inviteRow: colleagueId });
  // The keys are exchanged. If this fails, the invite still expires by itself.
  await relayRevoke(invite.token, invite.revokeToken).catch(() => undefined);
  return { colleagueId, status: "accepted", name, theirName: person.name };
}

/** Removes a colleague. An invite that is still open is cancelled first, so nobody can accept it later. */
export async function removeColleague(colleague: Colleague): Promise<void> {
  const invite = openInviteOf(colleague);
  if (invite) {
    await relayRevoke(invite.token, invite.revokeToken).catch((err) => {
      if (!/not found or expired/i.test(String(err))) throw new Error(relayFailureMessage(err));
    });
  }
  await deleteColleague(colleague.id);
}
