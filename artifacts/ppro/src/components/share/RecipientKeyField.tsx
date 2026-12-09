// Input for the optional recipient public key, which encrypts the share for that person; shows the user's own key to copy.
import { Key } from "lucide-react";
import type { ShareController } from "@/components/share/useShareController";
import { SharingKeyCopyBox } from "@/components/share/SharingKeyCopyBox";

export function RecipientKeyField({ share }: { share: ShareController }) {
  return (
    <div>
      <label htmlFor="share-recipient-key" className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
        <Key className="w-3 h-3 inline mr-1" />
        Recipient Key (optional)
      </label>
      <input
        id="share-recipient-key"
        value={share.recipientKey}
        onChange={(e) => share.setRecipientKey(e.target.value)}
        placeholder="Paste recipient's Ed25519 public key to encrypt…"
        className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-xs font-mono outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500/20 transition-colors"
      />
      <p className="text-[9px] text-muted-foreground mt-1">
        Leave blank for open share link. Adding a recipient key encrypts the data client-side before upload.
      </p>

      {share.ownKey && (
        <SharingKeyCopyBox publicKey={share.ownKey} copied={share.myKeyCopied} onCopy={share.copyOwnKey} />
      )}
    </div>
  );
}
