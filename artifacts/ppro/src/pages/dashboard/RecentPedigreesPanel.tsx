import { Link } from "wouter";
import { useListPedigrees } from "@workspace/api-client-react";
import { ChevronRight } from "lucide-react";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { usePedigreeTabs } from "@/hooks/use-pedigree-tabs";
import { ScrollFade } from "@/pages/dashboard/ScrollFade";
import { RecentPedigreeSkeleton, RecentPedigreeList } from "@/pages/dashboard/RecentPedigreeRows";

/** The "Recently Modified" card listing the latest pedigrees. */
export function RecentPedigreesPanel() {
  const { data: pedigrees, isLoading, isError, refetch } = useListPedigrees();
  const { openTab } = usePedigreeTabs();

  return (
    <div className="border border-border rounded-xl bg-card flex flex-col flex-1 min-h-0 overflow-hidden">
      <div className="px-5 py-3.5 border-b border-border flex items-center justify-between flex-shrink-0">
        <span className="text-sm font-medium text-foreground">Recently Modified</span>
        <Link href="/pedigrees">
          <span className="text-xs flex items-center gap-1 cursor-pointer text-primary hover:opacity-80 transition-opacity">
            All <ChevronRight className="w-3 h-3" />
          </span>
        </Link>
      </div>

      <ScrollFade>
        {isLoading ? <RecentPedigreeSkeleton count={5} />
          : isError ? <QueryErrorState title="Could not load pedigrees" onRetry={() => refetch()} />
          : <RecentPedigreeList pedigrees={pedigrees} onOpen={openTab} />}
      </ScrollFade>
    </div>
  );
}
