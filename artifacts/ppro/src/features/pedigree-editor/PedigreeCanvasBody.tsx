import { useQueryClient } from "@tanstack/react-query";
import { useCreatePedigree, queryKeys, getProfilePrivateKey } from "@workspace/api-client-react";
import { computeHash } from "@workspace/crypto";
import { useMemo, useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useParams } from "wouter";
import { AnnotationLayer } from "./canvas-body/AnnotationLayer";
import { DevModeOverlay } from "./canvas-body/DevModeOverlay";
import { SibshipLayer } from "./canvas-body/SibshipLayer";
import { SidePanelDrawer } from "./canvas-body/SidePanelDrawer";
import { InterviewDivider } from "./interview-studio/InterviewDivider";
import { SpatialHalo, type SiblingPreview } from "./interview-studio/SpatialHalo";
import { ShareModal } from "@/components/ShareModal";
import { EdgeLine } from "@/features/pedigree-editor/canvas/EdgeLine";
import { NodeShape } from "@/features/pedigree-editor/canvas/NodeShape";
import { computeFamilyRenderOffsets } from "@/features/pedigree-editor/canvas/SibshipGroup";
import { buildCanvasRoutingIndex, computeLabelBelowHeight } from "@/features/pedigree-editor/canvas/canvasUtils";
import { NODE_SIZE, type PedigreeEdge, type PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";
import { useCanvasTouch } from "@/features/pedigree-editor/hooks/use-canvas-touch";
import { ConsanguinityLoomPopover } from "@/features/pedigree-editor/interview-studio/ConsanguinityLoomPopover";
import { InterviewBranchOverlay } from "@/features/pedigree-editor/interview-studio/InterviewBranchOverlay";
import { InterviewCanvasOverlay } from "@/features/pedigree-editor/interview-studio/InterviewCanvasOverlay";
import { InterviewFlightDeck } from "@/features/pedigree-editor/interview-studio/InterviewFlightDeck";
import { InterviewTopHud } from "@/features/pedigree-editor/interview-studio/InterviewTopHud";
import { reviewInterview } from "@/features/pedigree-editor/interview-studio/interview-review";
import { useInterviewStudioController } from "@/features/pedigree-editor/interview-studio/useInterviewStudioController";
import { AddSiblingDialog } from "@/features/pedigree-editor/overlay/AddSiblingDialog";
import { AnnotationQuickEditPopover } from "@/features/pedigree-editor/overlay/AnnotationQuickEditPopover";
import { CanvasHoverHintPill, useCanvasHoverHint } from "@/features/pedigree-editor/overlay/CanvasHoverHintPill";
import { CanvasOverlayManager } from "@/features/pedigree-editor/overlay/CanvasOverlayManager";
import { useBentLineFixes } from "@/features/pedigree-editor/hooks/use-bent-line-fixes";
import { BentLinePopover } from "@/features/pedigree-editor/overlay/BentLinePopover";
import { CanvasQuickSettingsPopover } from "@/features/pedigree-editor/overlay/CanvasQuickSettingsPopover";
import { ContextMenu } from "@/features/pedigree-editor/overlay/ContextMenu";
import { EmptyCanvasLaunchpad } from "@/features/pedigree-editor/overlay/EmptyCanvasLaunchpad";
import { FindBar } from "@/features/pedigree-editor/overlay/FindBar";
import { NodeColorPicker } from "@/features/pedigree-editor/overlay/NodeColorPicker";
import { UnaskedRelativesNote } from "@/features/pedigree-editor/overlay/UnaskedRelativesNote";
import type { QuickSettingsTarget } from "@/features/pedigree-editor/overlay/quick-settings/types";
import { TabBar } from "@/features/pedigree-editor/panels/TabBar";
import { computeWantsPropertiesPanelOpen } from "@/features/pedigree-editor/panels/family-interview/panel-helpers";
import { removeUnaskedRelatives } from "@/features/pedigree-editor/utils/placeholder-edits";
import { buildSweepQueue } from "@/features/pedigree-editor/utils/sweep-queue";
import { useToast } from "@/hooks/use-toast";
import { computeAutoLabels, computeGenerationRailEntries } from "@/lib/pedigree-labels";
import { getEffectivePlaceholderIds } from "@/lib/placeholderFilter";

const EMPTY_SET: Set<string> = new Set();
const EMPTY_GHOST_NODES: PedigreeNode[] = [];
const EMPTY_GHOST_EDGES: PedigreeEdge[] = [];
const EMPTY_SWEEP_QUEUE = { totalCount: 0, answeredCount: 0, openQuestions: [] };
const NOOP_MOUSE_HANDLER = () => {};

export function PedigreeCanvasBody() {
  const ctx = usePedigreeEditor();
  const [, navigate] = useLocation();
  const routeParams = useParams<{ id: string }>();
  const routePedigreeId = Number(routeParams.id) || 0;
  const { state, ops, memo, refs, dispatch, pedigree, versions, profiles } = ctx;
  const { config, updateConfig } = useCanvasConfig();

  const { toast } = useToast();
  const createPedigree = useCreatePedigree();
  const queryClient = useQueryClient();

  const handleCreateNewPedigree = useCallback(async () => {
    const canvasData = JSON.stringify({ nodes: [], edges: [], annotations: [] });
    const canvasHash = computeHash(canvasData);
    const activeProfile = profiles && profiles.length > 0 ? profiles[0] : null;
    const privateKey = activeProfile ? await getProfilePrivateKey(activeProfile.id) : null;
    const cryptoModule = await import("@workspace/crypto");
    const creatorKey =
      activeProfile?.public_key ?? (privateKey ? await cryptoModule.getPublicKeyFromPrivate(privateKey) : "");
    const creatorSignature = privateKey ? await cryptoModule.signData(canvasHash, privateKey) : null;
    try {
      const pedigreeObj = await createPedigree.mutateAsync({
        title: "New Pedigree",
        canvas_data: canvasData,
        canvas_hash: canvasHash,
        creator_key: creatorKey,
        creator_signature: creatorSignature,
      });
      if (!pedigreeObj?.id) return;
      queryClient.setQueryData(queryKeys.pedigree(pedigreeObj.id), pedigreeObj);
      queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
      ops.openTab(pedigreeObj.id, pedigreeObj.title);
      navigate(`/pedigrees/${pedigreeObj.id}`);
    } catch (err) {
      console.error("Failed to create pedigree:", err);
      toast({
        title: "Failed to Create Pedigree",
        description: "Unable to create a new pedigree. Please check local database storage and try again.",
        variant: "destructive",
      });
    }
  }, [createPedigree, queryClient, ops, navigate, toast]);

  const [interviewWidth, setInterviewWidth] = useState(440);
  const [sidePanelWidth, setSidePanelWidth] = useState(320);
  const [trace, setTrace] = useState<PedigreeNode[]>([]);
  const [scrub, setScrub] = useState<SiblingPreview>(null);
  const [isNarrowViewport, setIsNarrowViewport] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 1024,
  );
  const isResizingRef = useRef(false);

  useEffect(() => {
    const onResize = () => setIsNarrowViewport(window.innerWidth < 1024);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handleResizeMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isResizingRef.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isResizingRef.current) {
        const newWidth = window.innerWidth - e.clientX;
        if (newWidth >= 240 && newWidth <= 600) {
          setSidePanelWidth(newWidth);
        }
      }
    };

    const handleMouseUp = () => {
      if (isResizingRef.current) {
        isResizingRef.current = false;

        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const prevSelectedCountRef = useRef(0);
  useEffect(() => {
    const currentCount = state.selectedIds?.size ?? 0;
    // In the interview Studio a two-person selection opens its own pair panel, and
    // there is no side panel to point to, so this hint would be wrong there.
    const inStudioPair = state.familyPanelOpen && !state.isPreviewMode && currentCount === 2;
    if (currentCount >= 2 && prevSelectedCountRef.current < 2 && !inStudioPair) {
      toast({
        title: "Multi-Node Selection Active",
        description: "Use the side panel to edit bulk properties, align, or define relationships.",
        duration: 4000,
      });
    }
    prevSelectedCountRef.current = currentCount;
  }, [state.selectedIds?.size, state.familyPanelOpen, state.isPreviewMode, toast]);

  const {
    canvas,
    selectedIds,
    linkSource,
    showAutoLabels,
    viewBox,
    panning,
    spaceHeld,
    lassoVisible,
    editModalNodeId,
    editAnnotationId,
    showSearch,
    searchQuery,
    searchMatchIndex,
    showMinimap,
    showGrid,
    showLegend,
    contextMenu,
    colorPickerNode,
    selectedAnnotationId,
    riskMode,
    showRiskPanel,
    showVersions,
    showValidation,
    expandedIssueId,
    showSettings,
    showShareModal,
    showAddSiblingDialog,
    siblingSourceId,
    alignGuides,
    twinSelectMode,
    twinCandidateIds,
    railX,
    showGenerationRail,
    generationRailMode,
  } = state;

  const {
    updateCanvas,
    addAnnotation,
    addFreeAnnotation,
    updateAnnotation,
    deleteAnnotation,
    setNodeType,
    setNodeColor,
    toggleNodeProp,
    addContextNode,
    deleteSelected,
    updateSelectedNode,
    bulkUpdate,
    alignSelected,
    distributeSelected,
    handleNodeClick,
    handleNodeDoubleClick,
    handleNodeContextMenu,
    handleDragStart,
    handleMouseMove,
    handleMouseUp,
    handleSVGMouseDown,
    handleWheel,
    updateEdgeType,
    toggleCoupleInverted,
    getSVGCoords,
    handleRestoreVersion,
    addSiblings,
    markAsTwins,
    unmarkTwins,
  } = ops;

  const { autoLabels, validation, searchMatches, legendEntries, visibleGenRows, vbW, vbH, MM_W, MM_H } = memo;

  const [quickSettingsTarget, setQuickSettingsTarget] = useState<QuickSettingsTarget | null>(null);
  const bentLine = useBentLineFixes(canvas, updateCanvas, state.isPreviewMode);
  const closeBentLine = bentLine.close;
  const [propertiesPanelReady, setPropertiesPanelReady] = useState(false);
  const lastSelectionWasPointerRef = useRef(false);
  /** Until this time, node click/contextmenu events are the tail of a Studio long press. */
  const suppressNodePointerUntilRef = useRef(0);

  const wantsPropertiesPanelOpen = computeWantsPropertiesPanelOpen({
    selectedIds,
    selectedAnnotationId,
    showRiskPanel,
    showValidation,
    showVersions,
    showSettings,
    editModalNodeId,
    familyPanelOpen: state.familyPanelOpen,
    forcePropertiesPanel: state.forcePropertiesPanel,
    hasQuickSettingsTarget: quickSettingsTarget !== null,
  });

  useEffect(() => {
    if (!wantsPropertiesPanelOpen) {
      setPropertiesPanelReady(false);
      lastSelectionWasPointerRef.current = false;
      return;
    }
    if (propertiesPanelReady) return;
    if (!lastSelectionWasPointerRef.current) {
      setPropertiesPanelReady(true);
      return;
    }
    const timer = setTimeout(() => {
      setPropertiesPanelReady(true);
    }, 240);
    return () => clearTimeout(timer);
  }, [wantsPropertiesPanelOpen, propertiesPanelReady]);

  const isPropertiesPanelOpen = wantsPropertiesPanelOpen && propertiesPanelReady;
  const isSidePanelOpen = isPropertiesPanelOpen || showSettings || showRiskPanel || showValidation || showVersions;

  const { activeHint, showHint, hideHint, markQuickSettingsUsed } = useCanvasHoverHint(
    state.isPreviewMode ||
      quickSettingsTarget !== null ||
      bentLine.target !== null ||
      contextMenu !== null ||
      editAnnotationId !== null ||
      colorPickerNode !== null ||
      editModalNodeId !== null ||
      showShareModal ||
      showAddSiblingDialog ||
      isSidePanelOpen ||
      Boolean(panning),
  );

  const openQuickSettings = useCallback(
    (target: QuickSettingsTarget) => {
      if (state.isPreviewMode) return;
      hideHint();
      closeBentLine();
      markQuickSettingsUsed();
      dispatch({
        type: "SET_STATE",
        patch: {
          contextMenu: null,
          editAnnotationId: null,
          colorPickerNode: null,
          showSettings: false,
          ...(!propertiesPanelReady ? { selectedIds: new Set<string>(), selectedAnnotationId: null } : {}),
        },
      });
      setQuickSettingsTarget(target);
    },
    [state.isPreviewMode, hideHint, closeBentLine, markQuickSettingsUsed, dispatch, propertiesPanelReady],
  );

  const handleCloseQuickSettings = useCallback(() => {
    setQuickSettingsTarget(null);
  }, []);

  const handleEdgeDoubleClick = useCallback(
    (edgeId: string, e: React.MouseEvent) => {
      openQuickSettings({ kind: "edge", edgeId, clientX: e.clientX, clientY: e.clientY });
    },
    [openQuickSettings],
  );

  const handleSibshipDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      openQuickSettings({ kind: "sibship", clientX: e.clientX, clientY: e.clientY });
    },
    [openQuickSettings],
  );

  const handleSubElementDoubleClick = useCallback(
    (kind: "genotype" | "label" | "age", nodeId: string, e: React.MouseEvent) => {
      if (!handleNodeDoubleClick(nodeId, e)) return;
      openQuickSettings({
        kind,
        nodeId,
        anchorElementId:
          kind === "genotype"
            ? `node-genotype-${nodeId}`
            : kind === "label"
              ? `node-label-${nodeId}`
              : `node-age-${nodeId}`,
        clientX: e.clientX,
        clientY: e.clientY,
      });
    },
    [handleNodeDoubleClick, openQuickSettings],
  );

  const handleSetShowAutoLabels = useCallback(
    (show: boolean) => dispatch({ type: "SET_STATE", patch: { showAutoLabels: show } }),
    [dispatch],
  );
  const handleSetShowGenerationRail = useCallback(
    (show: boolean) => dispatch({ type: "SET_STATE", patch: { showGenerationRail: show } }),
    [dispatch],
  );
  const handleSetGenerationRailMode = useCallback(
    (mode: "global" | "per-family") => dispatch({ type: "SET_STATE", patch: { generationRailMode: mode } }),
    [dispatch],
  );
  const handleQuickAutoLayout = useCallback(() => ops.runAutoLayout(false, false, false, true), [ops]);
  const openTemplateLibrary = useCallback(
    () => dispatch({ type: "SET_STATE", patch: { showTemplates: true } }),
    [dispatch],
  );

  useEffect(() => {
    hideHint();
  }, [viewBox.x, viewBox.y, viewBox.zoom, hideHint]);

  const { svgRef, preDragCanvasRef, lassoRectRef, searchInputRef, pendingAnnDragRef } = refs;

  const fakeMouseEvent = useCallback(
    (clientX: number, clientY: number): React.MouseEvent =>
      ({
        clientX,
        clientY,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        shiftKey: false,
        button: 0,
        preventDefault: () => {},
        stopPropagation: () => {},
      }) as unknown as React.MouseEvent,
    [],
  );

  useEffect(() => {
    if (!showRiskPanel && !showValidation && !showVersions && !showSettings) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dispatch({
          type: "SET_STATE",
          patch: { showRiskPanel: false, showValidation: false, showVersions: false, showSettings: false },
        });
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [showRiskPanel, showValidation, showVersions, showSettings, dispatch]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[role="dialog"], input, textarea, [contenteditable="true"]')) return;
      const isControlModifier = e.metaKey || e.ctrlKey;
      if (isControlModifier && e.altKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        updateConfig({ devMode: !config.devMode });
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [config.devMode, updateConfig]);

  const handleCloseContextMenu = useCallback(
    () => dispatch({ type: "SET_STATE", patch: { contextMenu: null } }),
    [dispatch],
  );

  const handleReorderAnnotations = useCallback(
    (annId: string, direction: "up" | "down") => {
      updateCanvas((prev) => {
        const anns = [...prev.annotations];
        const idx = anns.findIndex((a) => a.id === annId);
        if (idx === -1) return prev;
        const currentAnn = anns[idx];
        if (!currentAnn) return prev;
        const nodeId = currentAnn.nodeId;

        const nodeAnnIndices = anns
          .map((a, i) => ({ a, i }))
          .filter((item) => item.a.nodeId === nodeId)
          .map((item) => item.i);

        const relativeIdx = nodeAnnIndices.indexOf(idx);
        if (relativeIdx === -1) return prev;

        if (direction === "up" && relativeIdx > 0) {
          const targetIdx = nodeAnnIndices[relativeIdx - 1];
          if (targetIdx === undefined) return prev;
          const temp = anns[idx];
          const targetAnn = anns[targetIdx];
          if (!temp || !targetAnn) return prev;
          anns[idx] = targetAnn;
          anns[targetIdx] = temp;
          return { ...prev, annotations: anns };
        } else if (direction === "down" && relativeIdx < nodeAnnIndices.length - 1) {
          const targetIdx = nodeAnnIndices[relativeIdx + 1];
          if (targetIdx === undefined) return prev;
          const temp = anns[idx];
          const targetAnn = anns[targetIdx];
          if (!temp || !targetAnn) return prev;
          anns[idx] = targetAnn;
          anns[targetIdx] = temp;
          return { ...prev, annotations: anns };
        }
        return prev;
      });
    },
    [updateCanvas],
  );

  const railDraggingRef = useRef(false);
  const railDragStartXRef = useRef(0);
  const railDragStartRailXRef = useRef(44);

  const RAIL_HIT_W = 30;
  const RAIL_MIN_X = -400;
  const RAIL_MAX_X = 400;

  const handleRailPointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      railDraggingRef.current = true;
      railDragStartXRef.current = e.clientX;
      railDragStartRailXRef.current = railX;
      (e.target as Element).setPointerCapture(e.pointerId);
    },
    [railX],
  );

  const handleRailPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!railDraggingRef.current) return;
      e.stopPropagation();
      const dx = (e.clientX - railDragStartXRef.current) * viewBox.zoom;
      const newRailX = Math.max(RAIL_MIN_X, Math.min(RAIL_MAX_X, railDragStartRailXRef.current + dx));
      dispatch({ type: "SET_STATE", patch: { railX: newRailX } });
    },
    [dispatch, viewBox.zoom],
  );

  const handleRailPointerUp = useCallback((e: React.PointerEvent) => {
    railDraggingRef.current = false;
    (e.target as Element).releasePointerCapture(e.pointerId);
  }, []);

  const { onPointerDown, onPointerMove, onPointerUp } = useCanvasTouch({
    getSVGCoords,
    setViewBox: (vb) =>
      dispatch({ type: "SET_STATE", patch: { viewBox: typeof vb === "function" ? vb(viewBox) : vb } }),
    viewBox,
    W: 1400,
    H: 900,
    canvasNodes: canvas.nodes,
    onNodeTap: useCallback(
      (nid: string) => {
        handleNodeClick(nid, fakeMouseEvent(0, 0));
      },
      [handleNodeClick, fakeMouseEvent],
    ),
    onNodeDoubleTap: useCallback(
      (nid: string) => {
        handleNodeDoubleClick(nid, fakeMouseEvent(0, 0));
      },
      [handleNodeDoubleClick, fakeMouseEvent],
    ),
    onNodeContextMenu: useCallback(
      (nid: string, clientX: number, clientY: number) => {
        // Studio has no context menu workflow and tablets have no Shift key: a long
        // press adds (or removes) the person from the selection, so two people can
        // be picked for the pair actions with touch alone.
        if (state.familyPanelOpen && !state.isPreviewMode) {
          const next = new Set(state.selectedIds);
          if (next.has(nid)) next.delete(nid);
          else next.add(nid);
          // Lifting the finger after a long press makes the browser send a click
          // (or, on Android, a contextmenu) to the node, which would re-select only
          // that person and drop the pair. Swallow it briefly.
          suppressNodePointerUntilRef.current = Date.now() + 900;
          dispatch({ type: "SET_STATE", patch: { selectedIds: next, selectedAnnotationId: null } });
          navigator.vibrate?.(12);
          return;
        }
        handleNodeContextMenu(nid, fakeMouseEvent(clientX, clientY));
      },
      [handleNodeContextMenu, fakeMouseEvent, state.familyPanelOpen, state.isPreviewMode, state.selectedIds, dispatch],
    ),
  });

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const handler = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
      if (!svgEl.contains(e.target as Node)) return;
      e.preventDefault();
      handleWheel(e as unknown as React.WheelEvent);
    };
    document.addEventListener("wheel", handler, { passive: false });
    return () => document.removeEventListener("wheel", handler);
  }, [handleWheel]);

  const handleAnnotationClick = useCallback(
    (annId: string, nodeId: string) => {
      dispatch({
        type: "SET_STATE",
        patch: {
          selectedAnnotationId: selectedAnnotationId === annId ? null : annId,
          selectedIds: nodeId ? new Set([nodeId]) : new Set(),
          showSettings: false,
        },
      });
    },
    [selectedAnnotationId],
  );

  const handleAnnotationDragStart = useCallback(
    (annId: string, e: React.MouseEvent) => {
      const coords = getSVGCoords(e);
      if (!coords) return;
      preDragCanvasRef.current = canvas;
      const ann = canvas.annotations.find((a) => a.id === annId);
      if (!ann) return;
      const isFree = !ann.nodeId;
      const node = isFree ? null : canvas.nodes.find((n) => n.id === ann.nodeId);
      const autoLabel = node && showAutoLabels ? autoLabels.get(ann.nodeId) : undefined;
      const labelBelowHeight = node ? computeLabelBelowHeight(node, autoLabel, config) : 0;
      const stackIndex = isFree
        ? 0
        : (() => {
            const grouped = new Map<string, string[]>();
            for (const a of canvas.annotations) {
              if (!a.nodeId) continue;
              const key = `${a.nodeId}|${a.position}`;
              if (!grouped.has(key)) grouped.set(key, []);
              grouped.get(key)!.push(a.id);
            }
            for (const ids of grouped.values()) {
              const idx = ids.indexOf(annId);
              if (idx >= 0) return idx;
            }
            return 0;
          })();
      const initOffset = isFree ? { x: ann.x ?? 0, y: ann.y ?? 0 } : { x: ann.offsetX ?? 0, y: ann.offsetY ?? 0 };
      pendingAnnDragRef.current = { annId, startSVG: coords, initOffset, labelBelowHeight, stackIndex };
    },
    [getSVGCoords, canvas, preDragCanvasRef, showAutoLabels, autoLabels],
  );

  const nodeIdsWithEdges = useMemo(() => {
    const ids = new Set<string>();
    for (const e of canvas.edges) {
      ids.add(e.sourceId);
      ids.add(e.targetId);
    }
    return ids;
  }, [canvas.edges]);

  const familyOffsets = useMemo(
    () =>
      computeFamilyRenderOffsets(
        canvas.nodes,
        canvas.edges,
        canvas.annotations,
        config.nodeSize,
        showAutoLabels,
        autoLabels,
        config,
      ),
    [
      canvas.nodes,
      canvas.edges,
      canvas.annotations,
      showAutoLabels,
      autoLabels,
      config.genotypeFontSize,
      config.genotypeOffset,
      config.showGenotypes,
      config.nodeSize,
      config.sibshipDropHeight,
    ],
  );

  const renderedAutoLabels = useMemo(
    () => computeAutoLabels(canvas.nodes, canvas.edges, familyOffsets),
    [canvas.nodes, canvas.edges, familyOffsets],
  );

  const generationRailEntries = useMemo(
    () => computeGenerationRailEntries(canvas.nodes, canvas.edges, familyOffsets),
    [canvas.nodes, canvas.edges, familyOffsets],
  );

  const effectivePlaceholderIds = useMemo(
    () => getEffectivePlaceholderIds(canvas.nodes, canvas.edges),
    [canvas.nodes, canvas.edges],
  );

  const routingIndex = useMemo(
    () =>
      buildCanvasRoutingIndex({
        nodes: canvas.nodes,
        edges: canvas.edges,
        annotations: canvas.annotations,
        nodeSize: config.nodeSize,
        showAutoLabels,
        autoLabels: renderedAutoLabels,
        parentOffsets: familyOffsets,
        childOffsets: familyOffsets,
        config,
      }),
    [canvas.nodes, canvas.edges, canvas.annotations, showAutoLabels, renderedAutoLabels, familyOffsets, config],
  );

  type NodeShapeHandlers = {
    onClick: (e: React.MouseEvent) => void;
    onDragStart: (e: React.MouseEvent) => void;
    onContextMenu: (e: React.MouseEvent) => void;
    onDoubleClick: (e: React.MouseEvent) => void;
  };
  const latestNodeOpsRef = useRef({
    handleNodeClick,
    handleDragStart,
    handleNodeContextMenu,
    handleNodeDoubleClick,
    openQuickSettings,
  });
  latestNodeOpsRef.current = {
    handleNodeClick,
    handleDragStart,
    handleNodeContextMenu,
    handleNodeDoubleClick,
    openQuickSettings,
  };
  const nodeHandlersMapRef = useRef<Map<string, NodeShapeHandlers>>(new Map());
  const getNodeHandlers = useCallback((nodeId: string): NodeShapeHandlers => {
    let handlers = nodeHandlersMapRef.current.get(nodeId);
    if (!handlers) {
      handlers = {
        onClick: (e) => {
          if (Date.now() < suppressNodePointerUntilRef.current) return;
          lastSelectionWasPointerRef.current = true;
          latestNodeOpsRef.current.handleNodeClick(nodeId, e);
        },
        onDragStart: (e) => {
          lastSelectionWasPointerRef.current = true;
          latestNodeOpsRef.current.handleDragStart(e, nodeId);
        },
        onContextMenu: (e) => {
          if (Date.now() < suppressNodePointerUntilRef.current) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          latestNodeOpsRef.current.handleNodeContextMenu(nodeId, e);
        },
        onDoubleClick: (e) => {
          if (!latestNodeOpsRef.current.handleNodeDoubleClick(nodeId, e)) return;
          latestNodeOpsRef.current.openQuickSettings({
            kind: "node",
            nodeId,
            anchorElementId: `node-shape-${nodeId}`,
            clientX: e.clientX,
            clientY: e.clientY,
          });
        },
      };
      nodeHandlersMapRef.current.set(nodeId, handlers);
    }
    return handlers;
  }, []);

  useEffect(() => {
    if (nodeHandlersMapRef.current.size === 0) return;
    const activeIds = new Set(canvas.nodes.map((n) => n.id));
    for (const key of nodeHandlersMapRef.current.keys()) {
      if (!activeIds.has(key)) nodeHandlersMapRef.current.delete(key);
    }
  }, [canvas.nodes]);

  const liveEffectivePlaceholderIds = useMemo(
    () =>
      state.isPreviewMode && state.showVisualDiff && state.liveCanvasCache
        ? getEffectivePlaceholderIds(state.liveCanvasCache.nodes, state.liveCanvasCache.edges)
        : EMPTY_SET,
    [state.isPreviewMode, state.showVisualDiff, state.liveCanvasCache],
  );

  const diffs = useMemo(() => {
    if (!state.isPreviewMode || !state.showVisualDiff || !state.liveCanvasCache) {
      return { added: new Set<string>(), deleted: new Set<string>(), modified: new Set<string>() };
    }
    const liveNodes = state.liveCanvasCache.nodes;
    const previewNodes = canvas.nodes;

    const liveNodeIds = new Set(liveNodes.map((n) => n.id));
    const previewNodeIds = new Set(previewNodes.map((n) => n.id));

    const added = new Set<string>();
    const deleted = new Set<string>();
    const modified = new Set<string>();

    for (const id of liveNodeIds) {
      if (!previewNodeIds.has(id)) {
        added.add(id);
      }
    }

    const liveNodeMap = new Map(liveNodes.map((n) => [n.id, n]));
    for (const pn of previewNodes) {
      if (!liveNodeIds.has(pn.id)) {
        deleted.add(pn.id);
      } else {
        const ln = liveNodeMap.get(pn.id);
        if (ln) {
          if (
            ln.type !== pn.type ||
            ln.affected !== pn.affected ||
            ln.carrier !== pn.carrier ||
            ln.deceased !== pn.deceased ||
            ln.proband !== pn.proband ||
            ln.label !== pn.label ||
            ln.age !== pn.age ||
            JSON.stringify(ln.features ?? []) !== JSON.stringify(pn.features ?? []) ||
            Boolean(ln.isPlaceholder) !== Boolean(pn.isPlaceholder) ||
            Boolean(ln.interview?.statusUnknown) !== Boolean(pn.interview?.statusUnknown)
          ) {
            modified.add(pn.id);
          }
        }
      }
    }

    return { added, deleted, modified };
  }, [state.isPreviewMode, state.showVisualDiff, state.liveCanvasCache, canvas.nodes]);

  const previewVersion = useMemo(() => {
    if (!state.previewVersionId || !versions) return null;
    return versions.find((v) => v.id === state.previewVersionId) || null;
  }, [state.previewVersionId, versions]);

  const minimapViewportRef = useRef({ viewBox, vbW, vbH });
  minimapViewportRef.current = { viewBox, vbW, vbH };
  const handleMinimapPan = useCallback(
    (cx: number, cy: number) => {
      const { viewBox: vb, vbW: curW, vbH: curH } = minimapViewportRef.current;
      dispatch({ type: "SET_STATE", patch: { viewBox: { ...vb, x: cx - curW / 2, y: cy - curH / 2 } } });
    },
    [dispatch],
  );
  const minimapViewBox = useMemo(() => ({ x: viewBox.x, y: viewBox.y }), [viewBox.x, viewBox.y]);

  const handleSVGDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if ((e.target as Element).getAttribute("data-canvas-svg") === "true") {
        const coords = getSVGCoords(e);
        if (!coords) return;
        addFreeAnnotation(coords.x, coords.y);
      }
    },
    [getSVGCoords, addFreeAnnotation],
  );

  const activePedigreeId = routePedigreeId || pedigree?.id || 0;
  useEffect(() => {
    setTrace([]);
    setScrub(null);
  }, [activePedigreeId]);

  const needsSweepCounts = (state.familyPanelOpen && !state.isPreviewMode) || isNarrowViewport;
  const sweepCounts = useMemo(
    () => (needsSweepCounts ? buildSweepQueue(canvas) : EMPTY_SWEEP_QUEUE),
    [needsSweepCounts, canvas],
  );

  const {
    isStudioOpen,
    singleSelectedId,
    singleSelectedNode,
    selectedPair,
    handleLinkPair,
    handleSelectPair,
    handleClearSelection,
    handleSetUnionStatus,
    handleAddPairChild,
    studioMode,
    activeSweepQuestion,
    sweepTargetNode,
    effectiveSkippedCount,
    loomPair,
    loomPreview,
    undoNotice,
    liveAnnouncement,
    spotlightNeighborIds,
    setLoomPreview,
    showStudioNotice,
    handleSelectFamilyNode,
    handleOpenAdvancedInterview,
    handleStudioModeChange,
    handleStudioNextQuestion,
    handleStudioAddSiblingsBatch,
    handleStudioClearUnaskedSibs,
    handleStudioOpenCoupleLoom,
    handleStudioUndo,
    skipQuestion,
    resetSkipped,
    clearLoom,
  } = useInterviewStudioController({
    pedigreeId: activePedigreeId,
    state,
    canvas,
    selectedIds,
    dispatch,
    ops,
    viewBox,
    vbW,
    vbH,
    svgRef,
    familyOffsets,
    sweepCounts,
  });

  const [showBranches, setShowBranches] = useState(true);
  const reviewing =
    isStudioOpen &&
    (studioMode === "summary" || (studioMode === "sweep" && !activeSweepQuestion && effectiveSkippedCount === 0));
  const review = useMemo(() => (reviewing ? reviewInterview(canvas) : null), [reviewing, canvas]);

  // On a narrow screen the clinician closes the drawer to see the canvas, so clear the
  // selection too. Otherwise the Properties panel opens for the selected person and
  // takes back the space the drawer just gave up.
  const closeFamilyPanel = () =>
    dispatch({
      type: "SET_STATE",
      patch: isNarrowViewport
        ? { familyPanelOpen: false, selectedIds: new Set<string>(), selectedAnnotationId: null }
        : { familyPanelOpen: false },
    });

  return (
    <div className="flex flex-col flex-1 overflow-hidden relative" data-print-area>
      {isNarrowViewport && canvas.nodes.length > 0 && !state.familyPanelOpen && !state.isPreviewMode && (
        <button
          type="button"
          data-testid="button-family-drawer-pill"
          onClick={ops.openFamilyPanel}
          className="absolute top-16 left-7 z-20 min-h-[44px] px-3 rounded-full border border-border bg-background/95 shadow-md text-xs font-semibold text-foreground hover:bg-accent transition-colors"
        >
          Family · {sweepCounts.answeredCount}/{sweepCounts.totalCount}
        </button>
      )}
      <div
        className="flex-1 overflow-hidden relative canvas-spared flex items-center justify-center pt-2 pb-4 transition-[padding] duration-300 ease-in-out"
        style={{
          touchAction: "none",
          overscrollBehavior: "none",
          paddingLeft: "16px",
          paddingRight: isSidePanelOpen ? `${sidePanelWidth + 6}px` : "16px",
        }}
      >
        {twinSelectMode && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-amber-500 text-white text-xs font-medium shadow-md pointer-events-none">
            Twin select: {twinCandidateIds.size} node{twinCandidateIds.size !== 1 ? "s" : ""}
          </div>
        )}
        {state.isPreviewMode && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-4 px-4 py-2 border border-border rounded-lg shadow-lg bg-background/90 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span className="text-xs font-semibold text-foreground">
                Viewing:{" "}
                {previewVersion
                  ? previewVersion.label || `Version ${previewVersion.version_number}`
                  : "Historical Version"}
              </span>
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full font-medium">
                Read-Only
              </span>
            </div>

            <div className="h-4 w-px bg-border" />

            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={state.showVisualDiff}
                onChange={(e) => dispatch({ type: "TOGGLE_VISUAL_DIFF", enabled: e.target.checked })}
                className="w-3.5 h-3.5 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <span className="text-xs text-muted-foreground font-medium">Highlight Changes</span>
            </label>

            <div className="h-4 w-px bg-border" />

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleRestoreVersion(state.previewVersionId || 0)}
                className="px-2.5 py-1 text-xs font-semibold rounded-full bg-action text-action-foreground surface-action hover:bg-action-hover transition-colors"
              >
                Restore
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: "EXIT_PREVIEW" })}
                className="px-2.5 py-1 text-xs font-semibold rounded-full border border-border hover:bg-accent transition-colors"
              >
                Exit Preview
              </button>
            </div>
          </div>
        )}
        <div
          className="flex flex-col flex-shrink-0 relative overflow-visible"
          style={{
            aspectRatio: "14 / 9",
            width: "100%",
            height: "100%",
            maxWidth: "100%",
            maxHeight: "100%",
            margin: "auto",
          }}
        >
          <TabBar
            tabs={memo.tabItems}
            currentId={routePedigreeId || pedigree?.id || 0}
            showTabPicker={state.showTabPicker}
            onToggleTabPicker={() => dispatch({ type: "SET_STATE", patch: { showTabPicker: !state.showTabPicker } })}
            onCloseTabPicker={() => dispatch({ type: "SET_STATE", patch: { showTabPicker: false } })}
            onCloseTab={ops.handleCloseTab}
            onCloseOtherTabs={ops.handleCloseOtherTabs}
            onRenameTab={ops.renameTab}
            onNavigate={navigate}
            onOpenTab={(tid, title) => {
              ops.openTab(tid, title);
              navigate(`/pedigrees/${tid}`);
            }}
            onReorderTab={ops.reorderTabs}
            onDeletePedigree={ops.handleDeletePedigree}
            onCreatePedigree={handleCreateNewPedigree}
            saveStatus={state.saveStatus}
          />
          <div
            style={{ gridTemplateColumns: "minmax(0, 1fr) " + interviewWidth + "px" }}
            className={
              isStudioOpen && !isSidePanelOpen
                ? "flex-1 relative flex flex-col min-h-0 min-[1180px]:grid min-[1180px]:grid-rows-[auto_minmax(0,1fr)_auto]"
                : "flex-1 relative flex flex-col min-h-0"
            }
          >
            <div
              className={`flex-1 min-h-0 min-w-0 relative border border-black/10 rounded-xl overflow-hidden flex flex-col bg-white theme-light-canvas ${isStudioOpen && studioMode === "listen" && singleSelectedNode ? "rounded-b-none border-b-0" : ""}`}
            >
              <svg
                ref={svgRef}
                data-canvas-svg="true"
                data-pedigree-canvas
                className="w-full h-full focus:outline-none"
                viewBox={`${viewBox.x} ${viewBox.y} ${vbW} ${vbH}`}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseDown={handleSVGMouseDown}
                onDoubleClick={handleSVGDoubleClick}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                style={{
                  touchAction: "none",
                  cursor: panning ? "grabbing" : spaceHeld ? "grab" : lassoVisible ? "crosshair" : "default",
                }}
              >
                <defs>
                  <pattern id="grid-pattern" width="40" height="40" patternUnits="userSpaceOnUse">
                    {config.gridStyle === "dots" ? (
                      <circle cx="0" cy="0" r="1.5" fill="currentColor" opacity={config.gridOpacity ?? 0.1} />
                    ) : config.gridStyle === "crosses" ? (
                      <path
                        d="M -4 0 L 4 0 M 0 -4 L 0 4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1}
                        vectorEffect="non-scaling-stroke"
                        opacity={config.gridOpacity ?? 0.1}
                      />
                    ) : (
                      <path
                        d="M 40 0 L 0 0 0 40"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1}
                        vectorEffect="non-scaling-stroke"
                        opacity={config.gridOpacity ?? 0.1}
                      />
                    )}
                  </pattern>
                  <pattern
                    id="shading-striped"
                    width="8"
                    height="8"
                    patternTransform="rotate(45 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="8" height="8" fill="hsl(var(--card))" />
                    <line x1="0" y1="0" x2="0" y2="8" stroke="currentColor" strokeWidth="2.2" />
                  </pattern>
                  <pattern
                    id="shading-cross-hatched"
                    width="8"
                    height="8"
                    patternTransform="rotate(45 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="8" height="8" fill="hsl(var(--card))" />
                    <line x1="0" y1="0" x2="0" y2="8" stroke="currentColor" strokeWidth="1.8" />
                    <line x1="0" y1="0" x2="8" y2="0" stroke="currentColor" strokeWidth="1.8" />
                  </pattern>
                  <pattern id="shading-dots" width="6" height="6" patternUnits="userSpaceOnUse">
                    <rect width="6" height="6" fill="hsl(var(--card))" />
                    <circle cx="3" cy="3" r="1.6" fill="currentColor" />
                  </pattern>
                </defs>
                <rect
                  x={viewBox.x}
                  y={viewBox.y}
                  width={vbW}
                  height={vbH}
                  fill="transparent"
                  data-canvas-background="true"
                />
                {showGrid && (
                  <rect
                    x={viewBox.x}
                    y={viewBox.y}
                    width={vbW}
                    height={vbH}
                    fill="url(#grid-pattern)"
                    pointerEvents="none"
                    data-grid-rect="true"
                  />
                )}

                {showGenerationRail &&
                  generationRailEntries.length > 0 &&
                  generationRailEntries.map((rail) => {
                    if (rail.entries.length === 0) return null;

                    const spacedEntries = rail.entries.reduce<{ roman: string; y: number }[]>((acc, entry) => {
                      if (acc.length === 0) return [{ roman: entry.roman, y: entry.y }];
                      const last = acc[acc.length - 1]!;
                      const minGap = 24;
                      acc.push({ roman: entry.roman, y: Math.max(entry.y, last.y + minGap) });
                      return acc;
                    }, []);

                    const x = rail.minX - 50 + (railX - 44);
                    const ys = rail.entries.map((e) => e.y);
                    const isGlobal = generationRailMode === "global";
                    const minY = isGlobal ? viewBox.y + 30 : Math.min(...ys) - 40;
                    const maxY = isGlobal ? viewBox.y + vbH - 30 : Math.max(...ys) + 40;

                    return (
                      <g key={rail.id} data-generation-rail="true">
                        <rect
                          x={x - RAIL_HIT_W / 2}
                          y={minY}
                          width={RAIL_HIT_W}
                          height={Math.max(40, maxY - minY)}
                          fill="transparent"
                          style={{ cursor: "ew-resize" }}
                          onPointerDown={(e) => {
                            hideHint();
                            handleRailPointerDown(e);
                          }}
                          onPointerMove={handleRailPointerMove}
                          onPointerUp={handleRailPointerUp}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            openQuickSettings({ kind: "rail", clientX: e.clientX, clientY: e.clientY });
                          }}
                          onMouseEnter={(e) => {
                            showHint({
                              text: "Double-click to adjust rail · Drag to reposition",
                              isQuickSettingsOnly: false,
                              fallbackText: "Drag to reposition generation rail",
                              clientX: e.clientX,
                              clientY: e.clientY,
                            });
                          }}
                          onMouseLeave={hideHint}
                        />
                        <line
                          x1={x}
                          y1={minY}
                          x2={x}
                          y2={maxY}
                          stroke={"hsl(var(--primary))"}
                          strokeWidth={0.75}
                          opacity={0.12}
                          style={{ pointerEvents: "none" }}
                        />
                        {spacedEntries.map(({ roman, y }) => (
                          <text
                            key={roman}
                            x={x - 34}
                            y={y}
                            fontSize={14}
                            fontWeight="700"
                            fontFamily="JetBrains Mono, monospace"
                            fill="hsl(var(--foreground) / 0.35)"
                            dominantBaseline="central"
                            style={{ userSelect: "none", letterSpacing: "0.05em", pointerEvents: "none" }}
                          >
                            {roman}
                          </text>
                        ))}
                      </g>
                    );
                  })}

                {alignGuides.length > 0 && (
                  <g style={{ pointerEvents: "none" }}>
                    {alignGuides.map((g, i) => {
                      const isSnap = g.strength === "snap";
                      const sw = isSnap ? 1.5 : 0.75;
                      const opacity = isSnap ? 0.85 : 0.5;
                      const dash = isSnap ? undefined : "4 4";
                      return g.axis === "x" ? (
                        <line
                          key={i}
                          x1={g.pos}
                          y1={viewBox.y}
                          x2={g.pos}
                          y2={viewBox.y + vbH}
                          stroke="hsl(var(--primary))"
                          strokeWidth={sw}
                          strokeDasharray={dash}
                          opacity={opacity}
                        />
                      ) : (
                        <line
                          key={i}
                          x1={viewBox.x}
                          y1={g.pos}
                          x2={viewBox.x + vbW}
                          y2={g.pos}
                          stroke="hsl(var(--primary))"
                          strokeWidth={sw}
                          strokeDasharray={dash}
                          opacity={opacity}
                        />
                      );
                    })}
                    {alignGuides
                      .filter((g) => g.strength === "snap")
                      .map((g, i) =>
                        g.axis === "x" ? (
                          <polygon
                            key={`d${i}`}
                            points={`${g.pos},${viewBox.y + 10} ${g.pos + 4},${viewBox.y + 16} ${g.pos},${viewBox.y + 22} ${g.pos - 4},${viewBox.y + 16}`}
                            fill="hsl(var(--primary))"
                            opacity={0.6}
                          />
                        ) : (
                          <polygon
                            key={`d${i}`}
                            points={`${viewBox.x + 10},${g.pos} ${viewBox.x + 16},${g.pos - 4} ${viewBox.x + 22},${g.pos} ${viewBox.x + 16},${g.pos + 4}`}
                            fill="hsl(var(--primary))"
                            opacity={0.6}
                          />
                        ),
                      )}
                  </g>
                )}

                <rect
                  ref={lassoRectRef}
                  data-lasso="true"
                  fill="hsl(var(--primary) / 0.08)"
                  stroke={"hsl(var(--primary))"}
                  strokeWidth={1.5}
                  strokeDasharray="8 4"
                  style={{ display: lassoVisible ? "" : "none", pointerEvents: "none" }}
                />

                {searchMatches.length > 0 && (
                  <g>
                    {canvas.nodes
                      .filter((n) => searchMatches.includes(n.id))
                      .map((n) => {
                        const isActive = searchMatches[Math.min(searchMatchIndex, searchMatches.length - 1)] === n.id;
                        return (
                          <circle
                            key={`search-${n.id}`}
                            cx={n.x}
                            cy={n.y + (familyOffsets.get(n.id) ?? 0)}
                            r={NODE_SIZE / 2 + 11}
                            fill="none"
                            stroke={"hsl(var(--primary))"}
                            strokeWidth={isActive ? 2.5 : 1.5}
                            strokeDasharray={isActive ? undefined : "5 4"}
                            opacity={isActive ? 1 : 0.45}
                          />
                        );
                      })}
                  </g>
                )}

                <g>
                  {canvas.edges
                    .filter((e) => e.type !== "parent-child")
                    .map((edge) => {
                      const isEdgeDimmed =
                        spotlightNeighborIds !== null &&
                        !(spotlightNeighborIds.has(edge.sourceId) && spotlightNeighborIds.has(edge.targetId));
                      return (
                        <g
                          key={edge.id}
                          opacity={isEdgeDimmed ? 0.28 : undefined}
                          data-spotlight-dimmed={isEdgeDimmed ? "true" : undefined}
                        >
                          <EdgeLine
                            edge={edge}
                            nodes={canvas.nodes}
                            invalid={showValidation && validation.invalidEdgeIds.has(edge.id)}
                            renderOffsets={familyOffsets}
                            annotations={canvas.annotations}
                            edges={canvas.edges}
                            showAutoLabels={showAutoLabels}
                            autoLabels={renderedAutoLabels}
                            onDoubleClick={state.isPreviewMode ? undefined : handleEdgeDoubleClick}
                            onShowHint={state.isPreviewMode ? undefined : showHint}
                            onHideHint={state.isPreviewMode ? undefined : hideHint}
                            effectivePlaceholderIds={effectivePlaceholderIds}
                            routingIndex={routingIndex}
                          />
                        </g>
                      );
                    })}
                </g>

                <SibshipLayer
                  edges={canvas.edges}
                  nodes={canvas.nodes}
                  invalidEdgeIds={showValidation ? validation.invalidEdgeIds : EMPTY_SET}
                  annotations={canvas.annotations}
                  showAutoLabels={showAutoLabels}
                  autoLabels={renderedAutoLabels}
                  familyOffsets={familyOffsets}
                  onSibshipDoubleClick={state.isPreviewMode ? undefined : handleSibshipDoubleClick}
                  onBentLineOpen={state.isPreviewMode ? undefined : bentLine.open}
                  onShowHint={state.isPreviewMode ? undefined : showHint}
                  onHideHint={state.isPreviewMode ? undefined : hideHint}
                  effectivePlaceholderIds={effectivePlaceholderIds}
                  routingIndex={routingIndex}
                  spotlightNeighborIds={spotlightNeighborIds}
                />

                <g>
                  {canvas.nodes.map((node) => {
                    const handlers = getNodeHandlers(node.id);
                    const isNodeDimmed = spotlightNeighborIds !== null && !spotlightNeighborIds.has(node.id);
                    return (
                      <g
                        key={node.id}
                        opacity={isNodeDimmed ? 0.68 : undefined}
                        data-spotlight-dimmed={isNodeDimmed ? "true" : undefined}
                      >
                        <NodeShape
                          node={node}
                          selected={selectedIds.has(node.id)}
                          isLinkSource={linkSource === node.id}
                          isTwinCandidate={twinCandidateIds.has(node.id)}
                          invalid={showValidation && validation.invalidNodeIds.has(node.id)}
                          autoLabel={showAutoLabels ? renderedAutoLabels.get(node.id) : undefined}
                          hasEdges={nodeIdsWithEdges.has(node.id)}
                          renderOffsetY={familyOffsets.get(node.id) ?? 0}
                          onClick={handlers.onClick}
                          onDragStart={handlers.onDragStart}
                          onContextMenu={handlers.onContextMenu}
                          onDoubleClick={handlers.onDoubleClick}
                          onSubElementDoubleClick={state.isPreviewMode ? undefined : handleSubElementDoubleClick}
                          onShowHint={state.isPreviewMode ? undefined : showHint}
                          onHideHint={state.isPreviewMode ? undefined : hideHint}
                          isPlaceholder={effectivePlaceholderIds.has(node.id)}
                          diffStatus={
                            state.isPreviewMode && state.showVisualDiff
                              ? diffs.deleted.has(node.id)
                                ? "deleted"
                                : diffs.modified.has(node.id)
                                  ? "modified"
                                  : null
                              : null
                          }
                        />
                      </g>
                    );
                  })}
                </g>

                {state.isPreviewMode && state.showVisualDiff && state.liveCanvasCache && (
                  <g opacity={0.35}>
                    {state.liveCanvasCache.nodes
                      .filter((n) => diffs.added.has(n.id))
                      .map((node) => (
                        <NodeShape
                          key={`ghost-${node.id}`}
                          node={node}
                          selected={false}
                          isLinkSource={false}
                          isTwinCandidate={false}
                          invalid={false}
                          autoLabel={showAutoLabels ? autoLabels.get(node.id) : undefined}
                          hasEdges={false}
                          renderOffsetY={0}
                          onClick={NOOP_MOUSE_HANDLER}
                          onDragStart={NOOP_MOUSE_HANDLER}
                          onContextMenu={NOOP_MOUSE_HANDLER}
                          onDoubleClick={NOOP_MOUSE_HANDLER}
                          isPlaceholder={liveEffectivePlaceholderIds.has(node.id)}
                          diffStatus="added"
                        />
                      ))}
                  </g>
                )}

                {isStudioOpen && studioMode === "relations" && trace.length > 0 && (
                  <g data-testid="relation-trace" data-export-exclude="true" pointerEvents="none">
                    {trace.map((person, index) => (
                      <g
                        key={person.id}
                        transform={`translate(${person.x} ${person.y + (familyOffsets.get(person.id) ?? 0)})`}
                      >
                        <circle r={NODE_SIZE / 2 + 9} fill="none" stroke="#087e79" strokeWidth={2.5} />
                        <circle cx={-25} cy={-25} r={12} fill="#087e79" stroke="white" strokeWidth={1.5} />
                        <text x={-25} y={-20.5} fill="white" textAnchor="middle" fontSize={14} fontWeight={700}>
                          {index + 1}
                        </text>
                      </g>
                    ))}
                  </g>
                )}
                {review && showBranches && (
                  <InterviewBranchOverlay
                    review={review}
                    offsets={familyOffsets}
                    labels={renderedAutoLabels}
                    zoom={viewBox.zoom}
                    onEdit={(id) => {
                      handleStudioModeChange("listen");
                      handleSelectFamilyNode(id);
                    }}
                  />
                )}
                {isStudioOpen && !review && (
                  <InterviewCanvasOverlay
                    canvas={canvas}
                    familyOffsets={familyOffsets}
                    selectedIds={selectedIds}
                    mode={studioMode === "relations" ? "listen" : studioMode}
                    zoom={viewBox.zoom}
                    activeQuestionNodeId={activeSweepQuestion?.nodeId ?? null}
                    ghostNodes={loomPreview?.ghostNodes ?? EMPTY_GHOST_NODES}
                    ghostEdges={loomPreview?.ghostEdges ?? EMPTY_GHOST_EDGES}
                    scrub={scrub}
                    onOpenCoupleLoom={handleStudioOpenCoupleLoom}
                  />
                )}

                <AnnotationLayer
                  annotations={canvas.annotations}
                  nodes={canvas.nodes}
                  selectedAnnotationId={selectedAnnotationId}
                  canvas={canvas}
                  onAnnotationClick={handleAnnotationClick}
                  onAnnotationDragStart={handleAnnotationDragStart}
                  onAnnotationDoubleClick={(annId) =>
                    dispatch({ type: "SET_STATE", patch: { editAnnotationId: annId } })
                  }
                  autoLabels={renderedAutoLabels}
                  showAutoLabels={showAutoLabels}
                  familyYOffsetMap={familyOffsets}
                />

                {config.devMode && (
                  <DevModeOverlay
                    visibleGenRows={visibleGenRows}
                    viewBox={viewBox}
                    vbW={vbW}
                    nodes={canvas.nodes}
                    nodeGap={config.nodeGap}
                  />
                )}
              </svg>
              {canvas.nodes.length === 0 && !state.familyPanelOpen && !state.isPreviewMode && (
                <EmptyCanvasLaunchpad
                  onStartInterview={ops.openFamilyPanel}
                  onOpenTemplates={openTemplateLibrary}
                  updateCanvas={updateCanvas}
                  runAutoLayout={ops.runAutoLayout}
                />
              )}
              {effectivePlaceholderIds.size > 0 && !state.familyPanelOpen && !state.isPreviewMode && (
                <UnaskedRelativesNote
                  count={effectivePlaceholderIds.size}
                  onResume={ops.openFamilyPanel}
                  onRemove={() => {
                    updateCanvas(removeUnaskedRelatives);
                    dispatch({
                      type: "SET_STATE",
                      patch: { selectedIds: new Set<string>(), selectedAnnotationId: null },
                    });
                  }}
                />
              )}
            </div>
            {isStudioOpen && (
              <>
                <InterviewTopHud
                  onUndo={ops.undo}
                  onRedo={ops.redo}
                  canUndo={state.history.length > 0}
                  canRedo={state.future.length > 0}
                  canvas={canvas}
                  autoLabels={renderedAutoLabels}
                  selectedId={singleSelectedId}
                  spotlightOn={state.interviewSpotlight}
                  liveAnnouncement={liveAnnouncement}
                  onSelectNode={handleSelectFamilyNode}
                  onToggleSpotlight={() =>
                    dispatch({ type: "SET_STATE", patch: { interviewSpotlight: !state.interviewSpotlight } })
                  }
                  onClose={closeFamilyPanel}
                />
                {loomPair && (
                  <ConsanguinityLoomPopover
                    open
                    canvas={canvas}
                    node={loomPair.node}
                    partner={loomPair.partner}
                    onClose={clearLoom}
                    onUpdateCanvas={updateCanvas}
                    onPreviewChange={setLoomPreview}
                    onCommitted={showStudioNotice}
                  />
                )}
                {studioMode === "listen" && singleSelectedNode && (
                  <SpatialHalo
                    sourceId={singleSelectedNode.id}
                    onPreview={setScrub}
                    canAddParents={
                      canvas.edges.filter((e) => e.type === "parent-child" && e.targetId === singleSelectedNode.id)
                        .length < 2
                    }
                    onAddSibling={ops.interviewAddSibling}
                    onAddSiblingsBatch={handleStudioAddSiblingsBatch}
                    onAddChild={ops.interviewAddChild}
                    onAddPartner={ops.interviewAddPartner}
                    onAddParents={ops.interviewAddParents}
                  />
                )}
                {!isSidePanelOpen && <InterviewDivider width={interviewWidth} onChange={setInterviewWidth} />}
                <InterviewFlightDeck
                  sideBySide={isStudioOpen && !isSidePanelOpen}
                  branchMap={
                    review ? { review, visible: showBranches, toggle: () => setShowBranches((v) => !v) } : undefined
                  }
                  onTrace={setTrace}
                  canvas={canvas}
                  mode={studioMode}
                  selectedNode={singleSelectedNode}
                  selectedPair={selectedPair}
                  onLinkCouple={handleLinkPair}
                  onSelectPair={handleSelectPair}
                  onClearSelection={handleClearSelection}
                  onSetUnionStatus={handleSetUnionStatus}
                  onOpenLoom={handleStudioOpenCoupleLoom}
                  onAddPairChild={handleAddPairChild}
                  autoLabels={renderedAutoLabels}
                  answeredCount={sweepCounts.answeredCount}
                  totalCount={sweepCounts.totalCount}
                  activeQuestion={activeSweepQuestion}
                  sweepTargetNode={sweepTargetNode}
                  skippedCount={effectiveSkippedCount}
                  undoNotice={undoNotice}
                  canUndo={state.history.length > 0}
                  onModeChange={handleStudioModeChange}
                  onNextQuestion={handleStudioNextQuestion}
                  onUndo={handleStudioUndo}
                  onSelectNode={handleSelectFamilyNode}
                  onUpdateNode={ops.interviewUpdateNode}
                  onUpdateCanvas={updateCanvas}
                  onClearUnaskedSiblings={handleStudioClearUnaskedSibs}
                  onAddSibling={ops.interviewAddSibling}
                  onAddChild={ops.interviewAddChild}
                  onSkipQuestion={skipQuestion}
                  onResetSkipped={resetSkipped}
                  onOpenAdvanced={handleOpenAdvancedInterview}
                  onOpenRiskPanel={() =>
                    dispatch({
                      type: "SET_STATE",
                      patch: {
                        showRiskPanel: true,
                        showValidation: false,
                        showVersions: false,
                        showSettings: false,
                      },
                    })
                  }
                  onOpenExportModal={() => dispatch({ type: "SET_STATE", patch: { showExportMenu: true } })}
                  onMarkAsTwins={markAsTwins}
                  onUnmarkTwins={unmarkTwins}
                />
              </>
            )}
          </div>
        </div>

        {showSearch && (
          <FindBar
            searchQuery={searchQuery}
            onSearchQueryChange={(q) => {
              dispatch({ type: "SET_STATE", patch: { searchQuery: q, searchMatchIndex: 0 } });
            }}
            searchMatchesCount={searchMatches.length}
            searchMatchIndex={searchMatchIndex}
            onPrevMatch={() =>
              searchMatches.length > 0 &&
              dispatch({
                type: "SET_STATE",
                patch: { searchMatchIndex: (searchMatchIndex - 1 + searchMatches.length) % searchMatches.length },
              })
            }
            onNextMatch={() =>
              searchMatches.length > 0 &&
              dispatch({
                type: "SET_STATE",
                patch: { searchMatchIndex: (searchMatchIndex + 1) % searchMatches.length },
              })
            }
            onClose={() => {
              dispatch({ type: "SET_STATE", patch: { showSearch: false, searchQuery: "" } });
            }}
            inputRef={searchInputRef}
            onEnterKey={(shiftKey) => {
              if (searchMatches.length === 0) return;
              if (shiftKey)
                dispatch({
                  type: "SET_STATE",
                  patch: { searchMatchIndex: (searchMatchIndex - 1 + searchMatches.length) % searchMatches.length },
                });
              else
                dispatch({
                  type: "SET_STATE",
                  patch: { searchMatchIndex: (searchMatchIndex + 1) % searchMatches.length },
                });
            }}
          />
        )}

        <CanvasOverlayManager
          showMinimap={showMinimap && !isStudioOpen}
          minimapNodes={canvas.nodes}
          minimapEdges={canvas.edges}
          viewBox={minimapViewBox}
          vbW={vbW}
          vbH={vbH}
          mmW={MM_W}
          mmH={MM_H}
          zoom={viewBox.zoom}
          nodeCount={canvas.nodes.length}
          onMinimapPan={handleMinimapPan}
          onFitToScreen={ops.fitToScreen}
          showLegend={showLegend && !isStudioOpen}
          legendEntries={legendEntries}
          panelOpen={isSidePanelOpen}
          sidePanelWidth={sidePanelWidth}
        />

        {quickSettingsTarget && (
          <CanvasQuickSettingsPopover
            target={quickSettingsTarget}
            edges={canvas.edges}
            showAutoLabels={showAutoLabels}
            showGenerationRail={showGenerationRail}
            generationRailMode={generationRailMode}
            liveLayout={state.liveLayout}
            onSetShowAutoLabels={handleSetShowAutoLabels}
            onSetShowGenerationRail={handleSetShowGenerationRail}
            onSetGenerationRailMode={handleSetGenerationRailMode}
            onUpdateEdgeType={updateEdgeType}
            onRunAutoLayout={handleQuickAutoLayout}
            onClose={handleCloseQuickSettings}
          />
        )}

        {bentLine.target && (
          <BentLinePopover
            target={bentLine.target}
            fixes={bentLine.fixes}
            hasPinned={canvas.nodes.some((n) => n.pinned)}
            labels={renderedAutoLabels}
            onApply={bentLine.apply}
            onClose={bentLine.close}
          />
        )}

        <CanvasHoverHintPill hint={activeHint} />

        {editAnnotationId &&
          (() => {
            const editAnn = canvas.annotations.find((a) => a.id === editAnnotationId);
            if (!editAnn) return null;
            return (
              <AnnotationQuickEditPopover
                key={editAnnotationId}
                annotation={editAnn}
                svgRef={svgRef}
                canvasNodes={canvas.nodes}
                onClose={() => dispatch({ type: "SET_STATE", patch: { editAnnotationId: null } })}
                onUpdateAnnotation={(updates) => updateAnnotation(editAnn.id, updates)}
                onDeleteAnnotation={() => deleteAnnotation(editAnn.id)}
              />
            );
          })()}

        {contextMenu &&
          (() => {
            const ctxNode = canvas.nodes.find((n) => n.id === contextMenu.nodeId);
            if (!ctxNode) return null;
            return (
              <ContextMenu
                ctxNode={ctxNode}
                canvasEdges={canvas.edges}
                canvasNodes={canvas.nodes}
                position={{ x: contextMenu.x, y: contextMenu.y }}
                autoLabel={showAutoLabels ? renderedAutoLabels.get(ctxNode.id) : undefined}
                onClose={handleCloseContextMenu}
                onSetNodeType={setNodeType}
                onToggleNodeProp={toggleNodeProp}
                onAddContextNode={addContextNode}
                onDeleteSelected={deleteSelected}
                onSetLinkMode={(mode, sourceId) => {
                  dispatch({ type: "SET_STATE", patch: { linkMode: mode, linkSource: sourceId } });
                }}
                onOpenColorPicker={(nodeId) => dispatch({ type: "SET_STATE", patch: { colorPickerNode: nodeId } })}
                onSetNodeColor={setNodeColor}
                selectedIds={selectedIds}
                onMarkAsTwins={markAsTwins}
                onUnmarkTwins={unmarkTwins}
                onAlignSelected={alignSelected}
              />
            );
          })()}

        {colorPickerNode &&
          (() => {
            const cpNode = canvas.nodes.find((n) => n.id === colorPickerNode);
            if (!cpNode) return null;
            return (
              <NodeColorPicker
                node={cpNode}
                svgRef={svgRef}
                onSetColor={setNodeColor}
                onClose={() => dispatch({ type: "SET_STATE", patch: { colorPickerNode: null } })}
              />
            );
          })()}
      </div>

      {isSidePanelOpen && (
        <SidePanelDrawer
          sidePanelWidth={sidePanelWidth}
          onResizeMouseDown={handleResizeMouseDown}
          isPropertiesPanelOpen={isPropertiesPanelOpen}
          showSettings={showSettings}
          showRiskPanel={showRiskPanel}
          showValidation={showValidation}
          showVersions={showVersions}
          selectedIds={selectedIds}
          canvasNodes={canvas.nodes}
          canvasEdges={canvas.edges}
          canvasAnnotations={canvas.annotations}
          autoLabels={renderedAutoLabels}
          selectedAnnotationId={selectedAnnotationId}
          onUpdateSelectedNode={updateSelectedNode}
          onBulkUpdate={bulkUpdate}
          onDeleteSelected={deleteSelected}
          onAddAnnotation={addAnnotation}
          onUpdateAnnotation={updateAnnotation}
          onDeleteAnnotation={deleteAnnotation}
          onSelectAnnotation={(annId: string | null) => {
            dispatch({
              type: "SET_STATE",
              patch: {
                selectedAnnotationId: annId,
                editAnnotationId: annId,
              },
            });
          }}
          onReorderAnnotations={handleReorderAnnotations}
          onAlignSelected={alignSelected}
          onDistributeSelected={distributeSelected}
          onMarkAsTwins={markAsTwins}
          onUnmarkTwins={unmarkTwins}
          onRemoveEdges={ops.removeEdges}
          onUpdateEdgeType={updateEdgeType}
          onToggleCoupleInverted={toggleCoupleInverted}
          onCreateCoupleEdge={ops.createCoupleEdge}
          onCreateConsanguinityEdge={ops.createConsanguinityEdge}
          onCreateCoupleAndChild={ops.createCoupleAndChild}
          onCreateParentsForGroup={ops.createParentsForGroup}
          onCloseSettings={() => dispatch({ type: "SET_STATE", patch: { showSettings: false } })}
          canvas={canvas}
          riskMode={riskMode}
          onRiskModeChange={(m) => dispatch({ type: "SET_STATE", patch: { riskMode: m } })}
          onCloseRiskPanel={() => dispatch({ type: "SET_STATE", patch: { showRiskPanel: false } })}
          validation={validation}
          expandedIssueId={expandedIssueId}
          onToggleIssue={(id) =>
            dispatch({ type: "SET_STATE", patch: { expandedIssueId: expandedIssueId === id ? null : id } })
          }
          onFocusIssue={(nodeIds) => {
            if (nodeIds.length > 0) {
              dispatch({
                type: "SET_STATE",
                patch: {
                  selectedIds: new Set(nodeIds),
                  showValidation: true,
                  showRiskPanel: false,
                  showVersions: false,
                },
              });
            }
          }}
          onCloseValidation={() => dispatch({ type: "SET_STATE", patch: { showValidation: false } })}
          onCloseVersions={() => dispatch({ type: "SET_STATE", patch: { showVersions: false } })}
        />
      )}

      {showShareModal && pedigree && (
        <ShareModal
          key={pedigree.id}
          pedigreeId={pedigree.id}
          pedigreeTitle={pedigree.title}
          canvasNodes={canvas.nodes}
          canvasEdges={canvas.edges}
          onClose={() => dispatch({ type: "SET_STATE", patch: { showShareModal: false } })}
          backgroundSaveVersion={ops.backgroundSaveVersion}
        />
      )}

      {showAddSiblingDialog &&
        siblingSourceId &&
        (() => {
          const srcNode = canvas.nodes.find((n) => n.id === siblingSourceId);
          if (!srcNode) return null;
          return (
            <AddSiblingDialog
              sourceNode={srcNode}
              autoLabel={showAutoLabels ? renderedAutoLabels.get(siblingSourceId) : undefined}
              onConfirm={(siblings) => addSiblings(siblingSourceId, siblings)}
              onCancel={() =>
                dispatch({ type: "SET_STATE", patch: { showAddSiblingDialog: false, siblingSourceId: null } })
              }
            />
          );
        })()}
    </div>
  );
}
