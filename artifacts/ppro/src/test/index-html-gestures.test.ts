import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const html = readFileSync(resolve(__dirname, "../../index.html"), "utf8");

// The page's gesture guard is an inline script, so the test runs that script
// against the jsdom document and checks which events it cancels.
function gestureGuardScript(): string {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1] ?? "");
  const guard = scripts.find((s) => s.includes("gesturestart"));
  if (!guard) throw new Error("gesture guard script not found in index.html");
  return guard;
}

function dispatchCancelable(target: Element, type: string, touches?: number): boolean {
  const event = new Event(type, { bubbles: true, cancelable: true });
  if (touches !== undefined) {
    Object.defineProperty(event, "touches", { value: new Array(touches).fill(null) });
  }
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

describe("index.html viewport and gesture guard", () => {
  it("does not block pinch zoom in the viewport meta tag", () => {
    const viewport = html.match(/<meta name="viewport" content="([^"]*)"/)?.[1] ?? "";
    expect(viewport).not.toMatch(/user-scalable\s*=\s*no/);
    expect(viewport).not.toMatch(/maximum-scale/);
  });

  describe("with the pedigree canvas and a page element on screen", () => {
    let canvasNode: Element;
    let pageText: Element;

    beforeAll(() => {
      document.body.innerHTML = `
        <div class="canvas-spared"><svg><rect id="node"></rect></svg></div>
        <p id="page-text">Settings text</p>`;
      canvasNode = document.getElementById("node")!;
      pageText = document.getElementById("page-text")!;
      new Function(gestureGuardScript())();
    });

    it("cancels Safari trackpad gestures that start on the canvas", () => {
      expect(dispatchCancelable(canvasNode, "gesturestart")).toBe(true);
      expect(dispatchCancelable(canvasNode, "gesturechange")).toBe(true);
    });

    it("lets Safari trackpad gestures through outside the canvas", () => {
      expect(dispatchCancelable(pageText, "gesturestart")).toBe(false);
      expect(dispatchCancelable(pageText, "gesturechange")).toBe(false);
    });

    it("cancels two-finger touch moves on the canvas only", () => {
      expect(dispatchCancelable(canvasNode, "touchmove", 2)).toBe(true);
      expect(dispatchCancelable(pageText, "touchmove", 2)).toBe(false);
    });

    it("still allows one-finger touch moves on the canvas", () => {
      expect(dispatchCancelable(canvasNode, "touchmove", 1)).toBe(false);
    });
  });
});
