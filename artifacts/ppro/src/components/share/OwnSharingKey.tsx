import { Check, Copy, Key } from "lucide-react";
import { useCopyFeedback } from "./use-copy-feedback";
import { Button } from "@/components/ui/button";

export function OwnSharingKey({ publicKey }: { publicKey: string }) {
  const { copied, copy } = useCopyFeedback();
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
          <Key className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
          Your sharing key
        </span>
        <Button type="button" variant="outline" size="sm" onClick={() => void copy(publicKey)} className="h-7 px-2.5">
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <code className="block text-[11px] font-mono text-muted-foreground break-all leading-relaxed select-all">
        {publicKey}
      </code>
      <p className="text-[11px] text-muted-foreground leading-relaxed">
        Give this key to colleagues so they can send you pedigrees that only you can open.
      </p>
    </div>
  );
}
