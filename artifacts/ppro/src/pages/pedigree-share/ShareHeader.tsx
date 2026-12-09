import { ShieldAlert, Loader2, Download } from "lucide-react";

/** Top bar of the shared view: title, READ-ONLY badge, the save button and the share date. */
export function ShareHeader({
  title, updatedAt, isPending, onImport,
}: {
  title: string;
  updatedAt: string;
  isPending: boolean;
  onImport: () => void;
}) {
  return (
    <div className="flex items-center justify-between px-5 py-3 border-b flex-shrink-0 bg-card">
      <div className="flex items-center gap-3">
        <span className="text-xs font-bold tracking-widest text-primary">PEDIGREE PRO</span>
        <span className="text-muted-foreground text-xs">•</span>
        <span className="text-sm font-semibold">{title}</span>
        <span className="px-1.5 py-0.5 rounded text-xs font-mono border text-primary border-primary/25 bg-primary/10">
          READ-ONLY
        </span>
        <button
          type="button"
          onClick={onImport}
          disabled={isPending}
          className="flex items-center gap-1.5 px-3 py-1 h-7 rounded border border-teal-500/30 bg-teal-500/10 text-teal-600 dark:text-teal-400 hover:bg-teal-500/20 text-xs font-bold transition-all disabled:opacity-50 disabled:pointer-events-none"
        >
          {isPending ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Importing...
            </>
          ) : (
            <>
              <Download className="w-3.5 h-3.5" />
              Save to My Pedigrees
            </>
          )}
        </button>
      </div>
      <div className="text-xs text-muted-foreground">
        Shared {new Date(updatedAt).toLocaleDateString()}
      </div>
    </div>
  );
}

/** Red banner under the header when saving the pedigree fails. */
export function ImportErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div className="flex items-start gap-2 px-5 py-2.5 border-b border-destructive/30 bg-destructive/5 text-destructive flex-shrink-0">
      <ShieldAlert className="w-4 h-4 mt-0.5 flex-shrink-0" />
      <div className="text-xs">
        <p className="font-bold">Could not save this pedigree</p>
        <p className="opacity-80 mt-0.5">{message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="ml-auto text-xs font-bold opacity-70 hover:opacity-100 transition-opacity"
        aria-label="Dismiss import error"
      >
        ✕
      </button>
    </div>
  );
}
