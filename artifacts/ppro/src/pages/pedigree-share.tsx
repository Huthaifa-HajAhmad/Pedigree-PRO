import { getShareFragment, useGetSharedPedigree, useImportShared, useListProfiles } from "@workspace/api-client-react";
import { Loader2, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useParams } from "wouter";
import Onboarding from "@/components/Onboarding";
import { SharedPedigreeHeader } from "@/components/share/SharedPedigreeHeader";
import { SharedPedigreeLegend } from "@/components/share/SharedPedigreeLegend";
import { SharedPedigreeUnavailable } from "@/components/share/SharedPedigreeUnavailable";
import { ReadOnlyCanvas } from "@/features/pedigree-editor/canvas/ReadOnlyCanvas";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

function parseCanvas(raw: string | null | undefined): CanvasData {
  if (!raw) return { nodes: [], edges: [], annotations: [] };
  try {
    const parsed = JSON.parse(raw);
    return parsed && Array.isArray(parsed.nodes)
      ? { nodes: parsed.nodes ?? [], edges: parsed.edges ?? [], annotations: parsed.annotations ?? [] }
      : { nodes: [], edges: [], annotations: [] };
  } catch {
    return { nodes: [], edges: [], annotations: [] };
  }
}

/** Opens the link, and opens it again when the part after `#` is added to the address later. */
function useSharedLink(token: string) {
  const query = useGetSharedPedigree(token);
  const { data, refetch } = query;

  // Remove the key from the address bar once the pedigree is open, so it does not
  // stay in the browser history. `getShareFragment` keeps it in memory for "Save".
  useEffect(() => {
    if (data && !data.decryptError && window.location.hash) {
      getShareFragment(token);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, [data, token]);

  useEffect(() => {
    const reopen = () => void refetch();
    window.addEventListener("hashchange", reopen);
    return () => window.removeEventListener("hashchange", reopen);
  }, [refetch]);

  return query;
}

export default function PedigreeShare() {
  const { token = "" } = useParams<{ token: string }>();
  const [, navigate] = useLocation();
  const { data: pedigree, isLoading, refetch } = useSharedLink(token);
  const { data: profiles } = useListProfiles();
  const importShared = useImportShared();
  const [needsProfile, setNeedsProfile] = useState(false);

  const savePedigree = () => importShared.mutate(token, { onSuccess: (saved) => navigate(`/pedigrees/${saved.id}`) });

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-dvh gap-3 bg-background">
        <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" aria-hidden="true" />
        <div className="text-sm text-muted-foreground">Opening the shared pedigree…</div>
      </div>
    );
  }

  if (!pedigree || pedigree.decryptError) {
    return (
      <SharedPedigreeUnavailable
        message={pedigree?.decryptError ?? "Something went wrong while opening this link."}
        isLocked={pedigree?.encrypted ?? false}
        onRetry={() => void refetch()}
      />
    );
  }

  if (needsProfile) {
    return (
      <Onboarding
        intro="To save this pedigree you need a profile on this device. The shared link stays open while you create it."
        continueLabel="Save the pedigree"
        onCancel={() => setNeedsProfile(false)}
        onComplete={() => {
          setNeedsProfile(false);
          savePedigree();
        }}
      />
    );
  }

  const canvas = parseCanvas(pedigree.canvas_data);

  return (
    <div className="flex flex-col h-dvh overflow-hidden bg-background">
      <SharedPedigreeHeader
        pedigree={pedigree}
        isSaving={importShared.isPending}
        canSave={profiles !== undefined}
        onSave={() => (profiles?.length ? savePedigree() : setNeedsProfile(true))}
      />

      {importShared.isError && (
        <div
          role="alert"
          className="flex items-start gap-2 px-5 py-2.5 border-b border-destructive/30 bg-destructive/5 text-destructive flex-shrink-0"
        >
          <ShieldAlert className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <div className="text-xs">
            <p className="font-semibold">Could not save this pedigree</p>
            <p className="opacity-80 mt-0.5">
              {importShared.error instanceof Error ? importShared.error.message : String(importShared.error)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => importShared.reset()}
            className="ml-auto text-xs font-semibold opacity-70 hover:opacity-100 transition-opacity"
            aria-label="Dismiss save error"
          >
            ✕
          </button>
        </div>
      )}

      <div
        className="flex-1 overflow-hidden relative bg-background"
        style={{
          backgroundImage: "radial-gradient(circle, hsl(var(--muted-foreground) / 0.15) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      >
        {canvas.nodes.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <span className="text-muted-foreground text-sm">No pedigree data in this canvas.</span>
          </div>
        ) : (
          <ReadOnlyCanvas canvas={canvas} />
        )}
      </div>

      {pedigree.notes && (
        <div className="px-5 py-3 border-t flex-shrink-0 bg-card">
          <span className="text-xs text-muted-foreground mr-2">Notes:</span>
          <span className="text-xs text-foreground/70">{pedigree.notes}</span>
        </div>
      )}

      <SharedPedigreeLegend />
    </div>
  );
}
