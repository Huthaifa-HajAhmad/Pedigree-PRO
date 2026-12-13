import { useQueryClient } from "@tanstack/react-query";
import {
  getProfilePrivateKey,
  queryKeys,
  useClearActivity,
  useCreatePedigree,
  useGetDashboardStats,
  useGetRecentActivity,
  useListPatients,
  useListPedigrees,
  useListProfiles,
} from "@workspace/api-client-react";
import { computeHash, getPublicKeyFromPrivate, signData } from "@workspace/crypto";
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Dna,
  GitBranch,
  History,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { ImportDialog } from "@/components/ImportDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { StatsGrid } from "@/components/shared/StatsGrid";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePedigreeTabs } from "@/hooks/use-pedigree-tabs";
import {
  buildActivityLookupMaps,
  collapseConsecutiveActivity,
  formatExactTimestamp,
  formatPatientName,
  formatRelativeTime,
  type ActivityTone,
} from "@/lib/dashboard-utils";

/** Miniature clinical pedigree triad SVG matching Pedigree PRO's canvas symbology. */
function MiniPedigreeGlyph({ hasNodes }: { hasNodes: boolean }) {
  return (
    <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" className="shrink-0">
      {/* Couple connecting line */}
      <line x1="8.5" y1="7" x2="15.5" y2="7" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.55" />
      {/* Descent stem */}
      <line x1="12" y1="7" x2="12" y2="14.5" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.55" />
      {/* Father (male square) */}
      <rect x="3.5" y="4.5" width="5" height="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {/* Mother (female circle) */}
      <circle cx="18" cy="7" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {/* Offspring */}
      <rect
        x="9.5"
        y="14.5"
        width="5"
        height="5"
        fill={hasNodes ? "currentColor" : "none"}
        fillOpacity={hasNodes ? "0.85" : "0"}
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

/** Clinical sex glyph for patient rows. */
function PatientSexGlyph({ sex }: { sex: string | null | undefined }) {
  const normalized = (sex ?? "").toLowerCase();
  return (
    <svg aria-hidden="true" width={14} height={14} viewBox="-9 -9 18 18" className="shrink-0">
      {normalized === "male" || normalized === "m" ? (
        <rect x={-5.5} y={-5.5} width={11} height={11} fill="none" stroke="currentColor" strokeWidth={1.6} />
      ) : normalized === "female" || normalized === "f" ? (
        <circle cx={0} cy={0} r={5.8} fill="none" stroke="currentColor" strokeWidth={1.6} />
      ) : (
        <polygon points="0,-6.5 6.5,0 0,6.5 -6.5,0" fill="none" stroke="currentColor" strokeWidth={1.6} />
      )}
    </svg>
  );
}

function ActivityToneIcon({ tone }: { tone: ActivityTone }) {
  switch (tone) {
    case "created":
      return (
        <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      );
    case "deleted":
      return (
        <span className="w-7 h-7 rounded-lg bg-destructive/10 text-destructive border border-destructive/20 flex items-center justify-center shrink-0">
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      );
    case "profile":
      return (
        <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      );
    case "updated":
      return (
        <span className="w-7 h-7 rounded-lg bg-muted/70 text-muted-foreground border border-border/60 flex items-center justify-center shrink-0">
          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      );
  }
}

export default function Dashboard() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { openTab } = usePedigreeTabs();

  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: recent, isLoading: recentLoading } = useGetRecentActivity(40);
  const { data: pedigrees, isLoading: pedigreesLoading } = useListPedigrees();
  const { data: patients, isLoading: patientsLoading } = useListPatients();
  const { data: profiles } = useListProfiles();

  const clearActivity = useClearActivity();
  const createPedigree = useCreatePedigree();

  const [pedigreeFilter, setPedigreeFilter] = useState("");
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  // Quick Create Pedigree modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newPatientId, setNewPatientId] = useState("none");
  const [createError, setCreateError] = useState<string | null>(null);

  const activeProfile = profiles && profiles.length > 0 ? profiles[0] : null;

  const lookups = useMemo(
    () => buildActivityLookupMaps(pedigrees, patients, profiles),
    [pedigrees, patients, profiles],
  );

  const collapsedActivity = useMemo(() => collapseConsecutiveActivity(recent, lookups), [recent, lookups]);

  const sortedPedigrees = useMemo(() => {
    if (!pedigrees) return [];
    const query = pedigreeFilter.trim().toLowerCase();
    return [...pedigrees]
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .filter((p) => {
        if (!query) return true;
        if (p.title.toLowerCase().includes(query)) return true;
        if (p.patient_id) {
          const patient = lookups.patientsById.get(p.patient_id);
          if (patient && formatPatientName(patient).toLowerCase().includes(query)) return true;
        }
        return false;
      });
  }, [pedigrees, pedigreeFilter, lookups.patientsById]);

  const pedigreeCountByPatient = useMemo(() => {
    const counts = new Map<number, number>();
    for (const p of pedigrees ?? []) {
      if (p.patient_id !== null) {
        counts.set(p.patient_id, (counts.get(p.patient_id) ?? 0) + 1);
      }
    }
    return counts;
  }, [pedigrees]);

  const recentPatients = useMemo(() => {
    if (!patients) return [];
    return [...patients]
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .slice(0, 4);
  }, [patients]);

  const totalIndividuals = useMemo(
    () => (pedigrees ?? []).reduce((sum, p) => sum + (p.node_count ?? 0), 0),
    [pedigrees],
  );

  const totalVersions = useMemo(
    () => (pedigrees ?? []).reduce((sum, p) => sum + (p.version_count ?? 0), 0),
    [pedigrees],
  );

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) {
      setCreateError("Please enter a pedigree title.");
      return;
    }
    setCreateError(null);
    try {
      const canvasData = JSON.stringify({ nodes: [], edges: [] });
      const canvasHash = computeHash(canvasData);
      const privateKey = activeProfile ? await getProfilePrivateKey(activeProfile.id) : null;
      const creatorKey = activeProfile?.public_key ?? (privateKey ? await getPublicKeyFromPrivate(privateKey) : "");
      const creatorSignature = privateKey ? await signData(canvasHash, privateKey) : null;
      const parsedPatientId = newPatientId !== "none" ? Number.parseInt(newPatientId, 10) : Number.NaN;

      createPedigree.mutate(
        {
          title: trimmed,
          patient_id: Number.isFinite(parsedPatientId) ? parsedPatientId : null,
          notes: null,
          canvas_data: canvasData,
          canvas_hash: canvasHash,
          creator_key: creatorKey,
          creator_signature: creatorSignature,
        },
        {
          onSuccess: (created) => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
            openTab(created.id, created.title);
            setNewTitle("");
            setNewPatientId("none");
            setCreateOpen(false);
            navigate(`/pedigrees/${created.id}`);
          },
          onError: (err) => {
            setCreateError(err instanceof Error ? err.message : "Unable to create pedigree.");
          },
        },
      );
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Unable to initialize pedigree signature.");
    }
  };

  const visiblePedigrees = sortedPedigrees.slice(0, 8);
  const visibleActivity = showAllActivity ? collapsedActivity : collapsedActivity.slice(0, 8);
  const totalPedigrees = stats?.total_pedigrees ?? pedigrees?.length ?? 0;
  const totalPatients = stats?.total_patients ?? patients?.length ?? 0;

  return (
    <section className="max-w-6xl mx-auto px-5 sm:px-7 py-6 sm:py-7 space-y-6">
      {/* Workspace Header & Primary Actions */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground truncate">
            {activeProfile ? `Welcome back, ${activeProfile.display_name}` : "Clinical Dashboard"}
          </h1>
          <p className="text-xs text-muted-foreground mt-1 flex items-center flex-wrap gap-x-2 gap-y-1 tabular-nums">
            <span>
              {totalPedigrees} {totalPedigrees === 1 ? "pedigree" : "pedigrees"}
            </span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span>
              {totalPatients} {totalPatients === 1 ? "patient" : "patients"}
            </span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3 h-3 opacity-70" aria-hidden="true" />
              Local encrypted vault
            </span>
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2 shrink-0">
          <button
            type="button"
            data-testid="quick-new-pedigree"
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
            className="h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium inline-flex items-center gap-1.5 shadow-xs hover:bg-primary/90 transition-[transform,background-color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Pedigree
          </button>

          <ImportDialog>
            <button
              type="button"
              data-testid="quick-import"
              className="h-9 px-3 rounded-lg border border-border/80 bg-card text-foreground text-xs font-medium inline-flex items-center gap-1.5 hover:bg-accent/60 hover:border-border transition-[transform,background-color,border-color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
              Import
            </button>
          </ImportDialog>

          <Link
            href="/patients"
            data-testid="quick-new-patient"
            className="h-9 px-3 rounded-lg border border-border/80 bg-card text-foreground text-xs font-medium inline-flex items-center gap-1.5 hover:bg-accent/60 hover:border-border transition-[transform,background-color,border-color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
            Patients
          </Link>
        </div>
      </header>

      {/* Unified Clinical Telemetry Strip */}
      <StatsGrid
        isLoading={statsLoading && pedigreesLoading}
        stats={[
          {
            label: "Pedigrees",
            value: totalPedigrees,
            icon: Dna,
            sub: stats?.pedigrees_this_week ? `+${stats.pedigrees_this_week} this week` : "Active charts",
            href: "/pedigrees",
          },
          {
            label: "Individuals",
            value: totalIndividuals,
            icon: Users,
            sub: "Mapped nodes",
            href: "/pedigrees",
          },
          {
            label: "Patients",
            value: totalPatients,
            icon: UserPlus,
            sub: "Registered",
            href: "/patients",
          },
          {
            label: "Versions",
            value: totalVersions,
            icon: GitBranch,
            sub: "Saved snapshots",
            href: "/pedigrees",
          },
        ]}
      />

      {/* Workspace-First Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Primary Column: Recent Pedigrees & Recent Patients */}
        <div className="lg:col-span-7 space-y-5 min-w-0">
          <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
            <div className="px-4 py-3 border-b border-border/70 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-sm font-semibold text-foreground truncate">Recent Pedigrees</h2>
                {pedigrees && pedigrees.length > 0 && (
                  <span className="text-[11px] font-medium text-muted-foreground bg-muted/70 px-1.5 py-0.5 rounded-md tabular-nums">
                    {pedigrees.length}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {pedigrees && pedigrees.length > 3 && (
                  <div className="relative">
                    <Search
                      className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={pedigreeFilter}
                      onChange={(e) => setPedigreeFilter(e.target.value)}
                      placeholder="Filter…"
                      aria-label="Filter recent pedigrees"
                      className="h-7 w-32 sm:w-40 pl-7 pr-2 rounded-md border border-border/70 bg-muted/35 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/60 focus:bg-card transition-colors duration-150"
                    />
                  </div>
                )}
                <Link
                  href="/pedigrees"
                  className="text-xs font-medium text-primary hover:text-primary/80 inline-flex items-center gap-0.5 transition-colors duration-150"
                >
                  All
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {pedigreesLoading ? (
              <div className="divide-y divide-border/60">
                {[0, 1, 2].map((idx) => (
                  <div key={idx} className="px-4 py-3.5 flex items-center gap-3 animate-pulse">
                    <div className="w-9 h-9 rounded-lg bg-muted shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-40 rounded bg-muted" />
                      <div className="h-2.5 w-28 rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            ) : !pedigrees || pedigrees.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <div className="w-11 h-11 rounded-xl bg-muted/60 border border-border/70 text-primary flex items-center justify-center mx-auto mb-3">
                  <MiniPedigreeGlyph hasNodes={false} />
                </div>
                <p className="text-sm font-medium text-foreground">Start your first clinical pedigree</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                  Create a blank pedigree chart or import an existing <code className="font-mono">.ped</code>,{" "}
                  <code className="font-mono">.csv</code>, or signed <code className="font-mono">.ppro</code> file.
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCreateError(null);
                      setCreateOpen(true);
                    }}
                    className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium inline-flex items-center gap-1.5 hover:bg-primary/90 transition-[transform,background-color] duration-150 active:scale-[0.96] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    New Pedigree
                  </button>
                  <ImportDialog>
                    <button
                      type="button"
                      className="h-8 px-3 rounded-lg border border-border/80 bg-card text-foreground text-xs font-medium inline-flex items-center gap-1.5 hover:bg-accent/60 transition-[transform,background-color] duration-150 active:scale-[0.96] cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
                      Import File
                    </button>
                  </ImportDialog>
                </div>
              </div>
            ) : visiblePedigrees.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                No pedigrees match &ldquo;{pedigreeFilter}&rdquo;.
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {visiblePedigrees.map((p) => {
                  const linkedPatient = p.patient_id !== null ? lookups.patientsById.get(p.patient_id) : undefined;
                  return (
                    <Link
                      key={p.id}
                      href={`/pedigrees/${p.id}`}
                      onClick={() => openTab(p.id, p.title)}
                      className="block focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <div
                        data-testid={`recent-pedigree-${p.id}`}
                        className="px-4 py-3 flex items-center gap-3.5 hover:bg-accent/45 transition-colors duration-150 group cursor-pointer"
                      >
                        <div className="w-9 h-9 rounded-lg bg-muted/50 border border-border/70 text-foreground/80 group-hover:text-primary group-hover:border-primary/35 group-hover:bg-primary/[0.06] flex items-center justify-center shrink-0 transition-colors duration-150">
                          <MiniPedigreeGlyph hasNodes={p.node_count > 0} />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-medium text-foreground truncate group-hover:text-primary transition-colors duration-150">
                              {p.title}
                            </span>
                            {linkedPatient && (
                              <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-muted/70 border border-border/50 text-[10.5px] font-medium text-muted-foreground truncate max-w-[150px] shrink-0">
                                {formatPatientName(linkedPatient)}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5 flex items-center flex-wrap gap-x-2.5 gap-y-0.5 tabular-nums">
                            <span>
                              {p.node_count} {p.node_count === 1 ? "individual" : "individuals"}
                            </span>
                            {p.version_count > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <GitBranch className="w-3 h-3 opacity-70" aria-hidden="true" />v{p.version_count}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1" title={formatExactTimestamp(p.updated_at)}>
                              <Clock className="w-3 h-3 opacity-70" aria-hidden="true" />
                              {formatRelativeTime(p.updated_at)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground/60 group-hover:text-primary shrink-0 transition-colors duration-150">
                          <span className="hidden sm:inline text-[11px] opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                            Open
                          </span>
                          <ChevronRight
                            className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-150"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Patients Strip (shown when patients exist) */}
          {!patientsLoading && recentPatients.length > 0 && (
            <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
              <div className="px-4 py-3 border-b border-border/70 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-sm font-semibold text-foreground truncate">Patients</h2>
                  <span className="text-[11px] font-medium text-muted-foreground bg-muted/70 px-1.5 py-0.5 rounded-md tabular-nums">
                    {patients?.length ?? 0}
                  </span>
                </div>
                <Link
                  href="/patients"
                  className="text-xs font-medium text-primary hover:text-primary/80 inline-flex items-center gap-0.5 transition-colors duration-150"
                >
                  All
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="divide-y divide-border/60">
                {recentPatients.map((patient) => {
                  const chartCount = pedigreeCountByPatient.get(patient.id) ?? 0;
                  return (
                    <Link
                      key={patient.id}
                      href={`/patients/${patient.id}`}
                      className="block focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <div className="px-4 py-2.5 flex items-center gap-3 hover:bg-accent/45 transition-colors duration-150 group cursor-pointer">
                        <span className="w-7 h-7 rounded-lg bg-muted/60 border border-border/60 text-muted-foreground group-hover:text-primary flex items-center justify-center shrink-0 transition-colors duration-150">
                          <PatientSexGlyph sex={patient.sex} />
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium text-foreground truncate group-hover:text-primary transition-colors duration-150">
                            {formatPatientName(patient)}
                          </div>
                          {patient.referral_reason && (
                            <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                              {patient.referral_reason}
                            </div>
                          )}
                        </div>
                        <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                          {chartCount} {chartCount === 1 ? "chart" : "charts"}
                        </span>
                        <ChevronRight
                          className="w-3.5 h-3.5 text-muted-foreground/45 group-hover:text-primary transition-colors duration-150 shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Secondary Column: Deduplicated Human-Readable Activity Feed */}
        <div className="lg:col-span-5 min-w-0">
          <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
            <div className="px-4 py-3 border-b border-border/70 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-sm font-semibold text-foreground truncate">Recent Activity</h2>
                {collapsedActivity.length > 0 && (
                  <span className="text-[11px] font-medium text-muted-foreground bg-muted/70 px-1.5 py-0.5 rounded-md tabular-nums">
                    {collapsedActivity.length}
                  </span>
                )}
              </div>

              {recent && recent.length > 0 && (
                <button
                  type="button"
                  data-testid="clear-activity-button"
                  onClick={() => setClearConfirmOpen(true)}
                  className="text-xs text-muted-foreground hover:text-destructive inline-flex items-center gap-1 transition-colors duration-150 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>

            {recentLoading ? (
              <div className="divide-y divide-border/50">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="px-4 py-3 flex items-center gap-3 animate-pulse">
                    <div className="w-7 h-7 rounded-lg bg-muted shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 w-36 rounded bg-muted" />
                      <div className="h-2.5 w-20 rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            ) : collapsedActivity.length === 0 ? (
              <div className="px-5 py-9 text-center">
                <History className="w-5 h-5 text-muted-foreground/50 mx-auto mb-2" aria-hidden="true" />
                <p className="text-xs font-medium text-foreground">No recent activity</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Edits, new pedigrees, and profile updates appear here.
                </p>
              </div>
            ) : (
              <>
                <div className="divide-y divide-border/50">
                  {visibleActivity.map((item) => {
                    const rowInner = (
                      <div
                        data-testid={`activity-${item.id}`}
                        className={`px-4 py-2.5 flex items-center gap-3 transition-colors duration-150 ${
                          item.target.href ? "hover:bg-accent/45 group cursor-pointer" : ""
                        }`}
                      >
                        <ActivityToneIcon tone={item.tone} />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium text-foreground truncate group-hover:text-primary transition-colors duration-150">
                            {item.target.title}
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1.5">
                            <span>{item.actionLabel}</span>
                            {item.count > 1 && (
                              <span className="px-1.5 py-0.5 rounded bg-muted/80 text-[10px] font-medium text-muted-foreground tabular-nums">
                                {item.count}×
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className="text-[11px] text-muted-foreground tabular-nums shrink-0"
                          title={formatExactTimestamp(item.timestamp)}
                        >
                          {formatRelativeTime(item.timestamp)}
                        </span>
                      </div>
                    );

                    if (item.target.href) {
                      return (
                        <Link
                          key={item.id}
                          href={item.target.href}
                          onClick={() => {
                            if (item.target.pedigreeId !== undefined) {
                              openTab(item.target.pedigreeId, item.target.title);
                            }
                          }}
                          className="block focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
                        >
                          {rowInner}
                        </Link>
                      );
                    }

                    return <div key={item.id}>{rowInner}</div>;
                  })}
                </div>

                {collapsedActivity.length > 8 && (
                  <button
                    type="button"
                    onClick={() => setShowAllActivity((v) => !v)}
                    className="w-full px-4 py-2.5 border-t border-border/60 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent/30 inline-flex items-center justify-center gap-1 transition-colors duration-150 cursor-pointer"
                  >
                    {showAllActivity ? "Show fewer" : `Show all ${collapsedActivity.length} events`}
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-150 ${showAllActivity ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Quick Create Pedigree Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">New Pedigree</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleQuickCreate} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <label htmlFor="quick-pedigree-title" className="text-xs font-medium text-foreground">
                Title
              </label>
              <Input
                id="quick-pedigree-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., BRCA1 Cascade — Family A"
                className="h-9 text-sm"
              />
            </div>

            {patients && patients.length > 0 && (
              <div className="space-y-1.5">
                <label htmlFor="quick-pedigree-patient" className="text-xs font-medium text-foreground">
                  Link Patient <span className="text-muted-foreground font-normal">(optional)</span>
                </label>
                <Select value={newPatientId} onValueChange={setNewPatientId}>
                  <SelectTrigger id="quick-pedigree-patient" className="h-9 text-sm">
                    <SelectValue placeholder="No linked patient" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No linked patient</SelectItem>
                    {patients.map((pt) => (
                      <SelectItem key={pt.id} value={String(pt.id)}>
                        {formatPatientName(pt)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {createError && (
              <p role="alert" className="text-xs text-destructive">
                {createError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={createPedigree.isPending}>
                {createPedigree.isPending ? "Creating…" : "Create & Open"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Clear Activity Confirmation Dialog */}
      <ConfirmDialog
        open={clearConfirmOpen}
        title="Clear Activity History"
        message="Remove all logged workspace activity events from this device? Your pedigrees, versions, and patient records are not affected."
        confirmLabel="Clear Activity"
        cancelLabel="Cancel"
        variant="destructive"
        onConfirm={() => {
          clearActivity.mutate(undefined, {
            onSettled: () => setClearConfirmOpen(false),
          });
        }}
        onCancel={() => setClearConfirmOpen(false)}
      />
    </section>
  );
}
