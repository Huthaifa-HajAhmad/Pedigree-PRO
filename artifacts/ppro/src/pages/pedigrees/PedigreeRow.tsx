// One row of the pedigree table: the title, patient, version count and date (which opens the pedigree), and a delete button.
import { Link } from "wouter";
import { Trash2, Dna } from "lucide-react";
import type { PedigreeSummary } from "@workspace/api-client-react";

interface PedigreeRowProps {
  pedigree: PedigreeSummary;
  onOpen: (id: number, title: string) => void;
  onDelete: (id: number, title: string) => void;
}

export function PedigreeRow({ pedigree: p, onOpen, onDelete }: PedigreeRowProps) {
  return (
    <div data-testid={`row-pedigree-${p.id}`} className="grid grid-cols-2 md:grid-cols-5 gap-4 px-4 py-3 text-sm hover:bg-accent transition-colors items-center">
      <Link href={`/pedigrees/${p.id}`} onClick={() => onOpen(p.id, p.title)} className="col-span-2 md:col-span-4 grid grid-cols-2 md:grid-cols-4 gap-4 items-center text-foreground hover:text-foreground hover:no-underline cursor-pointer">
        <div className="col-span-2 flex items-center gap-2">
          <Dna className="w-3.5 h-3.5 text-primary flex-shrink-0" />
          <span className="font-medium truncate">{p.title}</span>
        </div>
        <div className="text-muted-foreground text-xs truncate">{p.patient_id ? `#${p.patient_id}` : "—"}</div>
        <div className="text-muted-foreground text-xs truncate">
          <span className="font-mono">{p.version_count} ver{p.version_count !== 1 ? "s" : ""}</span>
          <span className="mx-1.5 text-muted-foreground/40">·</span>
          <span>{(() => { try { return new Date(p.updated_at).toLocaleDateString(); } catch { return "—"; } })()}</span>
        </div>
      </Link>
      <div className="flex items-center justify-center gap-1">
        <button
          type="button"
          data-testid={`button-delete-${p.id}`}
          onClick={() => onDelete(p.id, p.title)}
          className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded hover:bg-destructive/10"
          title="Delete pedigree"
          aria-label={`Delete pedigree ${p.title}`}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
