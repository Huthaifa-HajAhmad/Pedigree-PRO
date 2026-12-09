// Box that shows the user's own sharing key with a copy button, so a colleague can encrypt a share for them.
import { Key, Copy, Check } from "lucide-react";

interface SharingKeyCopyBoxProps {
  publicKey: string;
  copied: boolean;
  onCopy: () => void;
}

export function SharingKeyCopyBox({ publicKey, copied, onCopy }: SharingKeyCopyBoxProps) {
  return (
    <div className="mt-3 p-3 rounded-lg border border-sky-500/20 bg-sky-500/5">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider flex items-center gap-1">
          <Key className="w-3 h-3" />
          Your Sharing Key
        </span>
        <button
          type="button"
          onClick={onCopy}
          className="flex items-center gap-1 text-[10px] font-medium text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 transition-colors px-1.5 py-0.5 rounded hover:bg-sky-500/10"
        >
          {copied ? (
            <><Check className="w-3 h-3" /> Copied!</>
          ) : (
            <><Copy className="w-3 h-3" /> Copy</>
          )}
        </button>
      </div>
      <code className="text-[10px] font-mono text-muted-foreground break-all leading-relaxed block">
        {publicKey}
      </code>
      <p className="text-[9px] text-muted-foreground/80 mt-2 leading-relaxed">
        Send this key to your colleague so they can encrypt pedigrees specifically for you.
      </p>
    </div>
  );
}
