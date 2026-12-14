import type { LocalProfile } from "@workspace/api-client-react";
import { Lock, Plus, Upload, UserPlus } from "lucide-react";
import { Link } from "wouter";
import { ImportDialog } from "@/components/ImportDialog";

interface DashboardHeaderProps {
  activeProfile: LocalProfile | null;
  totalPedigrees: number;
  totalPatients: number;
  onNewPedigree: () => void;
}

export function DashboardHeader({ activeProfile, totalPedigrees, totalPatients, onNewPedigree }: DashboardHeaderProps) {
  return (
    <header className="flex flex-col @2xl:flex-row @2xl:items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground text-balance">
          {activeProfile ? `Welcome back, ${activeProfile.display_name}` : "Clinical Dashboard"}
        </h1>
        <p className="text-xs text-muted-foreground mt-1 flex items-center flex-wrap gap-x-2 gap-y-1 tabular-nums">
          <span>
            {totalPedigrees} {totalPedigrees === 1 ? "pedigree" : "pedigrees"}
          </span>
          <span aria-hidden="true" className="opacity-45">
            ·
          </span>
          <span>
            {totalPatients} {totalPatients === 1 ? "patient" : "patients"}
          </span>
          <span aria-hidden="true" className="opacity-45">
            ·
          </span>
          <span className="inline-flex items-center gap-1">
            <Lock className="w-3 h-3 opacity-75" aria-hidden="true" />
            Local encrypted vault
          </span>
        </p>
      </div>

      <div className="flex items-center flex-wrap gap-2 shrink-0">
        <button
          type="button"
          data-testid="quick-new-pedigree"
          onClick={onNewPedigree}
          className="h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium inline-flex items-center gap-1.5 hover:bg-primary/90 transition-[transform,background-color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          New Pedigree
        </button>

        <ImportDialog>
          <button
            type="button"
            data-testid="quick-import"
            className="h-9 px-3 rounded-lg border border-border bg-card text-foreground text-xs font-medium inline-flex items-center gap-1.5 hover:bg-muted transition-[transform,background-color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
            Import
          </button>
        </ImportDialog>

        <Link
          href="/patients"
          data-testid="quick-new-patient"
          className="h-9 px-3 rounded-lg border border-border bg-card text-foreground text-xs font-medium inline-flex items-center gap-1.5 hover:bg-muted transition-[transform,background-color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
          Patients
        </Link>
      </div>
    </header>
  );
}
