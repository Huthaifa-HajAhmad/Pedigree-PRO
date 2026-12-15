import { encryptDraft, decryptDraft } from "@workspace/api-client-react";
import { useState, useRef, useEffect, useCallback } from "react";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { parseCanvas } from "@/features/pedigree-editor/utils/helpers";
import { safeGetItem, safeSetItem, safeRemoveItem } from "@/lib/safe-local-storage";

export interface UsePedigreeDraftParams {
  id: number;
  pedigreeData: unknown;
  canvasRef: React.RefObject<CanvasData | null>;
  draftKeyRef: React.MutableRefObject<string>;
}

export function usePedigreeDraft({ id, pedigreeData, canvasRef, draftKeyRef }: UsePedigreeDraftParams) {
  const draftKey = `ppro_draft_${id}`;
  const draftCheckedRef = useRef(false);
  const draftEnabledRef = useRef(false);
  const [showDraftBanner, setShowDraftBanner] = useState(false);
  const [draftData, setDraftData] = useState<CanvasData | null>(null);

  const lastCanvasObjRef = useRef<CanvasData | null>(null);
  const lastCanvasJsonRef = useRef<string>("");
  const encryptedDraftRef = useRef<string>("");
  const draftEpochRef = useRef(0);

  // Keep draftKeyRef in sync
  useEffect(() => {
    draftKeyRef.current = `ppro_draft_${id}`;
  }, [id]);

  // Reset draft refs when navigating between pedigrees
  useEffect(() => {
    draftCheckedRef.current = false;
    draftEnabledRef.current = false;
    setShowDraftBanner(false);
    setDraftData(null);
    draftEpochRef.current += 1;
    lastCanvasObjRef.current = null;
    lastCanvasJsonRef.current = "";
    encryptedDraftRef.current = "";
  }, [id]);

  // Check for a newer local draft on initial pedigree load
  useEffect(() => {
    if (!pedigreeData || draftCheckedRef.current) return;
    draftCheckedRef.current = true;

    const checkDraft = async () => {
      try {
        const raw = safeGetItem(draftKey);
        if (raw) {
          let decrypted: string;
          let wasLegacyPlaintext = false;
          try {
            decrypted = await decryptDraft(raw);
          } catch {
            // Attempt backward-compatible migration of legacy plaintext draft
            const maybePlain = JSON.parse(raw);
            if (maybePlain && typeof maybePlain === "object" && (maybePlain.canvas || maybePlain.nodes)) {
              decrypted = raw;
              wasLegacyPlaintext = true;
            } else {
              throw new Error("Corrupted draft");
            }
          }

          const parsed = JSON.parse(decrypted) as {
            canvas?: CanvasData;
            nodes?: any[];
            edges?: any[];
            at?: number;
            timestamp?: number;
          };
          const canvasObj =
            parsed.canvas ??
            (parsed.nodes ? { nodes: parsed.nodes, edges: parsed.edges ?? [], annotations: [] } : null);
          const draftTime = parsed.at ?? parsed.timestamp ?? 0;
          const pedRecord = pedigreeData as unknown as {
            updated_at?: string;
            updatedAt?: string;
          };
          const rawServerTs = pedRecord.updated_at ?? pedRecord.updatedAt;
          let serverAt = 0;
          if (typeof rawServerTs === "string" && rawServerTs.trim().length > 0) {
            const trimmedTs = rawServerTs.trim();
            const isoTs = trimmedTs.includes("T") ? trimmedTs : `${trimmedTs.replace(" ", "T")}Z`;
            const parsedMs = Date.parse(isoTs);
            serverAt = Number.isFinite(parsedMs) ? parsedMs : 0;
          }
          if (canvasObj && draftTime > serverAt + 3000 && (canvasObj.nodes?.length ?? 0) > 0) {
            const sanitized = parseCanvas(JSON.stringify(canvasObj));
            setDraftData(sanitized);
            setShowDraftBanner(true);
            if (wasLegacyPlaintext) {
              const enc = await encryptDraft(JSON.stringify({ canvas: sanitized, at: draftTime }));
              safeSetItem(draftKey, enc);
            }
            return;
          }
        }
      } catch (err) {
        console.warn("Draft check failed or legacy draft unreadable:", err);
      }
      draftEnabledRef.current = true;
    };

    checkDraft();
  }, [pedigreeData, draftKey]);

  // Background draft encryption and auto-save helper (O(1) skip on unchanged reference)
  useEffect(() => {
    const interval = setInterval(async () => {
      const currentCanvas = canvasRef.current;
      if (!draftEnabledRef.current || !currentCanvas) return;
      if (currentCanvas === lastCanvasObjRef.current) return;
      const epochAtStart = draftEpochRef.current;
      const keyAtStart = draftKeyRef.current;
      try {
        const canvasJson = JSON.stringify(currentCanvas);
        if (canvasJson === lastCanvasJsonRef.current) {
          lastCanvasObjRef.current = currentCanvas;
          return;
        }
        const payload = JSON.stringify({ canvas: currentCanvas, at: Date.now() });
        const enc = await encryptDraft(payload);
        if (draftEpochRef.current !== epochAtStart || draftKeyRef.current !== keyAtStart) return;
        encryptedDraftRef.current = enc;
        if (safeSetItem(keyAtStart, enc)) {
          lastCanvasObjRef.current = currentCanvas;
          lastCanvasJsonRef.current = canvasJson;
        }
      } catch (err) {
        console.error("Auto-save draft failed:", err);
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [canvasRef, draftKeyRef]);

  // Save encrypted draft to localStorage on page/tab close or unmount
  useEffect(() => {
    const handleUnload = () => {
      if (!draftEnabledRef.current || !encryptedDraftRef.current) return;
      safeSetItem(draftKeyRef.current, encryptedDraftRef.current);
    };
    window.addEventListener("beforeunload", handleUnload);
    return () => {
      window.removeEventListener("beforeunload", handleUnload);
      // Attempt final save on unmount
      if (draftEnabledRef.current && encryptedDraftRef.current) {
        safeSetItem(draftKeyRef.current, encryptedDraftRef.current);
      }
    };
  }, [draftKeyRef]);

  const clearDraft = useCallback(
    (persistedCanvas?: CanvasData, persistedJson?: string) => {
      if (!persistedCanvas) {
        draftEpochRef.current += 1;
        safeRemoveItem(draftKeyRef.current);
        encryptedDraftRef.current = "";
        lastCanvasObjRef.current = null;
        lastCanvasJsonRef.current = "";
        return;
      }
      const resolvedJson = persistedJson ?? JSON.stringify(persistedCanvas);
      if (canvasRef.current === persistedCanvas) {
        draftEpochRef.current += 1;
        safeRemoveItem(draftKeyRef.current);
        encryptedDraftRef.current = "";
        lastCanvasObjRef.current = persistedCanvas;
        lastCanvasJsonRef.current = resolvedJson;
        return;
      }
      if (lastCanvasObjRef.current !== canvasRef.current) {
        draftEpochRef.current += 1;
        safeRemoveItem(draftKeyRef.current);
        encryptedDraftRef.current = "";
        lastCanvasObjRef.current = persistedCanvas;
        lastCanvasJsonRef.current = resolvedJson;
      }
    },
    [canvasRef, draftKeyRef],
  );

  const handleRestoreDraft = useCallback(
    (
      setCanvas: (c: CanvasData) => void,
      setHistory: (h: CanvasData[]) => void,
      setFuture: (f: CanvasData[]) => void,
    ) => {
      if (draftData) {
        setCanvas(draftData);
        setHistory([]);
        setFuture([]);
      }
      setShowDraftBanner(false);
      setDraftData(null);
      draftEnabledRef.current = true;
    },
    [draftData],
  );

  const handleDismissDraft = useCallback(() => {
    clearDraft();
    setShowDraftBanner(false);
    setDraftData(null);
    draftEnabledRef.current = true;
  }, [clearDraft]);

  return {
    showDraftBanner,
    draftEnabledRef,
    clearDraft,
    handleRestoreDraft,
    handleDismissDraft,
  };
}
