export interface ShareErrorDetail {
  /** What went wrong, in plain words. */
  reason: string;
  /** What the user can try next. */
  hint: string;
}

export interface OfflineShareNotice {
  /** Why the sharing relay was not used, in plain words. */
  reason: string;
  /** What the offline link is and how to send it. */
  advice: string;
}

/**
 * Explains a link that was made without the sharing relay (the online service that
 * normally holds the encrypted pedigree). The pedigree is then inside the link itself.
 */
export function describeOfflineShare(relayError: string | undefined): OfflineShareNotice {
  return {
    reason: relayError
      ? describeShareError(new Error(relayError), false).reason
      : "The reason was not saved with this link.",
    advice:
      "The encrypted pedigree is inside this link, so the link is long. Send it only through a channel you trust. It works without the relay, but the relay does not hold this link, so it cannot revoke it.",
  };
}

/**
 * Turns an error from sharing into a reason and a next step the user can act on.
 * The known messages are the ones lib/browser-backend/src/commands/sharing/
 * throws. Matching uses parts of the text, so small wording changes still match.
 * Unknown errors show their own message. The recipient-key hint appears only when
 * a key was typed, since the key is the only thing the user could have got wrong.
 */
export function describeShareError(error: unknown, recipientKeyEntered: boolean): ShareErrorDetail {
  const message = error instanceof Error ? error.message : String(error);

  if (/timed out|Unable to connect to (the )?sharing relay|Failed to fetch/i.test(message)) {
    return {
      reason: "Could not reach the sharing relay.",
      hint: "Check your internet connection and try again.",
    };
  }
  if (/Relay (service )?error|Server error|Invalid response received from (the )?(sharing )?relay/i.test(message)) {
    return {
      reason: "The sharing relay returned an error.",
      hint: "Try again in a few minutes.",
    };
  }
  if (/damaged or incomplete/i.test(message)) {
    return {
      reason: "This share link is damaged or incomplete.",
      hint: "Ask the sender for a new link.",
    };
  }
  if (/expired or not found/i.test(message)) {
    return {
      reason: "This share link has expired or was not found.",
      hint: "Ask the sender for a new link.",
    };
  }
  if (/already consumed/i.test(message)) {
    return {
      reason: "This share link has already been opened and can't be used again.",
      hint: "Ask the sender for a new link.",
    };
  }
  if (/Invalid share (link|token)/i.test(message)) {
    return {
      reason: "This share link is invalid, expired, or already used.",
      hint: "Ask the sender for a new link.",
    };
  }
  if (/key is wrong or missing/i.test(message)) {
    return {
      reason: "The key is wrong or missing.",
      hint: "Check the recipient key and try again.",
    };
  }
  return {
    reason: `Sharing failed: ${message}`,
    hint: recipientKeyEntered
      ? "Check that the recipient public key was copied correctly."
      : "Try again, or export a .ppro backup file instead.",
  };
}
