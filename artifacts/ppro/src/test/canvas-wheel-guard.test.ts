import { afterEach, describe, expect, it } from "vitest";
import { installCanvasWheelGuard } from "@/lib/canvas-wheel-guard";

// A Ctrl+wheel event is how a trackpad pinch arrives in browsers.
function wheel(target: Element, ctrlKey: boolean): boolean {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, ctrlKey });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

describe("canvas wheel guard", () => {
  let removeGuard: (() => void) | undefined;

  function setup() {
    document.body.innerHTML = `
      <div class="canvas-spared"><svg id="canvas"></svg></div>
      <p id="page">Settings text</p>`;
    removeGuard = installCanvasWheelGuard();
    return {
      canvas: document.getElementById("canvas")!,
      page: document.getElementById("page")!,
    };
  }

  afterEach(() => {
    removeGuard?.();
    removeGuard = undefined;
    document.body.innerHTML = "";
  });

  it("blocks pinch zoom that starts on the pedigree canvas", () => {
    const { canvas } = setup();
    expect(wheel(canvas, true)).toBe(true);
  });

  it("lets pinch zoom through on ordinary page content so the page can zoom", () => {
    const { page } = setup();
    expect(wheel(page, true)).toBe(false);
  });

  it("does not block plain wheel scrolling on the canvas", () => {
    const { canvas } = setup();
    expect(wheel(canvas, false)).toBe(false);
  });

  it("stops blocking once the guard is removed", () => {
    const { canvas } = setup();
    removeGuard?.();
    removeGuard = undefined;
    expect(wheel(canvas, true)).toBe(false);
  });
});
