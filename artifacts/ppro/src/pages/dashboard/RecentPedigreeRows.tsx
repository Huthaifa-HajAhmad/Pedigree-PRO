import { Link } from "wouter";
import { Dna, Calendar, GitBranch, ChevronRight } from "lucide-react";
import type { PedigreeSummary } from "@workspace/api-client-react";
import { formatDateSafe } from "@/pages/dashboard/format-date";

/** Placeholder rows shown while the pedigree list loads. */
export function RecentPedigreeSkeleton({ count }: { count: number }) {
  return (
    <>
      {[...Array(count)].map((_, i) => (
        <div key={i} className="px-5 py-3.5 flex items-center gap-3 animate-pulse">
          <div className="w-8 h-8 bg-muted rounded-lg flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3 bg-muted rounded w-32" />
            <div className="h-2 bg-muted rounded w-20" />
          </div>
        </div>
      ))}
    </>
  );
}

/** The ten most recently updated pedigrees, newest first, each linking to its editor tab. */
export function RecentPedigreeList({
  pedigrees, onOpen,
}: {
  pedigrees: PedigreeSummary[] | undefined;
  onOpen: (id: number, title: string) => void;
}) {
  if (!pedigrees || pedigrees.length === 0) {
    return <div className="px-5 py-8 text-xs text-muted-foreground text-center">No pedigrees yet</div>;
  }
  const recentPedigrees = [...pedigrees]
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, 10);
  return (
    <>
      {recentPedigrees.map((p) => (
        <Link key={p.id} href={`/pedigrees/${p.id}`} onClick={() => onOpen(p.id, p.title)}>
          <div data-testid={`recent-pedigree-${p.id}`} className="px-5 py-3.5 flex items-center gap-3 hover:bg-accent/50 cursor-pointer transition-colors group">
            <div className="w-8 h-8 border border-border rounded-lg flex items-center justify-center flex-shrink-0 group-hover:border-primary/50 group-hover:bg-primary/5 transition-colors">
              <Dna className="w-4 h-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium truncate">{p.title}</div>
              <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {formatDateSafe(p.updated_at)}
                </span>
                {p.version_count > 0 && (
                  <span className="flex items-center gap-1">
                    <GitBranch className="w-3 h-3" />
                    v{p.version_count}
                  </span>
                )}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary/60 transition-colors" />
          </div>
        </Link>
      ))}
    </>
  );
}
