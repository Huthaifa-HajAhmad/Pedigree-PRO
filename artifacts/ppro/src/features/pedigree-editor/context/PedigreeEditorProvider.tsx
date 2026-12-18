import { useQueryClient } from "@tanstack/react-query";
import {
  useGetPedigree,
  useListPedigrees,
  useUpdatePedigree,
  useListVersions,
  useSaveVersion,
  useRestoreVersion,
  useDeleteVersion,
  useListProfiles,
  useDeletePedigree,
  queryKeys,
  getProfilePrivateKey,
} from "@workspace/api-client-react";
import { signData, computeHash as cryptoComputeHash, getPublicKeyFromPrivate } from "@workspace/crypto";
import {
  useReducer,
  useRef,
  useCallback,
  useEffect,
  useMemo,
  createContext,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useLocation } from "wouter";
import { usePedigreeAlignment } from "../hooks/use-pedigree-alignment";
import { usePedigreeAnnotations } from "../hooks/use-pedigree-annotations";
import { usePedigreeGraphOperations } from "../hooks/use-pedigree-graph-operations";
import { usePedigreeMutations } from "../hooks/use-pedigree-mutations";
import { pedigreeEditorReducer } from "./reducer";
import { INITIAL_STATE, type PedigreeEditorContextValue, type PedigreeEditorAction } from "./types";
import type { PedigreeNode, CanvasData } from "@/features/pedigree-editor/canvas/types";
import { NODE_SIZE, NODE_GAP, GEN_GRID } from "@/features/pedigree-editor/canvas/types";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { usePedigreeCanvas, resolveNodeClickSelection } from "@/features/pedigree-editor/hooks/use-pedigree-canvas";
import {
  addInterviewSiblingsBatch,
  markUnaskedSiblingsUnaffected,
} from "@/features/pedigree-editor/interview-studio/interview-batch-mutations";
import { seedBaseFamily, promoteNodeAndPathToProband } from "@/features/pedigree-editor/utils/base-family";
import { parseCanvas } from "@/features/pedigree-editor/utils/helpers";
import {
  addInterviewChild,
  addInterviewParents,
  addInterviewPartner,
  addInterviewSibling,
} from "@/features/pedigree-editor/utils/interview-mutations";
import { usePedigreeDraft } from "@/hooks/use-pedigree-draft";
import { usePedigreeKeyboard } from "@/hooks/use-pedigree-keyboard";
import { usePedigreeTabs, resolveNextLocationAfterCloseTab } from "@/hooks/use-pedigree-tabs";
import { toast } from "@/hooks/use-toast";
import { computeAutoLayout } from "@/lib/auto-layout";
import { recordDiagnostic } from "@/lib/diagnostics";
import { generateThumbnail } from "@/lib/generate-thumbnail";
import { resolveAndRecenter, buildGenerations, makeSpaceAtX, resolveAllCollisions } from "@/lib/layout-engine";
import { computeAutoLabels, computeGenerationRailEntries } from "@/lib/pedigree-labels";
import { validatePedigree, type ValidationResult } from "@/lib/validate-pedigree";

const W = 1400;
const H = 900;

export const PedigreeEditorContext = createContext<PedigreeEditorContextValue | null>(null);

export function PedigreeEditorProvider({ id, children }: { id: number; children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { data: pedigree } = useGetPedigree(id);
  const { data: allPedigrees } = useListPedigrees();
  const { data: versions, isLoading: versionsLoading } = useListVersions(id);
  const { data: profiles } = useListProfiles();
  const updatePedigree = useUpdatePedigree();
  const deletePedigree = useDeletePedigree();
  const saveVersionMutation = useSaveVersion();
  const restoreVersionMutation = useRestoreVersion();
  const deleteVersionMutation = useDeleteVersion();

  const [state, rawDispatch] = useReducer(pedigreeEditorReducer, INITIAL_STATE);
  const stateRef = useRef(state);
  stateRef.current = state;

  const { config } = useCanvasConfig();
  const configRef = useRef(config);
  configRef.current = config;

  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<CanvasData | null>(state.canvas);
  const preDragCanvasRef = useRef<CanvasData | null>(null);
  useEffect(() => {
    canvasRef.current = state.canvas;
  }, [state.canvas]);
  const lassoRef = useRef<{ startSVG: { x: number; y: number }; curSVG: { x: number; y: number } } | null>(null);
  const isLassoingRef = useRef(false);
  const lassoRectRef = useRef<SVGRectElement>(null);
  const spaceHeldRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const panRafRef = useRef<number | null>(null);
  const mouseCoordsRef = useRef<{ x: number; y: number } | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const pendingAnnDragRef = useRef<{
    annId: string;
    startSVG: { x: number; y: number };
    initOffset: { x: number; y: number };
    labelBelowHeight: number;
    stackIndex: number;
  } | null>(null);
  const draftKeyRef = useRef(`ppro_draft_${id}`);
  useEffect(() => {
    draftKeyRef.current = `ppro_draft_${id}`;
  }, [id]);
  const initialSyncDoneRef = useRef(false);
  const justHydratedRef = useRef(false);
  const lastPersistedCanvasRef = useRef<string>("");
  const autoSavePedigreeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (autoSavePedigreeTimerRef.current) {
        clearTimeout(autoSavePedigreeTimerRef.current);
        autoSavePedigreeTimerRef.current = null;
      }
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (panRafRef.current !== null) {
        cancelAnimationFrame(panRafRef.current);
        panRafRef.current = null;
      }
    };
  }, []);
  const lastNodesLengthRef = useRef(state.canvas.nodes.length);
  const lastEdgesLengthRef = useRef(state.canvas.edges.length);
  const skipLiveLayoutRef = useRef(false);

  const dispatch = useCallback((action: PedigreeEditorAction) => {
    if (
      action.type === "UNDO" ||
      action.type === "REDO" ||
      action.type === "SET_CANVAS" ||
      action.type === "ENTER_PREVIEW" ||
      action.type === "EXIT_PREVIEW"
    ) {
      skipLiveLayoutRef.current = true;
    }
    rawDispatch(action);
  }, []);

  useEffect(() => {
    initialSyncDoneRef.current = false;
    justHydratedRef.current = false;
    lastPersistedCanvasRef.current = "";
    if (autoSavePedigreeTimerRef.current) {
      clearTimeout(autoSavePedigreeTimerRef.current);
      autoSavePedigreeTimerRef.current = null;
    }
    dispatch({ type: "SET_STATE", patch: { saveStatus: "idle" } });
  }, [id, dispatch]);

  const { showDraftBanner, draftEnabledRef, clearDraft, handleRestoreDraft, handleDismissDraft } = usePedigreeDraft({
    id,
    pedigreeData: pedigree ?? null,
    canvasRef,
    draftKeyRef,
  });

  const resolveSigningIdentity = useCallback(async () => {
    const activeProfile = profiles && profiles.length > 0 ? profiles[0] : null;
    if (!activeProfile) {
      return { privateKey: null as string | null, publicKey: pedigree?.creator_key ?? "" };
    }
    const privateKey = await getProfilePrivateKey(activeProfile.id);
    if (privateKey) {
      const derivedPublicKey = await getPublicKeyFromPrivate(privateKey);
      return { privateKey, publicKey: derivedPublicKey };
    }
    return { privateKey: null, publicKey: activeProfile.public_key ?? pedigree?.creator_key ?? "" };
  }, [profiles, pedigree?.creator_key]);

  const persistCanvasToPedigree = useCallback(
    async (
      targetCanvas: CanvasData,
      preSerializedJson?: string,
      preComputedHash?: string,
      preResolvedIdentity?: { privateKey: string | null; publicKey: string },
    ) => {
      if (autoSavePedigreeTimerRef.current) {
        clearTimeout(autoSavePedigreeTimerRef.current);
        autoSavePedigreeTimerRef.current = null;
      }
      const canvasData = preSerializedJson ?? JSON.stringify(targetCanvas);
      if (canvasData === lastPersistedCanvasRef.current) return;

      if (isMountedRef.current) {
        dispatch({ type: "SET_STATE", patch: { saveStatus: "saving" } });
      }
      try {
        const canvasHash = preComputedHash ?? cryptoComputeHash(canvasData);
        const { privateKey, publicKey: creatorKey } = preResolvedIdentity ?? (await resolveSigningIdentity());
        const creatorSignature = privateKey ? await signData(canvasHash, privateKey) : null;

        await updatePedigree.mutateAsync({
          id,
          input: {
            canvas_data: canvasData,
            creator_key: creatorKey,
            creator_signature: creatorSignature,
          },
        });
        lastPersistedCanvasRef.current = canvasData;
        clearDraft(targetCanvas, canvasData);
        recordDiagnostic("pedigree_saved", {
          nodeCount: targetCanvas.nodes.length,
          edgeCount: targetCanvas.edges.length,
        });
        if (isMountedRef.current) {
          dispatch({ type: "SET_STATE", patch: { saveStatus: "saved" } });
        }
      } catch (err) {
        console.error("Auto-save pedigree failed:", err);
        if (isMountedRef.current) {
          dispatch({ type: "SET_STATE", patch: { saveStatus: "idle" } });
        }
      }
    },
    [id, updatePedigree, clearDraft, dispatch, resolveSigningIdentity],
  );

  const persistCanvasRef = useRef(persistCanvasToPedigree);
  persistCanvasRef.current = persistCanvasToPedigree;

  const backgroundSaveVersion = useCallback(
    async (label: string, customCanvas?: CanvasData) => {
      try {
        const targetCanvas = customCanvas ?? stateRef.current.canvas;
        const canvasData = JSON.stringify(targetCanvas);
        const canvasHash = cryptoComputeHash(canvasData);
        const identity = await resolveSigningIdentity();
        await persistCanvasToPedigree(targetCanvas, canvasData, canvasHash, identity);
        const t = generateThumbnail(targetCanvas);
        const { privateKey, publicKey } = identity;
        const activeProfile = profiles && profiles.length > 0 ? profiles[0] : null;
        const saverKey = privateKey ? publicKey : (activeProfile?.public_key ?? "");
        const saverSignature = privateKey ? await signData(canvasHash, privateKey) : null;
        await saveVersionMutation.mutateAsync({
          pedigreeId: id,
          input: {
            canvas_data: canvasData,
            canvas_hash: canvasHash,
            label,
            thumbnail: t,
            saver_key: saverKey,
            saver_signature: saverSignature,
          },
        });
        clearDraft(targetCanvas, canvasData);
        recordDiagnostic("version_saved", {
          hasLabel: Boolean(label),
          nodeCount: targetCanvas.nodes.length,
          edgeCount: targetCanvas.edges.length,
        });
        queryClient.invalidateQueries({ queryKey: queryKeys.versions(id) });
      } catch (e) {
        console.error("Auto-checkpoint save failed", e);
      }
    },
    [id, profiles, queryClient, saveVersionMutation, clearDraft, persistCanvasToPedigree, resolveSigningIdentity],
  );

  useEffect(() => {
    if (pedigree?.id === id && pedigree.canvas_data !== undefined && !initialSyncDoneRef.current) {
      const parsed = parseCanvas(pedigree.canvas_data);
      recordDiagnostic("canvas_loaded", {
        nodeCount: parsed.nodes.length,
        edgeCount: parsed.edges.length,
      });
      skipLiveLayoutRef.current = true;
      justHydratedRef.current = true;
      dispatch({ type: "SET_CANVAS", canvas: parsed });
      initialSyncDoneRef.current = true;
      if (parsed.nodes.length > 0) {
        const pad = 40 * 0.5;
        const xs = parsed.nodes.map((n) => n.x);
        const ys = parsed.nodes.map((n) => n.y);
        const minX = Math.min(...xs) - pad;
        const maxX = Math.max(...xs) + pad + 40;
        const minY = Math.min(...ys) - pad;
        const maxY = Math.max(...ys) + pad + 40;
        const spanX = maxX - minX;
        const spanY = maxY - minY;
        const zoom = Math.max(0.7, Math.min(4.0, Math.max(spanX / (W * 0.88), spanY / (H * 0.88))));
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        dispatch({
          type: "SET_STATE",
          patch: {
            viewBox: { x: cx - (W * zoom) / 2, y: cy - (H * zoom) / 2, zoom },
          },
        });
      } else {
        dispatch({
          type: "SET_STATE",
          patch: {
            viewBox: { x: 0, y: 0, zoom: 1 },
          },
        });
      }
    }
  }, [id, pedigree?.id, pedigree?.canvas_data, dispatch]);

  const autoLabels = useMemo(
    () => computeAutoLabels(state.canvas.nodes, state.canvas.edges),
    [state.canvas.nodes, state.canvas.edges],
  );

  // validatePedigree reads only edges + node (id, type, stillbirth, label); skip full graph
  // re-validation on pure coordinate drag frames while keeping exact reference stability.
  const validationCacheRef = useRef<{
    edges: CanvasData["edges"];
    nodeSig: Array<{ id: string; type: PedigreeNode["type"]; stillbirth: boolean; label: string }>;
    result: ValidationResult;
  } | null>(null);

  const validation = useMemo(() => {
    const prev = validationCacheRef.current;
    const { nodes, edges } = state.canvas;
    if (prev && prev.edges === edges && prev.nodeSig.length === nodes.length) {
      let same = true;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]!;
        const s = prev.nodeSig[i]!;
        if (
          n.id !== s.id ||
          n.type !== s.type ||
          Boolean(n.stillbirth) !== s.stillbirth ||
          (n.label ?? "") !== s.label
        ) {
          same = false;
          break;
        }
      }
      if (same) return prev.result;
    }
    const result = validatePedigree(state.canvas);
    validationCacheRef.current = {
      edges,
      nodeSig: nodes.map((n) => ({
        id: n.id,
        type: n.type,
        stillbirth: Boolean(n.stillbirth),
        label: n.label ?? "",
      })),
      result,
    };
    return result;
  }, [state.canvas]);

  const searchMatches = useMemo(() => {
    const q = state.searchQuery.trim().toLowerCase();
    if (!q) return [];
    return state.canvas.nodes
      .filter((n) => {
        const autoLabel = autoLabels.get(n.id) ?? "";
        return (
          (n.label && n.label.toLowerCase().includes(q)) ||
          autoLabel.toLowerCase().includes(q) ||
          (n.condition && n.condition.toLowerCase().includes(q)) ||
          (n.notes && n.notes.toLowerCase().includes(q)) ||
          Boolean(
            n.features?.some(
              (f) => f.text.toLowerCase().includes(q) || Boolean(f.hpoId && f.hpoId.toLowerCase().includes(q)),
            ),
          )
        );
      })
      .map((n) => n.id);
  }, [state.canvas.nodes, state.searchQuery, autoLabels]);

  const generationRailEntries = useMemo(
    () => computeGenerationRailEntries(state.canvas.nodes, state.canvas.edges),
    [state.canvas.nodes, state.canvas.edges],
  );

  const legendEntries = useMemo(() => {
    const nt = new Set(state.canvas.nodes.map((n) => n.type));
    const et = new Set(state.canvas.edges.map((e) => e.type));
    const list: Array<{ key: string; label: string }> = [];

    if (nt.has("male")) list.push({ key: "male", label: "Male" });
    if (nt.has("female")) list.push({ key: "female", label: "Female" });
    if (nt.has("unknown")) list.push({ key: "unknown", label: "Unknown sex" });
    if (nt.has("pregnancy")) list.push({ key: "pregnancy", label: "Pregnancy" });
    if (nt.has("sab")) list.push({ key: "sab", label: "Spontaneous Abortion (SAB)" });
    if (state.canvas.nodes.some((n) => n.stillbirth)) list.push({ key: "stillbirth", label: "Stillbirth (SB)" });

    if (state.canvas.nodes.some((n) => n.affected && (!n.shading || n.shading === "solid") && !n.condition)) {
      list.push({ key: "affected", label: "Affected" });
    }
    if (state.canvas.nodes.some((n) => n.interview?.statusUnknown && !n.affected)) {
      list.push({ key: "statusUnknown", label: "Unknown affected status" });
    }
    if (state.canvas.nodes.some((n) => n.carrier && !n.affected)) list.push({ key: "carrier", label: "Carrier" });
    if (state.canvas.nodes.some((n) => n.deceased)) list.push({ key: "deceased", label: "Deceased" });
    if (state.canvas.nodes.some((n) => n.proband)) list.push({ key: "proband", label: "Proband" });
    if (et.has("consanguinity")) list.push({ key: "consanguinity", label: "Consanguineous union" });

    const shadingLabels = new Map<string, string>();
    state.canvas.nodes.forEach((n) => {
      if (n.shading) {
        if (n.shading === "solid" && !n.condition) return;
        const cond = n.condition || "";
        if (cond) {
          shadingLabels.set(n.shading, cond);
        } else if (!shadingLabels.has(n.shading)) {
          shadingLabels.set(n.shading, "...");
        }
      }
    });

    shadingLabels.forEach((label, shadingKey) => {
      list.push({ key: `shading-${shadingKey}`, label });
    });

    return list;
  }, [state.canvas.nodes, state.canvas.edges]);

  const setLocation = useLocation()[1];
  const {
    tabs,
    openTab,
    closeTab,
    closeOtherTabs,
    reorderTabs,
    renameTab: renameTabLocal,
    syncWithPedigrees,
  } = usePedigreeTabs();

  useEffect(() => {
    if (allPedigrees && allPedigrees.length > 0) {
      syncWithPedigrees(allPedigrees);
    }
  }, [allPedigrees, syncWithPedigrees]);

  useEffect(() => {
    if (pedigree?.id === id && pedigree?.title) {
      openTab(pedigree.id, pedigree.title);
    }
  }, [id, pedigree?.id, pedigree?.title, openTab]);

  const tabItems = useMemo(() => tabs.map((t) => ({ id: t.id, title: t.title })), [tabs]);

  const visibleGenRows = useMemo(() => {
    const set = new Set<number>();
    for (const n of state.canvas.nodes) {
      set.add(Math.round(n.y / GEN_GRID) * GEN_GRID);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [state.canvas.nodes]);

  const runAutoLayout = useCallback(
    (preservePositions: boolean, isManual = false) => {
      const startedAt = performance.now();
      const layoutConfig = stateRef.current.canvas.settings?.config ?? configRef.current;

      if (preservePositions) {
        dispatch({
          type: "UPDATE_CANVAS",
          updater: (p) => {
            const localConfig = p.settings?.config;
            const annFs = localConfig?.annFontSize ?? configRef.current.annFontSize ?? 12;
            const genoFs = localConfig?.genotypeFontSize ?? configRef.current.genotypeFontSize ?? 12;
            const fontScale = 1.0 + Math.max(0, Math.max(annFs, genoFs) - 12) * 0.05;
            const cfgNodeGap = (localConfig?.nodeGap ?? configRef.current.nodeGap ?? NODE_GAP) * fontScale;
            const cfgGenGrid = localConfig?.genGrid ?? configRef.current.genGrid ?? GEN_GRID;
            const cfgTwinGapMono =
              (localConfig?.twinGapMono ?? configRef.current.twinGapMono ?? NODE_SIZE * 0.55) * fontScale;
            const cfgTwinGapDizygotic =
              (localConfig?.twinGapDizygotic ?? configRef.current.twinGapDizygotic ?? NODE_SIZE * 0.8) * fontScale;

            const genIndexOf = buildGenerations(p.nodes, p.edges);
            const resolved = resolveAndRecenter(
              p.nodes,
              p.edges,
              undefined,
              genIndexOf,
              undefined,
              undefined,
              cfgNodeGap,
              cfgGenGrid,
              cfgTwinGapMono,
              cfgTwinGapDizygotic,
              configRef.current.crossingMinimizationSweeps,
            );
            return { ...p, nodes: resolved };
          },
        });
        recordDiagnostic("auto_layout", {
          nodeCount: stateRef.current.canvas.nodes.length,
          elapsedMs: Math.round(performance.now() - startedAt),
          liveMode: true,
        });
        return;
      }

      const newNodes = computeAutoLayout(
        stateRef.current.canvas.nodes,
        stateRef.current.canvas.edges,
        false,
        layoutConfig,
        W,
      );
      recordDiagnostic("auto_layout", {
        nodeCount: newNodes.length,
        elapsedMs: Math.round(performance.now() - startedAt),
        liveMode: false,
      });
      dispatch({ type: "UPDATE_CANVAS", updater: (p) => ({ ...p, nodes: newNodes }) });

      if (isManual) {
        const currentNodes = stateRef.current.canvas.nodes;
        if (currentNodes.length > 0) {
          const pad = 40 * 0.5;
          const xs = currentNodes.map((n) => n.x);
          const ys = currentNodes.map((n) => n.y);
          const minX = Math.min(...xs) - pad;
          const maxX = Math.max(...xs) + pad + 40;
          const minY = Math.min(...ys) - pad;
          const maxY = Math.max(...ys) + pad + 40;
          const spanX = maxX - minX;
          const spanY = maxY - minY;
          const zoom = Math.max(0.7, Math.min(4.0, Math.max(spanX / (W * 0.88), spanY / (H * 0.88))));
          const cx = (minX + maxX) / 2;
          const cy = (minY + maxY) / 2;
          dispatch({
            type: "SET_STATE",
            patch: {
              viewBox: { x: cx - (W * zoom) / 2, y: cy - (H * zoom) / 2, zoom },
            },
          });
        }
      }
    },
    [configRef, dispatch],
  );

  useEffect(() => {
    const curNodesLen = state.canvas.nodes.length;
    const curEdgesLen = state.canvas.edges.length;

    if (skipLiveLayoutRef.current) {
      skipLiveLayoutRef.current = false;
    }

    lastNodesLengthRef.current = curNodesLen;
    lastEdgesLengthRef.current = curEdgesLen;

    if (!initialSyncDoneRef.current || state.isPreviewMode) {
      return;
    }

    if (justHydratedRef.current) {
      justHydratedRef.current = false;
      lastPersistedCanvasRef.current = JSON.stringify(state.canvas);
      return;
    }

    if (autoSavePedigreeTimerRef.current) {
      clearTimeout(autoSavePedigreeTimerRef.current);
    }
    autoSavePedigreeTimerRef.current = setTimeout(() => {
      autoSavePedigreeTimerRef.current = null;
      const targetCanvas = stateRef.current.canvas;
      const serialized = JSON.stringify(targetCanvas);
      if (serialized === lastPersistedCanvasRef.current) {
        return;
      }
      void persistCanvasRef.current(targetCanvas, serialized);
    }, 450);
  }, [state.canvas, state.isPreviewMode]);

  const openFamilyPanel = useCallback(() => {
    if (stateRef.current.canvas.nodes.length === 0 && !stateRef.current.isPreviewMode) {
      const { canvas: seeded, probandId } = seedBaseFamily();
      const xs = seeded.nodes.map((n) => n.x);
      const ys = seeded.nodes.map((n) => n.y);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      dispatch({ type: "UPDATE_CANVAS", updater: () => seeded });
      dispatch({
        type: "SET_STATE",
        patch: {
          familyPanelOpen: true,
          familyPanelMode: "listen",
          selectedIds: new Set([probandId]),
          selectedAnnotationId: null,
          viewBox: { x: cx - W / 2, y: cy - H / 2, zoom: 1 },
        },
      });
      return;
    }
    const { canvas, selectedIds } = stateRef.current;
    const focus =
      (selectedIds.size === 1 && canvas.nodes.find((n) => selectedIds.has(n.id))) ||
      canvas.nodes.find((n) => n.proband) ||
      canvas.nodes[0];
    dispatch({
      type: "SET_STATE",
      patch: {
        familyPanelOpen: true,
        familyPanelMode: "listen",
        selectedIds: new Set(focus ? [focus.id] : []),
        selectedAnnotationId: null,
      },
    });
  }, [dispatch]);

  const toggleFamilyPanel = useCallback(() => {
    if (stateRef.current.familyPanelOpen) {
      dispatch({ type: "SET_STATE", patch: { familyPanelOpen: false } });
    } else {
      openFamilyPanel();
    }
  }, [dispatch, openFamilyPanel]);

  const interviewAddSibling = useCallback(
    (sourceId: string, sex: "female" | "male") => {
      dispatch({
        type: "UPDATE_CANVAS_AND_SELECT",
        run: (prev) => {
          const res = addInterviewSibling(prev, sourceId, sex);
          return { canvas: res.canvas, selectedId: res.createdId };
        },
      });
    },
    [dispatch],
  );

  const interviewAddChild = useCallback(
    (sourceId: string, sex: PedigreeNode["type"] = "unknown", otherPartnerId?: string) => {
      dispatch({
        type: "UPDATE_CANVAS_AND_SELECT",
        run: (prev) => {
          const res = addInterviewChild(prev, sourceId, sex, otherPartnerId);
          return { canvas: res.canvas, selectedId: res.createdId };
        },
      });
    },
    [dispatch],
  );

  const interviewAddPartner = useCallback(
    (sourceId: string) => {
      dispatch({
        type: "UPDATE_CANVAS_AND_SELECT",
        run: (prev) => {
          const res = addInterviewPartner(prev, sourceId);
          return { canvas: res.canvas, selectedId: res.createdId };
        },
      });
    },
    [dispatch],
  );

  const interviewAddParents = useCallback(
    (sourceId: string) => {
      dispatch({
        type: "UPDATE_CANVAS_AND_SELECT",
        run: (prev) => {
          const res = addInterviewParents(prev, sourceId);
          return { canvas: res.canvas, selectedId: res.createdIds[0] ?? null };
        },
      });
    },
    [dispatch],
  );

  const interviewAddSiblingsBatch = useCallback(
    (sourceId: string, sex: "female" | "male", count: number) => {
      dispatch({
        type: "UPDATE_CANVAS_AND_SELECT",
        run: (prev) => {
          const res = addInterviewSiblingsBatch(prev, sourceId, sex, count);
          return { canvas: res.canvas, selectedId: res.createdIds[0] ?? null };
        },
      });
    },
    [dispatch],
  );

  const interviewClearUnaskedSiblings = useCallback(
    (sourceId: string) => {
      dispatch({
        type: "UPDATE_CANVAS",
        updater: (prev) => markUnaskedSiblingsUnaffected(prev, sourceId).canvas,
      });
    },
    [dispatch],
  );

  const interviewUpdateNode = useCallback(
    (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode, opts?: { skipHistory?: boolean }) => {
      dispatch({
        type: "UPDATE_CANVAS",
        pushHistory: !opts?.skipHistory,
        updater: (prev) => {
          const promoted = promoteNodeAndPathToProband(prev, nodeId);
          return {
            ...promoted,
            nodes: promoted.nodes.map((n) => (n.id === nodeId ? updater(n) : n)),
          };
        },
      });
    },
    [dispatch],
  );

  const updateCanvas = useCallback(
    (updater: (prev: CanvasData) => CanvasData, opts?: { skipHistory?: boolean }) => {
      dispatch({ type: "UPDATE_CANVAS", updater, pushHistory: !opts?.skipHistory });
    },
    [dispatch],
  );

  const undo = useCallback(() => {
    skipLiveLayoutRef.current = true;
    dispatch({ type: "UNDO" });
  }, [dispatch]);

  const redo = useCallback(() => {
    skipLiveLayoutRef.current = true;
    dispatch({ type: "REDO" });
  }, [dispatch]);

  const bakeEmptyLabels = useCallback(() => {
    dispatch({
      type: "UPDATE_CANVAS",
      updater: (p) => {
        const labelsMap = computeAutoLabels(p.nodes, p.edges);
        return {
          ...p,
          nodes: p.nodes.map((n) => {
            if (n.isPlaceholder || (n.label && n.label.trim() !== "")) return n;
            const computed = labelsMap.get(n.id) ?? "";
            return { ...n, label: computed };
          }),
        };
      },
    });
  }, [dispatch]);

  const openConfirm = useCallback(
    (title: string, message: string, onConfirm: () => void, variant?: "default" | "destructive") => {
      dispatch({
        type: "SET_STATE",
        patch: {
          confirmOpen: true,
          confirmProps: { title, message, variant: variant ?? "default", onConfirm },
        },
      });
    },
    [dispatch],
  );

  const bakeAllLabels = useCallback(() => {
    dispatch({
      type: "UPDATE_CANVAS",
      updater: (p) => {
        const labelsMap = computeAutoLabels(p.nodes, p.edges);
        return {
          ...p,
          nodes: p.nodes.map((n) => (n.isPlaceholder ? n : { ...n, label: labelsMap.get(n.id) ?? "" })),
        };
      },
    });
  }, [dispatch]);

  const handleCloseTab = useCallback(
    async (tid: number) => {
      const nextLocation = resolveNextLocationAfterCloseTab(tabs, tid, id);
      closeTab(tid);
      if (nextLocation) {
        setLocation(nextLocation);
      }
    },
    [closeTab, tabs, id, setLocation],
  );

  const handleCloseOtherTabs = useCallback(
    (keepId: number) => {
      closeOtherTabs(keepId);
      if (keepId !== id) {
        setLocation(`/pedigrees/${keepId}`);
      }
    },
    [closeOtherTabs, id, setLocation],
  );

  const renameTab = useCallback(
    (tabId: number, newTitle: string) => {
      renameTabLocal(tabId, newTitle);
      updatePedigree.mutate(
        { id: tabId, input: { title: newTitle } },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.pedigree(tabId) });
            queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
          },
          onError: (err) => {
            console.error("Failed to rename pedigree on server:", err);
            toast({
              title: "Failed to save title",
              description: "The title update could not be persisted.",
              variant: "destructive",
            });
          },
        },
      );
    },
    [renameTabLocal, updatePedigree, queryClient],
  );

  const justCtrlSelectedNodeIdRef = useRef<string | null>(null);
  const {
    getSVGCoords,
    handleDragStart,
    handleMouseMove,
    handleMouseUp,
    handleSVGMouseDown,
    handleWheel,
    fitToScreen,
    lastDragEndTimeRef,
  } = usePedigreeCanvas({
    stateRef,
    dispatch,
    svgRef,
    lassoRef,
    isLassoingRef,
    lassoRectRef,
    spaceHeldRef,
    preDragCanvasRef,
    rafRef,
    panRafRef,
    pendingAnnDragRef,
    justCtrlSelectedNodeIdRef,
  });

  // Hook 1: Mutations (node CRUD, copy/paste, selection update)
  const {
    addNode,
    addContextNode,
    toggleNodeProp,
    copySelectedNodes,
    pasteNodes,
    setNodeType,
    setNodeColor,
    handleNodeContextMenu,
    handleNodeDoubleClick,
    deleteSelected,
    updateSelectedNode,
    bulkUpdate,
  } = usePedigreeMutations(stateRef, configRef, canvasRef, mouseCoordsRef, lastDragEndTimeRef, dispatch);

  // Hook 2: Graph Operations (edges, couples, parents, siblings, twins)
  const {
    createConsanguinityEdge,
    createCoupleEdge,
    createParentsForGroup,
    createCoupleAndChild,
    addSiblings,
    markAsTwins,
    unmarkTwins,
    removeEdges,
    updateEdgeType,
    toggleCoupleInverted,
  } = usePedigreeGraphOperations(configRef, dispatch);

  // Hook 3: Annotations (text & freeform notes)
  const { addAnnotation, addFreeAnnotation, updateAnnotation, deleteAnnotation } = usePedigreeAnnotations(dispatch);

  // Hook 4: Alignment & Distribution
  const { alignSelected, distributeSelected } = usePedigreeAlignment(stateRef, dispatch);

  const handleNodeClick = useCallback(
    (nid: string, e: React.MouseEvent) => {
      if (Date.now() - lastDragEndTimeRef.current < 300) {
        justCtrlSelectedNodeIdRef.current = null;
        return;
      }
      const s = stateRef.current;
      if (s.twinSelectMode) {
        const newCandidates = new Set(s.twinCandidateIds);
        if (newCandidates.has(nid)) newCandidates.delete(nid);
        else newCandidates.add(nid);
        dispatch({ type: "SET_STATE", patch: { twinCandidateIds: newCandidates } });
        return;
      }
      if (s.linkMode && s.linkSource) {
        if (s.linkSource !== nid) {
          if (s.linkMode === "consanguinity") {
            dispatch({
              type: "UPDATE_CANVAS",
              updater: (p) => ({
                ...p,
                edges: [
                  ...p.edges.filter(
                    (ed) =>
                      !(
                        ed.type === "couple" &&
                        ((ed.sourceId === s.linkSource && ed.targetId === nid) ||
                          (ed.sourceId === nid && ed.targetId === s.linkSource))
                      ),
                  ),
                  { id: `e${Date.now()}`, type: "consanguinity", sourceId: s.linkSource!, targetId: nid },
                ],
              }),
            });
          } else if (s.linkMode === "parent-child") {
            dispatch({
              type: "UPDATE_CANVAS",
              updater: (p) => {
                const localConfig = p.settings?.config;
                const annFs = localConfig?.annFontSize ?? configRef.current.annFontSize ?? 12;
                const genoFs = localConfig?.genotypeFontSize ?? configRef.current.genotypeFontSize ?? 12;
                const fontScale = 1.0 + Math.max(0, Math.max(annFs, genoFs) - 12) * 0.05;
                const cfgNodeGap = (localConfig?.nodeGap ?? configRef.current.nodeGap ?? NODE_GAP) * fontScale;
                const cfgGenGrid = localConfig?.genGrid ?? configRef.current.genGrid ?? GEN_GRID;
                const cfgTwinGapMono =
                  (localConfig?.twinGapMono ?? configRef.current.twinGapMono ?? NODE_SIZE * 0.55) * fontScale;
                const cfgTwinGapDizygotic =
                  (localConfig?.twinGapDizygotic ?? configRef.current.twinGapDizygotic ?? NODE_SIZE * 0.8) * fontScale;

                const pn = p.nodes.find((n) => n.id === s.linkSource);
                if (!pn) return p;
                if (
                  p.edges.some(
                    (ed) =>
                      (ed.type === "couple" || ed.type === "consanguinity") &&
                      (ed.sourceId === s.linkSource || ed.targetId === s.linkSource),
                  )
                ) {
                  const ce = p.edges.find(
                    (ed) =>
                      (ed.type === "couple" || ed.type === "consanguinity") &&
                      (ed.sourceId === s.linkSource || ed.targetId === s.linkSource),
                  )!;
                  const pid = ce.sourceId === s.linkSource ? ce.targetId : ce.sourceId;
                  const now = Date.now();
                  return {
                    ...p,
                    edges: [
                      ...p.edges,
                      { id: `e${now}`, type: "parent-child" as const, sourceId: s.linkSource!, targetId: nid },
                      { id: `e${now + 1}`, type: "parent-child" as const, sourceId: pid, targetId: nid },
                    ],
                  };
                }
                const mt: PedigreeNode["type"] =
                  pn.type === "male" ? "female" : pn.type === "female" ? "male" : "unknown";
                const ts = Date.now(),
                  mid = `n${ts}-${Math.random().toString(36).slice(2, 6)}_auto`;
                let dir: 1 | -1 = pn.type === "female" ? -1 : 1;
                const existingLinkCouple = p.edges.find(
                  (e) =>
                    (e.type === "couple" || e.type === "consanguinity") &&
                    (e.sourceId === s.linkSource! || e.targetId === s.linkSource!),
                );
                if (existingLinkCouple) {
                  const partnerId =
                    existingLinkCouple.sourceId === s.linkSource!
                      ? existingLinkCouple.targetId
                      : existingLinkCouple.sourceId;
                  const partnerNode = p.nodes.find((n) => n.id === partnerId);
                  if (partnerNode) {
                    const partnerOnRight = partnerNode.x > pn.x;
                    const standardIsRight = dir > 0;
                    if (partnerOnRight === standardIsRight) dir = dir > 0 ? -1 : 1;
                  }
                }
                const gap = existingLinkCouple ? Math.round(cfgNodeGap * 1.5) : cfgNodeGap;
                const insertX = dir > 0 ? pn.x + gap : pn.x;
                const shiftedNodes = makeSpaceAtX(p.nodes, insertX, gap);

                const partnerX = insertX;
                const newPartner = {
                  id: mid,
                  type: mt,
                  affected: false,
                  carrier: false,
                  deceased: false,
                  proband: false,
                  label: "",
                  age: "",
                  x: partnerX,
                  y: pn.y,
                };

                const nodesWithPartner = [...shiftedNodes, newPartner];
                const edgesWithPartner = [
                  ...p.edges,
                  { id: `e${ts}`, type: "couple" as const, sourceId: s.linkSource!, targetId: mid },
                ];

                const genIndexOf = buildGenerations(nodesWithPartner, edgesWithPartner);
                let resolved = resolveAllCollisions(
                  nodesWithPartner,
                  edgesWithPartner,
                  undefined,
                  cfgNodeGap,
                  cfgGenGrid,
                  genIndexOf,
                  undefined,
                  cfgTwinGapMono,
                  cfgTwinGapDizygotic,
                );

                const allEdges = [
                  ...edgesWithPartner,
                  { id: `e${ts + 1}`, type: "parent-child" as const, sourceId: s.linkSource!, targetId: nid },
                  { id: `e${ts + 2}`, type: "parent-child" as const, sourceId: mid, targetId: nid },
                ];

                return { ...p, nodes: resolved, edges: allEdges };
              },
            });
          } else if (s.linkMode === "couple") {
            dispatch({
              type: "UPDATE_CANVAS",
              updater: (p) => ({
                ...p,
                edges: [
                  ...p.edges.filter(
                    (ed) =>
                      !(
                        ed.type === "consanguinity" &&
                        ((ed.sourceId === s.linkSource && ed.targetId === nid) ||
                          (ed.sourceId === nid && ed.targetId === s.linkSource))
                      ),
                  ),
                  { id: `e${Date.now()}`, type: "couple", sourceId: s.linkSource!, targetId: nid },
                ],
              }),
            });
          }
          dispatch({ type: "SET_STATE", patch: { linkMode: null, linkSource: null } });
          return;
        }
      }
      const nextSelected = resolveNodeClickSelection(s.selectedIds, nid, e, justCtrlSelectedNodeIdRef.current);
      justCtrlSelectedNodeIdRef.current = null;
      if (nextSelected === null) {
        dispatch({ type: "SET_STATE", patch: { selectedAnnotationId: null } });
        return;
      }
      dispatch({ type: "SET_STATE", patch: { selectedIds: nextSelected, selectedAnnotationId: null } });
    },
    [configRef, dispatch, lastDragEndTimeRef],
  );

  const toggleTwinSelectMode = useCallback(() => {
    const s = stateRef.current;
    if (s.twinSelectMode) {
      dispatch({ type: "SET_STATE", patch: { twinSelectMode: false, twinCandidateIds: new Set<string>() } });
    } else {
      dispatch({ type: "SET_STATE", patch: { twinSelectMode: true, twinCandidateIds: new Set<string>() } });
    }
  }, [dispatch]);

  const clearTwinCandidates = useCallback(() => {
    dispatch({ type: "SET_STATE", patch: { twinCandidateIds: new Set<string>() } });
  }, [dispatch]);

  const handleDeletePedigree = useCallback(
    (tabId: number, tabTitle: string) => {
      openConfirm(
        "Delete Pedigree",
        `Delete "${tabTitle}"? This cannot be undone.`,
        () => {
          deletePedigree.mutate(tabId, {
            onSuccess: () => {
              handleCloseTab(tabId);
            },
          });
        },
        "destructive",
      );
    },
    [openConfirm, deletePedigree, handleCloseTab],
  );

  const navigateArrow = useCallback(
    (dir: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight") => {
      const nodes = stateRef.current.canvas.nodes;
      if (!nodes.length) return;
      const single =
        stateRef.current.selectedIds.size === 1
          ? (nodes.find((n) => stateRef.current.selectedIds.has(n.id)) ?? null)
          : null;
      if (!single) {
        const first = [...nodes].sort((a, b) => a.y - b.y || a.x - b.x)[0];
        if (first) dispatch({ type: "SET_STATE", patch: { selectedIds: new Set([first.id]) } });
        return;
      }
      const { x, y } = single;
      const others = nodes.filter((n) => n.id !== single.id);
      const candidates =
        dir === "ArrowRight"
          ? others.filter((n) => n.x > x + 5)
          : dir === "ArrowLeft"
            ? others.filter((n) => n.x < x - 5)
            : dir === "ArrowDown"
              ? others.filter((n) => n.y > y + 5)
              : others.filter((n) => n.y < y - 5);
      if (!candidates.length) return;
      dispatch({
        type: "SET_STATE",
        patch: {
          selectedIds: new Set([
            candidates.reduce((b, n) => ((n.x - x) ** 2 + (n.y - y) ** 2 < (b.x - x) ** 2 + (b.y - y) ** 2 ? n : b)).id,
          ]),
        },
      });
    },
    [dispatch],
  );

  const handleMouseMoveWithCoords = useCallback(
    (e: React.MouseEvent) => {
      const coords = getSVGCoords(e);
      if (coords) {
        mouseCoordsRef.current = coords;
      }
      handleMouseMove(e);
    },
    [getSVGCoords, handleMouseMove],
  );

  const setShowSearch: Dispatch<SetStateAction<boolean>> = useCallback(
    (v) => {
      const nv = typeof v === "function" ? v(stateRef.current.showSearch) : v;
      dispatch({ type: "SET_STATE", patch: { showSearch: nv } });
    },
    [dispatch],
  );
  const setSearchQuery: Dispatch<SetStateAction<string>> = useCallback(
    (q) => {
      const nq = typeof q === "function" ? q(stateRef.current.searchQuery) : q;
      dispatch({ type: "SET_STATE", patch: { searchQuery: nq } });
    },
    [dispatch],
  );
  const setSelectedIds: Dispatch<SetStateAction<Set<string>>> = useCallback(
    (ids) => {
      const n = typeof ids === "function" ? ids(stateRef.current.selectedIds) : ids;
      dispatch({ type: "SET_STATE", patch: { selectedIds: n } });
    },
    [dispatch],
  );
  const setLinkMode: Dispatch<SetStateAction<"couple" | "parent-child" | "consanguinity" | null>> = useCallback(
    (mode) => {
      const nm = typeof mode === "function" ? mode(stateRef.current.linkMode) : mode;
      dispatch({ type: "SET_STATE", patch: { linkMode: nm } });
    },
    [dispatch],
  );
  const setLinkSource: Dispatch<SetStateAction<string | null>> = useCallback(
    (src) => {
      const ns = typeof src === "function" ? src(stateRef.current.linkSource) : src;
      dispatch({ type: "SET_STATE", patch: { linkSource: ns } });
    },
    [dispatch],
  );
  const setSelectedAnnotationId: Dispatch<SetStateAction<string | null>> = useCallback(
    (id) => {
      const n = typeof id === "function" ? id(stateRef.current.selectedAnnotationId) : id;
      dispatch({
        type: "SET_STATE",
        patch: { selectedAnnotationId: n, editAnnotationId: n === null ? null : stateRef.current.editAnnotationId },
      });
    },
    [dispatch],
  );
  const setViewBox: Dispatch<SetStateAction<{ x: number; y: number; zoom: number }>> = useCallback(
    (vb) => {
      const nv = typeof vb === "function" ? vb(stateRef.current.viewBox) : vb;
      dispatch({ type: "SET_STATE", patch: { viewBox: nv } });
    },
    [dispatch],
  );
  const setSpaceHeld: Dispatch<SetStateAction<boolean>> = useCallback(
    (v) => {
      const nv = typeof v === "function" ? v(stateRef.current.spaceHeld) : v;
      dispatch({ type: "SET_STATE", patch: { spaceHeld: nv } });
    },
    [dispatch],
  );

  usePedigreeKeyboard({
    deleteSelected,
    deleteAnnotation,
    selectedAnnotationId: state.selectedAnnotationId,
    selectedNode:
      state.selectedIds.size === 1 ? (state.canvas.nodes.find((n) => state.selectedIds.has(n.id)) ?? null) : null,
    updateSelectedNode,
    addNode,
    addContextNode,
    undo,
    redo,
    navigateArrow,
    showSearch: state.showSearch,
    fitToScreen,
    runAutoLayout: (rp: boolean, isManual?: boolean) => runAutoLayout(rp, isManual),
    setShowSearch,
    setSearchQuery,
    setSelectedIds,
    setLinkMode,
    setLinkSource,
    setSelectedAnnotationId,
    setViewBox,
    spaceHeldRef,
    setSpaceHeld,
    searchInputRef,
    twinSelectMode: state.twinSelectMode,
    setTwinSelectMode: (v) => {
      const nv = typeof v === "function" ? v(stateRef.current.twinSelectMode) : v;
      dispatch({
        type: "SET_STATE",
        patch: { twinSelectMode: nv, twinCandidateIds: nv ? stateRef.current.twinCandidateIds : new Set<string>() },
      });
    },
    clearTwinCandidates,
    selectedIds: state.selectedIds,
    canvasNodes: state.canvas.nodes,
    createCoupleAndChild,
    createCoupleEdge,
    createConsanguinityEdge,
    W,
    H,
    isPreviewMode: state.isPreviewMode,
    familyPanelOpen: state.familyPanelOpen,
    copySelectedNodes,
    pasteNodes,
  });

  const handleSaveVersion = () =>
    dispatch({
      type: "SET_STATE",
      patch: {
        sessionLabel: `Session \u00b7 ${state.canvas.nodes.length} node${state.canvas.nodes.length !== 1 ? "s" : ""} \u00b7 ${new Date().toLocaleDateString()}`,
        showSaveModal: true,
      },
    });
  const commitSaveVersion = async () => {
    await persistCanvasToPedigree(state.canvas);
    const t = generateThumbnail(state.canvas);
    const canvasData = JSON.stringify(state.canvas);
    const canvasHash = cryptoComputeHash(canvasData);
    const activeProfile = profiles && profiles.length > 0 ? profiles[0] : null;
    const privateKey = activeProfile ? await getProfilePrivateKey(activeProfile.id) : null;
    const saverKey = privateKey ? await getPublicKeyFromPrivate(privateKey) : (activeProfile?.public_key ?? "");
    const saverSignature = privateKey ? await signData(canvasHash, privateKey) : null;
    saveVersionMutation.mutate(
      {
        pedigreeId: id,
        input: {
          canvas_data: canvasData,
          canvas_hash: canvasHash,
          label: state.sessionLabel || null,
          thumbnail: t,
          saver_key: saverKey,
          saver_signature: saverSignature,
        },
      },
      {
        onSuccess: () => {
          clearDraft();
          queryClient.invalidateQueries({ queryKey: queryKeys.versions(id) });
          dispatch({ type: "SET_STATE", patch: { showSaveModal: false, sessionLabel: "" } });
        },
      },
    );
  };
  const handleDeleteVersion = (versionId: number) => {
    openConfirm(
      "Delete Version",
      "Delete this saved session? This cannot be undone.",
      () => {
        deleteVersionMutation.mutate(
          { pedigreeId: id, versionId },
          {
            onSuccess: () => {
              queryClient.invalidateQueries({ queryKey: queryKeys.versions(id) });
            },
          },
        );
      },
      "destructive",
    );
  };
  const handleRestoreVersion = (vid: number) => {
    openConfirm("Restore Version", "Restore this version? Current canvas will be replaced.", () => {
      restoreVersionMutation.mutate(
        { pedigreeId: id, versionId: vid },
        {
          onSuccess: (d) => {
            const cd = (d as { canvas_data?: string | null }).canvas_data;
            if (cd) {
              skipLiveLayoutRef.current = true;
              justHydratedRef.current = true;
              dispatch({ type: "SET_CANVAS", canvas: parseCanvas(cd) });
            }
            initialSyncDoneRef.current = true;
            queryClient.setQueryData(queryKeys.pedigree(id), d);
            dispatch({
              type: "SET_STATE",
              patch: {
                showVersions: false,
                isPreviewMode: false,
                liveCanvasCache: null,
                showVisualDiff: false,
                previewVersionId: null,
              },
            });
          },
        },
      );
    });
  };

  const onRestoreDraft = useCallback(() => {
    skipLiveLayoutRef.current = true;
    handleRestoreDraft(
      (canvas: CanvasData) => dispatch({ type: "SET_CANVAS", canvas }),
      (history: CanvasData[]) => dispatch({ type: "SET_STATE", patch: { history } }),
      (future: CanvasData[]) => dispatch({ type: "SET_STATE", patch: { future } }),
    );
  }, [handleRestoreDraft, dispatch]);

  const vbW = W * state.viewBox.zoom;
  const vbH = H * state.viewBox.zoom;
  const MM_W = 168;
  const MM_H = 104;

  const value = useMemo<PedigreeEditorContextValue>(
    () => ({
      state,
      dispatch,
      ops: {
        updateCanvas,
        undo,
        redo,
        addNode,
        addContextNode,
        toggleNodeProp,
        setNodeType,
        setNodeColor,
        handleNodeContextMenu,
        handleNodeDoubleClick,
        handleNodeClick,
        deleteSelected,
        updateSelectedNode,
        bulkUpdate,
        alignSelected,
        distributeSelected,
        addAnnotation,
        addFreeAnnotation,
        updateAnnotation,
        deleteAnnotation,
        runAutoLayout,
        bakeEmptyLabels,
        bakeAllLabels,
        openConfirm,
        navigateArrow,
        handleCloseTab,
        handleCloseOtherTabs,
        openTab,
        reorderTabs,
        renameTab,
        fitToScreen,
        getSVGCoords,
        handleDragStart,
        handleMouseMove: handleMouseMoveWithCoords,
        handleMouseUp,
        handleSVGMouseDown,
        handleWheel,
        handleSaveVersion,
        commitSaveVersion,
        handleDeleteVersion,
        handleRestoreVersion,
        createConsanguinityEdge,
        createCoupleEdge,
        createCoupleAndChild,
        createParentsForGroup,
        addSiblings,
        markAsTwins,
        unmarkTwins,
        removeEdges,
        updateEdgeType,
        toggleCoupleInverted,
        toggleTwinSelectMode,
        clearTwinCandidates,
        handleDeletePedigree,
        backgroundSaveVersion,
        copySelectedNodes,
        pasteNodes,
        openFamilyPanel,
        toggleFamilyPanel,
        interviewAddSibling,
        interviewAddSiblingsBatch,
        interviewClearUnaskedSiblings,
        interviewAddChild,
        interviewAddPartner,
        interviewAddParents,
        interviewUpdateNode,
      },
      memo: {
        autoLabels,
        validation,
        searchMatches,
        generationRailEntries,
        legendEntries,
        visibleGenRows,
        vbW,
        vbH,
        MM_W,
        MM_H,
        singleSelected:
          state.selectedIds.size === 1 ? (state.canvas.nodes.find((n) => state.selectedIds.has(n.id)) ?? null) : null,
        anySelected: state.selectedIds.size > 0,
        tabItems,
      },
      refs: {
        svgRef,
        canvasRef,
        preDragCanvasRef,
        lassoRef,
        isLassoingRef,
        lassoRectRef,
        spaceHeldRef,
        rafRef,
        searchInputRef,
        draftKeyRef,
        draftEnabledRef,
        pendingAnnDragRef,
      },
      pedigree,
      versions,
      versionsLoading,
      profiles,
      saveVersionPending: saveVersionMutation.isPending,
      showDraftBanner,
      onRestoreDraft,
      handleDismissDraft,
    }),
    [
      state,
      updateCanvas,
      undo,
      redo,
      addNode,
      addContextNode,
      toggleNodeProp,
      setNodeType,
      setNodeColor,
      handleNodeContextMenu,
      handleNodeDoubleClick,
      handleNodeClick,
      deleteSelected,
      updateSelectedNode,
      bulkUpdate,
      alignSelected,
      distributeSelected,
      addAnnotation,
      addFreeAnnotation,
      updateAnnotation,
      deleteAnnotation,
      runAutoLayout,
      bakeEmptyLabels,
      bakeAllLabels,
      openConfirm,
      navigateArrow,
      handleCloseTab,
      handleCloseOtherTabs,
      openTab,
      reorderTabs,
      renameTab,
      fitToScreen,
      getSVGCoords,
      handleDragStart,
      handleMouseMoveWithCoords,
      handleMouseUp,
      handleSVGMouseDown,
      handleWheel,
      commitSaveVersion,
      handleDeleteVersion,
      handleRestoreVersion,
      createConsanguinityEdge,
      createCoupleEdge,
      createCoupleAndChild,
      createParentsForGroup,
      addSiblings,
      markAsTwins,
      unmarkTwins,
      removeEdges,
      updateEdgeType,
      toggleCoupleInverted,
      toggleTwinSelectMode,
      clearTwinCandidates,
      handleDeletePedigree,
      backgroundSaveVersion,
      autoLabels,
      validation,
      searchMatches,
      generationRailEntries,
      legendEntries,
      visibleGenRows,
      vbW,
      vbH,
      MM_W,
      MM_H,
      tabItems,
      saveVersionMutation.isPending,
      deleteVersionMutation.isPending,
      copySelectedNodes,
      pasteNodes,
      openFamilyPanel,
      toggleFamilyPanel,
      interviewAddSibling,
      interviewAddSiblingsBatch,
      interviewClearUnaskedSiblings,
      interviewAddChild,
      interviewAddPartner,
      interviewAddParents,
      interviewUpdateNode,
    ],
  );

  return <PedigreeEditorContext.Provider value={value}>{children}</PedigreeEditorContext.Provider>;
}
