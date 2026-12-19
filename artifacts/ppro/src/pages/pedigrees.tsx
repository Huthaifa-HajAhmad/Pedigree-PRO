import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListPedigrees,
  useDeletePedigree,
  useCreatePedigree,
  useListPatients,
  useListProfiles,
  queryKeys,
  getBackendInitError,
  getProfilePrivateKey,
} from "@workspace/api-client-react";
import { signData, computeHash } from "@workspace/crypto";
import { Plus, Trash2, Dna, Link2, Upload, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation } from "wouter";
import { z } from "zod";
import { ImportDialog } from "@/components/ImportDialog";
import { OpenShareLinkDialog } from "@/components/share/OpenShareLinkDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorDialog } from "@/components/shared/ErrorDialog";
import { FormLayout } from "@/components/shared/FormLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { SearchBar } from "@/components/shared/SearchBar";
import { TableSkeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePedigreeTabs } from "@/hooks/use-pedigree-tabs";
import { formatPatientName } from "@/lib/dashboard-utils";

const schema = z.object({
  title: z.string().min(1, "Title required"),
  patientId: z.string().optional(),
  notes: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

type SortField = "title" | "patient" | "versions" | "updated";
type SortDir = "asc" | "desc";

/** Compares by name in the chosen direction. Pedigrees without a patient stay last in both directions. */
function comparePatientNames(a: string | null, b: string | null, dir: 1 | -1): number {
  if (a === null || b === null) return Number(a === null) - Number(b === null);
  return dir * a.localeCompare(b);
}

export default function Pedigrees() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortField, setSortField] = useState<SortField>("updated");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (searchTimerRef.current !== null) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => setDebouncedSearch(search), 300);
    return () => {
      if (searchTimerRef.current !== null) clearTimeout(searchTimerRef.current);
    };
  }, [search]);
  const [open, setOpen] = useState(false);
  const [isPreparingSubmit, setIsPreparingSubmit] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmProps, setConfirmProps] = useState<{ title: string; message: string; onConfirm: () => void } | null>(
    null,
  );
  const [errorDialog, setErrorDialog] = useState<{
    open: boolean;
    title: string;
    message: string;
    error: Error | null;
    details: string;
  }>({
    open: false,
    title: "",
    message: "",
    error: null,
    details: "",
  });
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const { data: pedigrees, isLoading } = useListPedigrees({ search: debouncedSearch || undefined });
  const { data: patients } = useListPatients();
  const { data: profiles } = useListProfiles();
  const deletePedigree = useDeletePedigree();
  const createPedigree = useCreatePedigree();
  const { openTab, closeTab, pruneStaleTabs } = usePedigreeTabs();

  useEffect(() => {
    if (pedigrees) {
      pruneStaleTabs(new Set(pedigrees.map((p) => p.id)));
    }
  }, [pedigrees, pruneStaleTabs]);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { title: "", patientId: "", notes: "" },
  });

  const showErrorDialog = (title: string, message: string, error: Error) => {
    const backendError = getBackendInitError();
    setErrorDialog({
      open: true,
      title,
      message,
      error: backendError || error,
      details: backendError
        ? `Backend initialization error: ${backendError.message}`
        : `Error: ${error.message || "An unexpected error occurred"}`,
    });
  };

  const onSubmit = async (data: FormData) => {
    if (isPreparingSubmit || createPedigree.isPending) return;
    setIsPreparingSubmit(true);

    let canvasData: string;
    let canvasHash: string;
    let creatorKey: string;
    let creatorSignature: string | null;

    try {
      canvasData = JSON.stringify({ nodes: [], edges: [] });
      canvasHash = computeHash(canvasData);
      const activeProfile = profiles && profiles.length > 0 ? profiles[0] : null;
      const privateKey = activeProfile ? await getProfilePrivateKey(activeProfile.id) : null;
      const cryptoModule = await import("@workspace/crypto");
      creatorKey =
        activeProfile?.public_key ?? (privateKey ? await cryptoModule.getPublicKeyFromPrivate(privateKey) : "");
      creatorSignature = privateKey ? await signData(canvasHash, privateKey) : null;
    } catch (err) {
      setIsPreparingSubmit(false);
      showErrorDialog(
        "Failed to prepare pedigree",
        "Could not sign or prepare the pedigree record. See details below.",
        err instanceof Error ? err : new Error(String(err)),
      );
      return;
    }

    // The select uses the sentinel value "none" for "No patient". Passing it to
    // parseInt() yields NaN, which then gets bound as a patient_id.
    const parsedPatientId =
      data.patientId && data.patientId !== "none" ? Number.parseInt(data.patientId, 10) : Number.NaN;
    createPedigree.mutate(
      {
        title: data.title,
        patient_id: Number.isFinite(parsedPatientId) ? parsedPatientId : null,
        notes: data.notes?.trim() || null,
        canvas_data: canvasData,
        canvas_hash: canvasHash,
        creator_key: creatorKey,
        creator_signature: creatorSignature,
      },
      {
        onSettled: () => {
          setIsPreparingSubmit(false);
        },
        onSuccess: (pedigree) => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
          openTab(pedigree.id, pedigree.title);
          form.reset();
          setOpen(false);
          navigate(`/pedigrees/${pedigree.id}`);
        },
        onError: (error) => {
          showErrorDialog("Failed to create pedigree", "The pedigree could not be created. See details below.", error);
        },
      },
    );
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir(field === "title" || field === "patient" ? "asc" : "desc");
    }
  };

  const patientName = (id: number | null) => {
    const patient = patients?.find((p) => p.id === id);
    return patient ? formatPatientName(patient) : null;
  };

  const sortedPedigrees = pedigrees
    ? [...pedigrees].sort((a, b) => {
        const dir = sortDir === "asc" ? 1 : -1;
        switch (sortField) {
          case "title":
            return dir * a.title.localeCompare(b.title);
          case "patient":
            return comparePatientNames(patientName(a.patient_id), patientName(b.patient_id), dir);
          case "versions":
            return dir * (a.version_count - b.version_count);
          case "updated":
            return dir * (new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime());
          default:
            return 0;
        }
      })
    : [];

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 text-muted-foreground/30" />;
    return sortDir === "asc" ? (
      <ArrowUp className="w-3 h-3 text-primary" />
    ) : (
      <ArrowDown className="w-3 h-3 text-primary" />
    );
  };

  const handleDelete = (id: number, title: string) => {
    setConfirmProps({
      title: "Delete pedigree",
      message: `Delete "${title}"? This cannot be undone.`,
      onConfirm: () => {
        deletePedigree.mutate(id, {
          onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
            closeTab(id);
            setConfirmOpen(false);
          },
          onError: (error) => {
            setConfirmOpen(false);
            showErrorDialog(
              "Failed to delete pedigree",
              "The pedigree could not be deleted. See details below.",
              error,
            );
          },
        });
      },
    });
    setConfirmOpen(true);
  };

  return (
    <section className="p-6">
      <PageHeader
        icon={Dna}
        title="Pedigrees"
        subtitle={`${pedigrees?.length ?? 0} family trees`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ImportDialog>
              <Button variant="outline" data-testid="button-import-pedigree">
                <Upload className="w-4 h-4" /> Import
              </Button>
            </ImportDialog>
            <OpenShareLinkDialog>
              <Button variant="outline">
                <Link2 className="w-4 h-4" /> Open shared link
              </Button>
            </OpenShareLinkDialog>
            <FormLayout
              open={open}
              onOpenChange={setOpen}
              title="Create pedigree"
              submitLabel="Create & Open Editor"
              form={form}
              onSubmit={onSubmit}
              isSubmitting={isPreparingSubmit || createPedigree.isPending}
              trigger={
                <Button data-testid="button-new-pedigree">
                  <Plus className="w-4 h-4" /> New Pedigree
                </Button>
              }
            >
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-medium text-foreground">Title</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-title" className="bg-background border-border text-sm" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="patientId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-medium text-foreground">Patient (optional)</FormLabel>
                    <Select value={field.value ?? ""} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger data-testid="select-patient" className="bg-background border-border text-sm">
                          <SelectValue placeholder="Select patient" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-popover border-border">
                        <SelectItem value="none">No patient</SelectItem>
                        {patients?.map((p) => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            {p.last_name}, {p.first_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-medium text-foreground">Notes</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-notes" className="bg-background border-border text-sm" />
                    </FormControl>
                  </FormItem>
                )}
              />
            </FormLayout>
          </div>
        }
      />

      <SearchBar
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search pedigrees..."
        testId="input-search"
      />

      <div className="border border-border rounded-2xl bg-card surface-raised overflow-hidden">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 px-4 py-3 border-b border-border text-xs text-muted-foreground">
          <button
            type="button"
            onClick={() => toggleSort("title")}
            className="col-span-2 flex items-center gap-1 hover:text-foreground transition-colors"
          >
            Title
            <SortIcon field="title" />
          </button>
          <button
            type="button"
            onClick={() => toggleSort("patient")}
            className="flex items-center gap-1 hover:text-foreground transition-colors"
          >
            Patient
            <SortIcon field="patient" />
          </button>
          <button
            type="button"
            onClick={() => toggleSort("versions")}
            className="flex items-center gap-1 hover:text-foreground transition-colors"
          >
            Versions
            <SortIcon field="versions" />
          </button>
          <div className="text-center">Actions</div>
        </div>
        <div className="divide-y divide-border">
          {isLoading ? (
            <TableSkeleton rows={5} cols={5} />
          ) : sortedPedigrees.length === 0 ? (
            <EmptyState icon={Dna} title="No pedigrees found" description="Create your first pedigree or import one." />
          ) : (
            sortedPedigrees.map((p) => (
              <div
                key={p.id}
                data-testid={`row-pedigree-${p.id}`}
                className="grid grid-cols-2 md:grid-cols-5 gap-4 px-4 py-3 text-sm hover:bg-muted transition-colors items-center"
              >
                <Link
                  href={`/pedigrees/${p.id}`}
                  onClick={() => openTab(p.id, p.title)}
                  className="col-span-2 md:col-span-4 grid grid-cols-2 md:grid-cols-4 gap-4 items-center text-foreground hover:text-foreground hover:no-underline cursor-pointer"
                >
                  <div className="col-span-2 flex items-center gap-2">
                    <Dna className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                    <span className="font-medium truncate">{p.title}</span>
                  </div>
                  <div className="text-muted-foreground text-xs truncate">{patientName(p.patient_id) ?? "—"}</div>
                  <div className="text-muted-foreground text-xs truncate">
                    <span className="tabular-nums">
                      {p.version_count} ver{p.version_count !== 1 ? "s" : ""}
                    </span>
                    <span className="mx-1.5 text-muted-foreground/40">·</span>
                    <span>
                      {(() => {
                        try {
                          return new Date(p.updated_at).toLocaleDateString();
                        } catch {
                          return "—";
                        }
                      })()}
                    </span>
                  </div>
                </Link>
                <div className="flex items-center justify-center gap-1">
                  <button
                    type="button"
                    data-testid={`button-delete-${p.id}`}
                    onClick={() => handleDelete(p.id, p.title)}
                    className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded hover:bg-destructive/10"
                    title="Delete pedigree"
                    aria-label={`Delete pedigree ${p.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {confirmProps && (
        <ConfirmDialog
          open={confirmOpen}
          title={confirmProps.title}
          message={confirmProps.message}
          variant="destructive"
          confirmLabel="Delete"
          isPending={deletePedigree.isPending}
          onConfirm={confirmProps.onConfirm}
          onCancel={() => {
            if (!deletePedigree.isPending) setConfirmOpen(false);
          }}
        />
      )}

      <ErrorDialog
        open={errorDialog.open}
        onOpenChange={(open) => setErrorDialog({ ...errorDialog, open })}
        title={errorDialog.title}
        message={errorDialog.message}
        error={errorDialog.error}
        details={errorDialog.details}
      />
    </section>
  );
}
