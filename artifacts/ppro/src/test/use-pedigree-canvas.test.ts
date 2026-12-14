import type React from "react";
import { describe, it, expect, vi } from "vitest";

let refIndex = 0;
const refs: any[] = [];
vi.mock("react", () => {
  return {
    useRef: (val: any) => {
      const idx = refIndex++;
      if (!refs[idx]) {
        refs[idx] = { current: val };
      }
      return refs[idx];
    },
    useCallback: (fn: any) => fn,
  };
});

import { NODE_GAP } from "../features/pedigree-editor/canvas/types";
import type { PedigreeEditorAction, PedigreeEditorState } from "../features/pedigree-editor/context/types";
import { usePedigreeCanvas, resolveNodeClickSelection } from "../features/pedigree-editor/hooks/use-pedigree-canvas";

describe("usePedigreeCanvas spacing snap", () => {
  it("snaps a dragged node to even spacing relative to a non-moving node on the same row", () => {
    const nodes = [
      {
        id: "n1",
        type: "male",
        x: 100,
        y: 150,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "n1",
        age: "",
      },
      {
        id: "n2",
        type: "female",
        x: 180,
        y: 150,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "n2",
        age: "",
      },
    ];

    const state = {
      isPreviewMode: false,
      linkMode: false,
      selectedIds: new Set(["n2"]),
      snapEnabled: true,
      snapRows: [150],
      canvas: {
        nodes,
        edges: [],
        annotations: [],
      },
      history: [],
      future: [],
    } as any;

    const stateRef = { current: state };
    const dispatches: any[] = [];
    const dispatch = vi.fn((action) => {
      dispatches.push(action);
    });

    let currentMouseSVG = { x: 180, y: 150 };
    const svgRef = {
      current: {
        createSVGPoint: () => ({
          x: 0,
          y: 0,
          matrixTransform: () => ({ x: currentMouseSVG.x, y: currentMouseSVG.y }),
        }),
        getScreenCTM: () => ({
          inverse: () => ({}),
        }),
      },
    } as any;

    const lassoRef = { current: null };
    const isLassoingRef = { current: false };
    const lassoRectRef = { current: null };
    const spaceHeldRef = { current: false };
    const preDragCanvasRef = { current: null };
    const rafRef = { current: null };
    const pendingAnnDragRef = { current: null };
    const justCtrlSelectedNodeIdRef = { current: null };

    // Initialize the hook
    refIndex = 0;
    const hook = usePedigreeCanvas({
      stateRef,
      dispatch,
      svgRef,
      lassoRef,
      isLassoingRef,
      lassoRectRef,
      spaceHeldRef,
      preDragCanvasRef,
      rafRef,
      pendingAnnDragRef,
      justCtrlSelectedNodeIdRef,
    });

    // Mock requestAnimationFrame to execute synchronously
    const originalRAF = global.requestAnimationFrame;
    global.requestAnimationFrame = (cb) => {
      cb(0);
      return 0;
    };

    try {
      // Start drag at (180, 150) for node n2
      const startDragEvent = { clientX: 180, clientY: 150 } as any;
      hook.handleDragStart(startDragEvent, "n2");

      // Move mouse to (200, 150)
      // Moving by dx = 20 horizontally. Node n2's rawX will be 180 + 20 = 200.
      // 200 is close to n1.x + NODE_GAP = 100 + 96.8 = 196.8 (dist = 3.2 < SNAP_THRESHOLD)
      currentMouseSVG = { x: 200, y: 150 };
      const moveEvent = { clientX: 200, clientY: 150 } as any;
      hook.handleMouseMove(moveEvent);

      // Check the dispatches
      const updateCanvasAction = dispatches.find((d) => d.type === "UPDATE_CANVAS");
      expect(updateCanvasAction).toBeDefined();

      // Apply the updater to the current canvas
      const updatedCanvas = updateCanvasAction.updater(state.canvas);
      const movingNode = updatedCanvas.nodes.find((n: any) => n.id === "n2");

      // It should snap to n1.x + NODE_GAP = 196.8
      expect(movingNode.x).toBeCloseTo(100 + NODE_GAP, 2);
    } finally {
      global.requestAnimationFrame = originalRAF;
    }
  });

  it("snaps the center of a dragged sibling group to align with a target node on the same row", () => {
    const nodes = [
      {
        id: "n1",
        type: "male",
        x: 250,
        y: 150,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "n1",
        age: "",
      },
      {
        id: "n2",
        type: "female",
        x: 180,
        y: 150,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "n2",
        age: "",
      },
      {
        id: "n3",
        type: "male",
        x: 240,
        y: 150,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "n3",
        age: "",
      },
    ];

    const state = {
      isPreviewMode: false,
      linkMode: false,
      selectedIds: new Set(["n2", "n3"]),
      snapEnabled: true,
      snapRows: [150],
      canvas: {
        nodes,
        edges: [],
        annotations: [],
      },
      history: [],
      future: [],
    } as any;

    const stateRef = { current: state };
    const dispatches: any[] = [];
    const dispatch = vi.fn((action) => {
      dispatches.push(action);
    });

    let currentMouseSVG = { x: 180, y: 150 };
    const svgRef = {
      current: {
        createSVGPoint: () => ({
          x: 0,
          y: 0,
          matrixTransform: () => ({ x: currentMouseSVG.x, y: currentMouseSVG.y }),
        }),
        getScreenCTM: () => ({
          inverse: () => ({}),
        }),
      },
    } as any;

    const lassoRef = { current: null };
    const isLassoingRef = { current: false };
    const lassoRectRef = { current: null };
    const spaceHeldRef = { current: false };
    const preDragCanvasRef = { current: null };
    const rafRef = { current: null };
    const pendingAnnDragRef = { current: null };
    const justCtrlSelectedNodeIdRef = { current: null };

    // Reset refs state in react mock
    refIndex = 0;
    const hook = usePedigreeCanvas({
      stateRef,
      dispatch,
      svgRef,
      lassoRef,
      isLassoingRef,
      lassoRectRef,
      spaceHeldRef,
      preDragCanvasRef,
      rafRef,
      pendingAnnDragRef,
      justCtrlSelectedNodeIdRef,
    });

    const originalRAF = global.requestAnimationFrame;
    global.requestAnimationFrame = (cb) => {
      cb(0);
      return 0;
    };

    try {
      // Start drag for n2 (primary)
      const startDragEvent = { clientX: 180, clientY: 150 } as any;
      hook.handleDragStart(startDragEvent, "n2");

      // Move mouse to dx = 30 (clientX = 210)
      // Raw center was (180+240)/2 = 210. Raw dragged center is 210 + 30 = 240.
      // Target n1 is at 250. Distance from raw center 240 to 250 is 10 < SNAP_THRESHOLD.
      // Snapped offset offset = 250 - 210 = 40.
      currentMouseSVG = { x: 210, y: 150 };
      const moveEvent = { clientX: 210, clientY: 150 } as any;
      hook.handleMouseMove(moveEvent);

      const updateCanvasAction = dispatches.find((d) => d.type === "UPDATE_CANVAS");
      expect(updateCanvasAction).toBeDefined();

      const updatedCanvas = updateCanvasAction.updater(state.canvas);
      const movedN2 = updatedCanvas.nodes.find((n: any) => n.id === "n2");
      const movedN3 = updatedCanvas.nodes.find((n: any) => n.id === "n3");

      expect(movedN2.x).toBeCloseTo(180 + 40, 2);
      expect(movedN3.x).toBeCloseTo(240 + 40, 2);
    } finally {
      global.requestAnimationFrame = originalRAF;
    }
  });

  it("snaps a dragged node to the exact halfway point between two non-moving nodes on the same row", () => {
    const nodes = [
      {
        id: "n1",
        type: "male",
        x: 100,
        y: 150,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "n1",
        age: "",
      },
      {
        id: "n2",
        type: "female",
        x: 150,
        y: 150,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "n2",
        age: "",
      },
      {
        id: "n3",
        type: "male",
        x: 300,
        y: 150,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "n3",
        age: "",
      },
    ];

    const state = {
      isPreviewMode: false,
      linkMode: false,
      selectedIds: new Set(["n2"]),
      snapEnabled: true,
      snapRows: [150],
      canvas: {
        nodes,
        edges: [],
        annotations: [],
      },
      history: [],
      future: [],
    } as any;

    const stateRef = { current: state };
    const dispatches: any[] = [];
    const dispatch = vi.fn((action) => {
      dispatches.push(action);
    });

    let currentMouseSVG = { x: 150, y: 150 };
    const svgRef = {
      current: {
        createSVGPoint: () => ({
          x: 0,
          y: 0,
          matrixTransform: () => ({ x: currentMouseSVG.x, y: currentMouseSVG.y }),
        }),
        getScreenCTM: () => ({
          inverse: () => ({}),
        }),
      },
    } as any;

    const lassoRef = { current: null };
    const isLassoingRef = { current: false };
    const lassoRectRef = { current: null };
    const spaceHeldRef = { current: false };
    const preDragCanvasRef = { current: null };
    const rafRef = { current: null };
    const pendingAnnDragRef = { current: null };
    const justCtrlSelectedNodeIdRef = { current: null };

    refIndex = 0;
    const hook = usePedigreeCanvas({
      stateRef,
      dispatch,
      svgRef,
      lassoRef,
      isLassoingRef,
      lassoRectRef,
      spaceHeldRef,
      preDragCanvasRef,
      rafRef,
      pendingAnnDragRef,
      justCtrlSelectedNodeIdRef,
    });

    const originalRAF = global.requestAnimationFrame;
    global.requestAnimationFrame = (cb) => {
      cb(0);
      return 0;
    };

    try {
      hook.handleDragStart({ clientX: 150, clientY: 150 } as any, "n2");

      // Midpoint between n1(100) and n3(300) is 200.
      // Move n2 by dx = 50 so raw X is 150 + 50 = 200.
      // Distance from 200 to midpoint 200 is 0 < SNAP_THRESHOLD.
      // Snaps to 200.
      currentMouseSVG = { x: 200, y: 150 };
      hook.handleMouseMove({ clientX: 200, clientY: 150 } as any);

      const updateCanvasAction = dispatches.find((d) => d.type === "UPDATE_CANVAS");
      expect(updateCanvasAction).toBeDefined();

      const updatedCanvas = updateCanvasAction.updater(state.canvas);
      const movedN2 = updatedCanvas.nodes.find((n: any) => n.id === "n2");

      expect(movedN2.x).toBeCloseTo(200, 2);
    } finally {
      global.requestAnimationFrame = originalRAF;
    }
  });
});

describe("usePedigreeCanvas multi-select", () => {
  function createCanvasTestHarness(initialSelected: string[]) {
    const nodes = [
      {
        id: "n1",
        type: "male" as const,
        x: 100,
        y: 150,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "n1",
        age: "",
      },
      {
        id: "n2",
        type: "female" as const,
        x: 200,
        y: 150,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "n2",
        age: "",
      },
      {
        id: "n3",
        type: "male" as const,
        x: 300,
        y: 150,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "n3",
        age: "",
      },
    ];

    const state = {
      isPreviewMode: false,
      linkMode: null,
      selectedIds: new Set(initialSelected),
      snapEnabled: true,
      snapRows: [150],
      canvas: { nodes, edges: [], annotations: [] },
      history: [],
      future: [],
    } as unknown as PedigreeEditorState;

    const stateRef = { current: state };
    const dispatches: PedigreeEditorAction[] = [];
    const dispatch = vi.fn((action: PedigreeEditorAction) => {
      dispatches.push(action);
      if (action.type === "SET_STATE" && action.patch) {
        Object.assign(state, action.patch);
      }
    });

    const svgRef = {
      current: {
        createSVGPoint: () => ({
          x: 0,
          y: 0,
          matrixTransform: () => ({ x: 200, y: 150 }),
        }),
        getScreenCTM: () => ({
          inverse: () => ({}),
        }),
      },
    } as unknown as React.RefObject<SVGSVGElement | null>;

    const justCtrlSelectedNodeIdRef: { current: string | null } = { current: null };

    refIndex = 0;
    refs.length = 0;

    return {
      state,
      dispatches,
      justCtrlSelectedNodeIdRef,
      params: {
        stateRef,
        dispatch,
        svgRef,
        lassoRef: { current: null },
        isLassoingRef: { current: false },
        lassoRectRef: { current: null },
        spaceHeldRef: { current: false },
        preDragCanvasRef: { current: null },
        rafRef: { current: null },
        pendingAnnDragRef: { current: null },
        justCtrlSelectedNodeIdRef,
      },
    };
  }

  function makeMouseEvent(
    init: Partial<Pick<React.MouseEvent, "button" | "clientX" | "clientY" | "ctrlKey" | "metaKey" | "shiftKey">>,
  ): React.MouseEvent {
    return init as unknown as React.MouseEvent;
  }

  it.each([
    ["Ctrl", { ctrlKey: true }],
    ["Cmd", { metaKey: true }],
    ["Shift", { shiftKey: true }],
  ])("adds an unselected node on %s+mousedown and records it in justCtrlSelectedNodeIdRef", (_label, modifier) => {
    const harness = createCanvasTestHarness(["n1"]);
    const hook = usePedigreeCanvas(harness.params);

    hook.handleDragStart(makeMouseEvent({ button: 0, clientX: 200, clientY: 150, ...modifier }), "n2");

    expect(Array.from(harness.state.selectedIds)).toEqual(["n1", "n2"]);
    expect(harness.justCtrlSelectedNodeIdRef.current).toBe("n2");
  });

  it("clears justCtrlSelectedNodeIdRef when Ctrl+mousedown hits an already-selected node so click can toggle it off", () => {
    const harness = createCanvasTestHarness(["n1", "n2"]);
    harness.justCtrlSelectedNodeIdRef.current = "n2";
    const hook = usePedigreeCanvas(harness.params);

    hook.handleDragStart(makeMouseEvent({ button: 0, clientX: 200, clientY: 150, ctrlKey: true }), "n2");

    expect(Array.from(harness.state.selectedIds)).toEqual(["n1", "n2"]);
    expect(harness.justCtrlSelectedNodeIdRef.current).toBeNull();
  });

  it("ignores right-click mousedown so existing multi-selection is preserved for context menus", () => {
    const harness = createCanvasTestHarness(["n1", "n2"]);
    const hook = usePedigreeCanvas(harness.params);

    hook.handleDragStart(makeMouseEvent({ button: 2, clientX: 300, clientY: 150 }), "n3");

    expect(Array.from(harness.state.selectedIds)).toEqual(["n1", "n2"]);
    expect(harness.dispatches).toHaveLength(0);
  });

  it("replaces selection on plain left-mousedown of an unselected node", () => {
    const harness = createCanvasTestHarness(["n1", "n2"]);
    harness.justCtrlSelectedNodeIdRef.current = "n2";
    const hook = usePedigreeCanvas(harness.params);

    hook.handleDragStart(makeMouseEvent({ button: 0, clientX: 300, clientY: 150 }), "n3");

    expect(Array.from(harness.state.selectedIds)).toEqual(["n3"]);
    expect(harness.justCtrlSelectedNodeIdRef.current).toBeNull();
  });

  it("keeps newly Ctrl/Shift-clicked nodes selected across the mousedown -> click sequence and toggles off already-selected nodes", () => {
    const harness = createCanvasTestHarness(["n1"]);
    const hook = usePedigreeCanvas(harness.params);

    // 1. Ctrl+Click unselected n2: mousedown selects {n1, n2}, subsequent click must NOT toggle n2 back off
    hook.handleDragStart(makeMouseEvent({ button: 0, clientX: 200, clientY: 150, ctrlKey: true }), "n2");
    const afterCtrlClickN2 = resolveNodeClickSelection(
      harness.state.selectedIds,
      "n2",
      { ctrlKey: true },
      harness.justCtrlSelectedNodeIdRef.current,
    );
    harness.justCtrlSelectedNodeIdRef.current = null;
    expect(afterCtrlClickN2).toBeNull();
    expect(Array.from(harness.state.selectedIds)).toEqual(["n1", "n2"]);

    // 2. Shift+Click unselected n3: mousedown selects {n1, n2, n3}, subsequent click preserves all three
    hook.handleDragStart(makeMouseEvent({ button: 0, clientX: 300, clientY: 150, shiftKey: true }), "n3");
    const afterShiftClickN3 = resolveNodeClickSelection(
      harness.state.selectedIds,
      "n3",
      { shiftKey: true },
      harness.justCtrlSelectedNodeIdRef.current,
    );
    harness.justCtrlSelectedNodeIdRef.current = null;
    expect(afterShiftClickN3).toBeNull();
    expect(Array.from(harness.state.selectedIds)).toEqual(["n1", "n2", "n3"]);

    // 3. Ctrl+Click already-selected n2: mousedown leaves ref null, subsequent click toggles n2 off
    hook.handleDragStart(makeMouseEvent({ button: 0, clientX: 200, clientY: 150, ctrlKey: true }), "n2");
    const afterCtrlToggleOffN2 = resolveNodeClickSelection(
      harness.state.selectedIds,
      "n2",
      { ctrlKey: true },
      harness.justCtrlSelectedNodeIdRef.current,
    );
    expect(afterCtrlToggleOffN2).not.toBeNull();
    expect(Array.from(afterCtrlToggleOffN2!)).toEqual(["n1", "n3"]);
  });
});
