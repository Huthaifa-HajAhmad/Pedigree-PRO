import type { ExportCanvas } from "../types";
import type { PersonPositions, SlideFrame } from "./slide-frame";

// Canvas annotations as text boxes beside their person. Free-floating annotations have no anchor and are skipped.
export function addAnnotationText(frame: SlideFrame, canvas: ExportCanvas, positions: PersonPositions): void {
  for (const ann of canvas.annotations ?? []) {
    const pos = ann.nodeId ? positions.get(ann.nodeId) : undefined;
    const annText = (ann.text ?? "").trim();
    if (!pos || !annText) continue;

    const offset = frame.nodeSize / 2 + 0.12;
    let ax = pos.px - 0.9;
    let ay = pos.py + offset;
    let aw = 1.8;
    let align: "left" | "right" | "center" = "center";
    if (ann.position === "above") {
      ay = pos.py - offset - 0.2;
    } else if (ann.position === "left") {
      ax = pos.px - offset - 1.1;
      ay = pos.py - 0.1;
      aw = 1.1;
      align = "right";
    } else if (ann.position === "right") {
      ax = pos.px + offset;
      ay = pos.py - 0.1;
      aw = 1.1;
      align = "left";
    }

    frame.slide.addText(annText, {
      x: ax,
      y: ay,
      w: aw,
      h: 0.3,
      fontSize: Math.max(6, Math.min(12, (ann.fontSize || 10) * 0.7)),
      color: (ann.color || "#475569").replace("#", ""),
      fontFace: "Arial",
      align,
      valign: "middle"
    });
  }
}
