import type { LocalProfile } from "@workspace/api-client-react";
import { Link2, Lock, Plus, Upload, UserPlus } from "lucide-react";
import { Fragment } from "react";
import { Link } from "wouter";
import { ImportDialog } from "@/components/ImportDialog";
import { OpenShareLinkDialog } from "@/components/share/OpenShareLinkDialog";
import { Button } from "@/components/ui/button";

export interface WorkspaceTotals {
  pedigrees: number;
  pedigreesThisWeek: number;
  individuals: number;
  patients: number;
  versions: number;
}

interface DashboardHeaderProps {
  activeProfile: LocalProfile | null;
  totals: WorkspaceTotals;
  onNewPedigree: () => void;
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

function describeTotals(totals: WorkspaceTotals): string[] {
  const thisWeek = totals.pedigreesThisWeek > 0 ? ` (+${totals.pedigreesThisWeek} this week)` : "";
  return [
    count(totals.pedigrees, "pedigree") + thisWeek,
    count(totals.individuals, "individual"),
    count(totals.patients, "patient"),
    count(totals.versions, "version"),
  ];
}

export function DashboardHeader({ activeProfile, totals, onNewPedigree }: DashboardHeaderProps) {
  return (
    <header className="flex flex-col @2xl:flex-row @2xl:items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-[28px] leading-tight font-semibold tracking-[-0.025em] text-foreground text-balance">
          {activeProfile ? `Welcome back, ${activeProfile.display_name}` : "Clinical Dashboard"}
        </h1>
        <p
          data-testid="dashboard-summary"
          className="text-[13px] text-muted-foreground mt-1.5 flex items-center flex-wrap gap-x-2 gap-y-1 tabular-nums"
        >
          {describeTotals(totals).map((text) => (
            <Fragment key={text}>
              <span>{text}</span>
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
            </Fragment>
          ))}
          <span className="inline-flex items-center gap-1">
            <Lock className="w-3 h-3 opacity-75" aria-hidden="true" />
            Local encrypted vault
          </span>
        </p>
      </div>

      <div className="flex items-center flex-wrap gap-2 shrink-0">
        <ImportDialog>
          <Button variant="outline" data-testid="quick-import">
            <Upload aria-hidden="true" />
            Import
          </Button>
        </ImportDialog>

        <OpenShareLinkDialog>
          <Button variant="outline" data-testid="quick-open-share">
            <Link2 aria-hidden="true" />
            Open shared link
          </Button>
        </OpenShareLinkDialog>

        <Button asChild variant="outline">
          <Link href="/patients" data-testid="quick-new-patient">
            <UserPlus aria-hidden="true" />
            Patients
          </Link>
        </Button>

        <Button data-testid="quick-new-pedigree" onClick={onNewPedigree}>
          <Plus aria-hidden="true" />
          New Pedigree
        </Button>
      </div>
    </header>
  );
}
