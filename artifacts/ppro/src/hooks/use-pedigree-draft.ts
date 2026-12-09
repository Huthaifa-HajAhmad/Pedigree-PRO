import type { Pedigree } from "@workspace/api-client-react";
import { encryptDraft, decryptDraft } from "@workspace/browser-backend";
import { useState, useRef, useEffect, useCallback } from "react";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { parseCanvas } from "@/features/pedigree-editor/utils/canvas-parse";

export interface UsePedigreeDraftParams {
  id: number;
  pedigreeData: Pedigree | null;
  canvasRef: React.RefObject<CanvasData | null>;
  draftKeyRef: React.MutableRefObject<string>;
}

// A stored draft is either the current `canvas` form or the older form that keeps people at the top level.
interface StoredDraft {
  canvas?: CanvasData;
  nodes?: CanvasData["nodes"];
  edges?: CanvasData["edges"];
  at?: number;
  timestamp?: number;
}

interface OfferedDraft {
  canvas: CanvasData;
  draftTime: number;
  legacy: boolean;
}

// Decrypts a stored draft. A plain-JSON draft from an older version is accepted too, and marked as legacy.
async function readStoredDraft(raw: string): Promise<{ text: string; legacy: boolean }> {
  try {
    return { text: await decryptDraft(raw), legacy: false };
  } catch {
    // Attempt backward-compatible migration of legacy plaintext draft
    const maybePlain = JSON.parse(raw);
    if (maybePlain && typeof maybePlain === "object" && (maybePlain.canvas || maybePlain.nodes)) {
      return { text: raw, legacy: true };
    }
    throw new Error("Corrupted draft");
  }
}

// Reads the canvas from either stored form. Returns null when the draft has no canvas.
function canvasOf(parsed: StoredDraft): CanvasData | null {
  if (parsed.canvas) return parsed.canvas;
  return parsed.nodes ? { nodes: parsed.nodes, edges: parsed.edges ?? [], annotations: [] } : null;
}

// If the saved pedigree's time can't be read, treat the draft as newer.
// Offering a restore is safer than silently overwriting unsaved work.
function isDraftNewer(draftTime: number, serverUpdatedAt: string): boolean {
  const serverAt = Date.parse(serverUpdatedAt);
  return Number.isNaN(serverAt) || draftTime > serverAt + 3000;
}

// Returns the stored draft when it has people and is newer than the saved pedigree, otherwise null.
async function findOfferableDraft(draftKey: string, serverUpdatedAt: string): Promise<OfferedDraft | null> {
  const raw = localStorage.getItem(draftKey);
  if (!raw) return null;
  const { text, legacy } = await readStoredDraft(raw);
  const parsed = JSON.parse(text) as StoredDraft;
  const canvas = canvasOf(parsed);
  const draftTime = parsed.at ?? parsed.timestamp ?? 0;
  if (!canvas || !isDraftNewer(draftTime, serverUpdatedAt) || (canvas.nodes?.length ?? 0) === 0) return null;
  return { canvas: parseCanvas(JSON.stringify(canvas)), draftTime, legacy };
}

interface DraftCheckParams {
  draftKey: string;
  pedigreeData: Pedigree | null;
  draftCheckedRef: React.MutableRefObject<boolean>;
  draftEnabledRef: React.MutableRefObject<boolean>;
  setDraftData: (draft: CanvasData | null) => void;
}

// Looks for a newer draft once per pedigree load. If one exists, it is offered; otherwise auto-save is enabled.
function useDraftCheck({ draftKey, pedigreeData, draftCheckedRef, draftEnabledRef, setDraftData }: DraftCheckParams): void {
  useEffect(() => {
    if (!pedigreeData || draftCheckedRef.current) return;
    draftCheckedRef.current = true;

    const checkDraft = async () => {
      try {
        const offered = await findOfferableDraft(draftKey, pedigreeData.updated_at);
        if (offered) {
          setDraftData(offered.canvas);
          if (offered.legacy) {
            const enc = await encryptDraft(JSON.stringify({ canvas: offered.canvas, at: offered.draftTime }));
            localStorage.setItem(draftKey, enc);
          }
          return;
        }
      } catch (err) {
        console.warn("Draft check failed or legacy draft unreadable:", err);
      }
      draftEnabledRef.current = true;
    };
    checkDraft();
  }, [pedigreeData, draftKey, draftCheckedRef, draftEnabledRef, setDraftData]);
}

interface DraftAutoSaveParams {
  id: number;
  canvasRef: React.RefObject<CanvasData | null>;
  draftKeyRef: React.MutableRefObject<string>;
  draftEnabledRef: React.MutableRefObject<boolean>;
}

// Encrypts the canvas every 1.5 seconds when it has changed, and keeps the latest draft in localStorage
// when the page closes or the editor unmounts.
function useDraftAutoSave({ id, canvasRef, draftKeyRef, draftEnabledRef }: DraftAutoSaveParams): () => void {
  const lastSerializedRef = useRef<string>("");
  const encryptedDraftRef = useRef<string>("");
  useEffect(() => {
    lastSerializedRef.current = "";
    encryptedDraftRef.current = "";
  }, [id]);

  useEffect(() => {
    const interval = setInterval(async () => {
      if (!draftEnabledRef.current || !canvasRef.current) return;
      try {
        // Compare only the canvas. The write time changes on every tick, so including it
        // would make an unchanged pedigree look edited every 1.5 seconds.
        const canvasJson = JSON.stringify(canvasRef.current);
        if (canvasJson === lastSerializedRef.current) return;
        lastSerializedRef.current = canvasJson;
        const enc = await encryptDraft(JSON.stringify({ canvas: canvasRef.current, at: Date.now() }));
        encryptedDraftRef.current = enc;
        localStorage.setItem(draftKeyRef.current, enc);
      } catch (err) {
        console.error("Auto-save draft failed:", err);
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [canvasRef, draftKeyRef, draftEnabledRef]);

  useEffect(() => {
    const saveLatest = () => {
      if (!draftEnabledRef.current || !encryptedDraftRef.current) return;
      try {
        localStorage.setItem(draftKeyRef.current, encryptedDraftRef.current);
      } catch {}
    };
    window.addEventListener("beforeunload", saveLatest);
    // Attempt a final save when the editor unmounts
    return () => {
      window.removeEventListener("beforeunload", saveLatest);
      saveLatest();
    };
  }, [draftKeyRef, draftEnabledRef, encryptedDraftRef]);

  return useCallback(() => {
    try { localStorage.removeItem(draftKeyRef.current); } catch {}
    lastSerializedRef.current = "";
    encryptedDraftRef.current = "";
  }, [draftKeyRef]);
}

export function usePedigreeDraft({ id, pedigreeData, canvasRef, draftKeyRef }: UsePedigreeDraftParams) {
  const draftKey = `ppro_draft_${id}`;
  const draftCheckedRef = useRef(false);
  const draftEnabledRef = useRef(false);
  // A draft on offer. The restore banner is shown while this is set.
  const [draftData, setDraftData] = useState<CanvasData | null>(null);

  // Keep draftKeyRef in sync
  useEffect(() => { draftKeyRef.current = draftKey; }, [draftKey, draftKeyRef]);

  // Reset draft refs when navigating between pedigrees
  useEffect(() => {
    draftCheckedRef.current = false;
    draftEnabledRef.current = false;
    setDraftData(null);
  }, [id]);

  useDraftCheck({ draftKey, pedigreeData, draftCheckedRef, draftEnabledRef, setDraftData });
  const clearDraft = useDraftAutoSave({ id, canvasRef, draftKeyRef, draftEnabledRef });

  const handleRestoreDraft = useCallback((setCanvas: (c: CanvasData) => void, setHistory: (h: CanvasData[]) => void, setFuture: (f: CanvasData[]) => void) => {
    if (draftData) {
      setCanvas(draftData);
      setHistory([]);
      setFuture([]);
    }
    setDraftData(null);
    draftEnabledRef.current = true;
  }, [draftData]);

  const handleDismissDraft = useCallback(() => {
    clearDraft();
    setDraftData(null);
    draftEnabledRef.current = true;
  }, [clearDraft]);

  return {
    showDraftBanner: draftData !== null,
    draftEnabledRef,
    clearDraft,
    handleRestoreDraft,
    handleDismissDraft,
  };
}
