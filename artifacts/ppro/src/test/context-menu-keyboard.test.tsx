import { describe, it, expect, vi, beforeAll, afterEach } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { ContextMenu } from "@/features/pedigree-editor/overlay/ContextMenu";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

// jsdom has no ResizeObserver, and the menu uses one to position itself.
beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

function renderMenu(overrides: Partial<PedigreeNode> = {}) {
  const onClose = vi.fn();
  const ctxNode = { id: "n1", type: "male", label: "Alex", ...overrides } as PedigreeNode;
  const canvasEdges: PedigreeEdge[] = [];
  const { unmount } = render(
    <ContextMenu
      ctxNode={ctxNode}
      canvasEdges={canvasEdges}
      canvasNodes={[ctxNode]}
      position={{ x: 10, y: 10 }}
      onClose={onClose}
      onSetNodeType={vi.fn()}
      onToggleNodeProp={vi.fn()}
      onAddContextNode={vi.fn()}
      onDeleteSelected={vi.fn()}
      onSetLinkMode={vi.fn()}
      onOpenColorPicker={vi.fn()}
    />,
  );
  return { onClose, unmount };
}

// Enabled items in the main menu (not the open submenu) in on-screen order.
function mainMenuItems(): HTMLElement[] {
  const menu = screen.getByRole("menu", { name: "Node context menu" });
  return Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])'));
}

function pressKey(key: string, options: KeyboardEventInit = {}) {
  fireEvent.keyDown(document.activeElement as HTMLElement, { key, ...options });
}

describe("ContextMenu keyboard focus", () => {
  it("moves focus to the first enabled item when it opens", () => {
    renderMenu();
    const first = mainMenuItems()[0]!;
    expect(first.textContent).toContain("Set Type");
    expect(document.activeElement).toBe(first);
  });

  it("Tab moves to the next item and wraps from the last item to the first", () => {
    renderMenu();
    const items = mainMenuItems();

    pressKey("Tab");
    expect(document.activeElement).toBe(items[1]);

    items[items.length - 1]!.focus();
    pressKey("Tab");
    expect(document.activeElement).toBe(items[0]);
  });

  it("Shift+Tab moves to the previous item and wraps from the first item to the last", () => {
    renderMenu();
    const items = mainMenuItems();

    pressKey("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(items[items.length - 1]);

    items[1]!.focus();
    pressKey("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(items[0]);
  });

  it("Home and End jump to the first and last enabled items", () => {
    renderMenu();
    const items = mainMenuItems();

    items[3]!.focus();
    pressKey("End");
    expect(document.activeElement).toBe(items[items.length - 1]);

    pressKey("Home");
    expect(document.activeElement).toBe(items[0]);
  });

  it("arrow keys skip disabled (N/A) items", () => {
    // A pregnancy cannot be marked deceased, so its Deceased item is disabled.
    renderMenu({ type: "pregnancy", label: "Pregnancy" });
    const carrier = mainMenuItems().find((el) => el.textContent?.includes("Carrier"));
    expect(carrier).toBeDefined();
    carrier!.focus();

    pressKey("ArrowDown");
    expect(document.activeElement?.textContent).toContain("Proband");

    pressKey("ArrowUp");
    expect(document.activeElement).toBe(carrier);
  });

  it("Escape closes the menu and returns focus to the element focused before it opened", () => {
    const trigger = document.createElement("button");
    document.body.appendChild(trigger);
    trigger.focus();

    const { onClose } = renderMenu();
    expect(document.activeElement).not.toBe(trigger);

    pressKey("Escape");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(trigger);
  });

  it("Escape in an open submenu closes only the submenu and keeps the menu open", () => {
    const { onClose } = renderMenu();
    const setType = mainMenuItems()[0]!;
    setType.focus();
    pressKey("ArrowRight");
    expect(screen.queryByRole("menuitem", { name: "Female" })).not.toBeNull();

    pressKey("Escape");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("menuitem", { name: "Female" })).toBeNull();
    expect(document.activeElement).toBe(setType);
  });

  it("Tab inside an open submenu closes it and moves focus back to its parent item", () => {
    renderMenu();
    const setType = mainMenuItems()[0]!;
    setType.focus();
    pressKey("ArrowRight");
    expect(screen.queryByRole("menuitem", { name: "Female" })).not.toBeNull();

    pressKey("Tab");
    expect(screen.queryByRole("menuitem", { name: "Female" })).toBeNull();
    expect(document.activeElement).toBe(setType);
  });

  it("gives focus back to the previous element when an outside click closes the menu", () => {
    const trigger = document.createElement("button");
    document.body.appendChild(trigger);
    trigger.focus();

    const { onClose, unmount } = renderMenu();
    fireEvent.click(document.querySelector('[role="presentation"]')!);
    expect(onClose).toHaveBeenCalledTimes(1);

    // The parent removes the menu once it is closed.
    unmount();
    expect(document.activeElement).toBe(trigger);
  });

  it("gives focus back to the previous element when a menu item is chosen", () => {
    const trigger = document.createElement("button");
    document.body.appendChild(trigger);
    trigger.focus();

    const { onClose, unmount } = renderMenu();
    const carrier = mainMenuItems().find((el) => el.textContent?.includes("Carrier"))!;
    fireEvent.click(carrier);
    expect(onClose).toHaveBeenCalledTimes(1);

    unmount();
    expect(document.activeElement).toBe(trigger);
  });

  it("does not take focus back from a field the user moved to before the menu closed", () => {
    const trigger = document.createElement("button");
    const field = document.createElement("input");
    document.body.append(trigger, field);
    trigger.focus();

    const { unmount } = renderMenu();
    field.focus();

    unmount();
    expect(document.activeElement).toBe(field);
  });
});
