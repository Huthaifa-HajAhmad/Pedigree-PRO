import { Copy, Check, KeyRound } from "lucide-react";
import { useCopyFeedback } from "@/hooks/use-copy-feedback";

function truncate(str: string, len: number) {
  return str.length > len ? str.slice(0, len) + "…" : str;
}

/** The profile ID, shortened, with a copy button. */
export function ProfileIdRow({ id }: { id: string }) {
  const idCopy = useCopyFeedback();
  return (
    <div>
      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
        Profile ID
      </span>
      <div className="flex items-center gap-2">
        <code className="text-xs font-mono text-muted-foreground bg-muted px-2 py-1 rounded">
          {truncate(id, 32)}
        </code>
        <button
          type="button"
          onClick={() => idCopy.copy(id)}
          className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded hover:bg-muted"
          title="Copy Profile ID"
          aria-label="Copy Profile ID"
        >
          {idCopy.copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
}

/** The public sharing key, shortened, with a copy button and a short explanation. */
export function SharingKeyRow({ publicKey }: { publicKey: string }) {
  const keyCopy = useCopyFeedback();
  return (
    <div>
      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5 flex items-center gap-1">
        <KeyRound className="w-3 h-3" />
        Sharing Key
      </span>
      <div className="flex items-start gap-2">
        <code className="text-xs font-mono text-muted-foreground bg-muted px-2 py-1 rounded break-all flex-1">
          {truncate(publicKey, 48)}
        </code>
        <button
          type="button"
          onClick={() => keyCopy.copy(publicKey)}
          className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded hover:bg-muted flex-shrink-0"
          title="Copy Sharing Key"
          aria-label="Copy Sharing Key"
        >
          {keyCopy.copied ? (
            <span className="flex items-center gap-1 text-[10px] text-green-500 font-medium">
              <Check className="w-3.5 h-3.5" />
              Copied
            </span>
          ) : (
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground font-medium">
              <Copy className="w-3.5 h-3.5" />
              Copy
            </span>
          )}
        </button>
      </div>
      <p className="text-[11px] text-muted-foreground mt-1.5">
        Share this key with other users so they can send you encrypted pedigrees.
      </p>
    </div>
  );
}
