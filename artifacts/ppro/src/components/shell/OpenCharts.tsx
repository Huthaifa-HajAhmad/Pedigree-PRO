import { useListPedigrees } from "@workspace/api-client-react";
import { Link } from "wouter";
import { usePedigreeTabs } from "@/hooks/use-pedigree-tabs";

const MAX_ROWS = 4;

/** The pedigrees open as tabs in the editor, so they are one click away from any page. */
export function OpenCharts({ onNavigate }: { onNavigate?: () => void }) {
  const { tabs } = usePedigreeTabs();
  const { data: pedigrees } = useListPedigrees();
  const summaries = new Map(pedigrees?.map((p) => [p.id, p]));
  // A tab can outlive its pedigree, so show only the ones that still exist. Newest tab first.
  const open = tabs.flatMap((t) => summaries.get(t.id) ?? []).reverse();
  if (open.length === 0) return null;

  return (
    <div className="px-3 pt-5 pb-3">
      <h2 className="px-3 pb-1.5 text-xs font-medium text-muted-foreground">Open charts</h2>
      <ul className="space-y-0.5">
        {open.slice(0, MAX_ROWS).map((p) => (
          <li key={p.id}>
            <Link
              href={`/pedigrees/${p.id}`}
              onClick={onNavigate}
              className="h-8 px-3 rounded-full flex items-center gap-2.5 text-[13px] text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="w-1.5 h-1.5 rounded-[2px] bg-muted-foreground/60 shrink-0" aria-hidden="true" />
              <span className="flex-1 min-w-0 truncate">{p.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
