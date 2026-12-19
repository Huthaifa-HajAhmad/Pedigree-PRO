import type { SharedPedigreeView } from "@workspace/api-client-react";
import { Download, Loader2, X } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

interface SharedPedigreeHeaderProps {
  pedigree: SharedPedigreeView;
  isSaving: boolean;
  canSave: boolean;
  onSave: () => void;
}

export function SharedPedigreeHeader({ pedigree, isSaving, canSave, onSave }: SharedPedigreeHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-3 border-b flex-shrink-0 bg-card">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <h1 className="text-sm font-semibold truncate">{pedigree.title}</h1>
          <span className="shrink-0 px-2 py-0.5 rounded-full bg-muted text-xs font-medium text-muted-foreground">
            Read-only
          </span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground" data-testid="share-sender">
          {pedigree.sender_name ? (
            <>
              Sender gives the name <bdi className="font-medium text-foreground">{pedigree.sender_name}</bdi> (not
              verified) ·{" "}
            </>
          ) : (
            "Sender not named · "
          )}
          Shared {new Date(pedigree.updated_at).toLocaleDateString()}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={onSave} disabled={isSaving || !canSave}>
          {isSaving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
          {isSaving ? "Saving…" : "Save to My Pedigrees"}
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href="/">
            <X aria-hidden="true" />
            Close
          </Link>
        </Button>
      </div>
    </header>
  );
}
