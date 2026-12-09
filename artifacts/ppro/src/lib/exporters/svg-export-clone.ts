import type { ExportNode } from "./types";

export type ViewBox = { x: number; y: number; w: number; h: number };

const SVG_NS = "http://www.w3.org/2000/svg";
// Attributes that may hold a theme variable or an hsl() colour. Those are replaced by their computed values.
const RESOLVABLE_ATTRIBUTES = ["fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "opacity", "font-size", "font-weight"];
// Fonts that a downloaded file cannot load, so they are swapped for a generic sans-serif.
const FALLBACK_FONT_MARKERS = ["inter", "manrope", "plus jakarta"];
const TEXT_ELEMENT_TAGS = ["text", "tspan"];
// Vertical space used for a person's label, and the height of one line of text under them.
const LABEL_LINE = 22;
const TEXT_LINE_HEIGHT = 11;
const LABEL_BLOCK = 13;
const PROBAND_EXTENT = LABEL_LINE + 16;

// Grows a span to at least `min`, keeping its middle in place. A NaN span is left alone, as before.
function atLeast(start: number, size: number, min: number): { start: number; size: number } {
  if (size < min) return { start: start - (min - size) / 2, size: min };
  return { start, size };
}

// The frame used when the pedigree cannot be measured. It has room for labels under each person.
export function computeExportViewBox(nodes: ExportNode[]): ViewBox {
  if (nodes.length === 0) return { x: 0, y: 0, w: 800, h: 500 };

  let maxBelowCenter = 0;
  let maxSideExtent = 0;
  for (const n of nodes) {
    // A label line, plus one line each for the age (or date of birth) and the condition.
    const extraLines = (n.age || n.dob ? 1 : 0) + (n.condition ? 1 : 0);
    maxBelowCenter = Math.max(maxBelowCenter, LABEL_LINE + LABEL_BLOCK + extraLines * TEXT_LINE_HEIGHT);
    if (n.proband) {
      maxBelowCenter = Math.max(maxBelowCenter, PROBAND_EXTENT);
      maxSideExtent = Math.max(maxSideExtent, PROBAND_EXTENT);
    }
  }

  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const labelMaxW = Math.max(...nodes.map((n) => (n.label?.length ?? 0) * 7));
  const padX = Math.max(80, Math.ceil(labelMaxW / 2) + 30, maxSideExtent + 20);
  const padY = Math.max(60, maxBelowCenter + 15);
  const width = Math.max(...xs) + padX - (Math.min(...xs) - padX);
  const height = Math.max(...ys) + padY - (Math.min(...ys) - padY);

  const horizontal = atLeast(Math.min(...xs) - padX, width, 600);
  const vertical = atLeast(Math.min(...ys) - padY, height, 400);
  return { x: horizontal.start, y: vertical.start, w: horizontal.size, h: vertical.size };
}

// Copies the computed value of each theme-based attribute onto the clone.
function resolveAttributes(cloneEl: SVGElement, computed: CSSStyleDeclaration): void {
  for (const attr of RESOLVABLE_ATTRIBUTES) {
    const val = cloneEl.getAttribute(attr);
    if (val && (val.includes("var(") || val.includes("hsl("))) {
      const resolved = computed.getPropertyValue(attr);
      if (resolved && resolved !== "none") cloneEl.setAttribute(attr, resolved);
    }
  }
}

// Replaces theme-based values in the clone's inline style with their computed values.
function resolveInlineStyle(cloneEl: SVGElement, computed: CSSStyleDeclaration): void {
  for (let j = 0; j < cloneEl.style.length; j++) {
    const prop = cloneEl.style.item(j);
    const val = cloneEl.style.getPropertyValue(prop);
    if (val.includes("var(") || val.includes("hsl(")) {
      cloneEl.style.setProperty(prop, computed.getPropertyValue(prop));
    }
  }
}

// Writes a font family the exported file can show. Fonts that need a web font get a sans-serif fallback.
function resolveFontFamily(cloneEl: SVGElement, computed: CSSStyleDeclaration): void {
  const fontFamily = computed.getPropertyValue("font-family");
  if (!fontFamily) return;
  const ff = fontFamily.toLowerCase();
  const needsFallback = FALLBACK_FONT_MARKERS.some((marker) => ff.includes(marker));
  cloneEl.setAttribute("font-family", needsFallback ? "sans-serif" : fontFamily);
}

// Makes one clone element carry the values it shows on screen, so the exported file looks the same.
function inlineElementStyles(origEl: SVGElement, cloneEl: SVGElement): void {
  const computed = getComputedStyle(origEl);
  resolveAttributes(cloneEl, computed);
  if (cloneEl.style.length > 0) resolveInlineStyle(cloneEl, computed);
  if (TEXT_ELEMENT_TAGS.includes(cloneEl.tagName)) resolveFontFamily(cloneEl, computed);
}

export function inlineComputedStyles(original: SVGSVGElement, clone: SVGSVGElement): void {
  const origElements = original.querySelectorAll("*");
  const cloneElements = clone.querySelectorAll("*");
  origElements.forEach((origEl, i) => {
    const cloneEl = cloneElements[i];
    if (!(origEl instanceof SVGElement) || !(cloneEl instanceof SVGElement)) return;
    inlineElementStyles(origEl, cloneEl);
  });
}

// Removes the editor's own overlays: the lasso, the selection and grid rectangles, the page background,
// and the dashed helper lines and circles.
function removeEditorOverlays(clone: SVGSVGElement): void {
  clone.querySelector("rect[lasso]")?.remove();
  clone.querySelector('rect[data-lasso="true"]')?.remove();
  clone.querySelectorAll("rect").forEach((el) => {
    const dash = el.getAttribute("stroke-dasharray");
    if (dash && (dash.includes("8 4") || dash.includes("8, 4") || dash.replace(/[\s,]+/g, "") === "84")) {
      el.remove();
    }
  });

  clone.querySelectorAll('rect[stroke-dasharray]').forEach((el) => {
    const dash = el.getAttribute("stroke-dasharray");
    if (dash === "3 3" || dash === "3, 3" || dash === "4 3" || dash === "4, 3") el.remove();
  });
  clone.querySelectorAll('circle[r="3"][opacity]').forEach((el) => {
    if (parseFloat(el.getAttribute("opacity") ?? "0") < 1) el.remove();
  });

  clone.querySelectorAll('rect[data-canvas-background="true"]').forEach((el) => el.remove());
  clone.querySelectorAll('rect[fill="url(#grid-pattern)"]').forEach((el) => el.remove());
  clone.querySelectorAll('rect[data-grid-rect="true"]').forEach((el) => el.remove());

  clone.querySelectorAll("line").forEach((el) => {
    const dash = el.getAttribute("stroke-dasharray");
    if (dash && (dash.includes("8 5") || dash.includes("8, 5") || dash.replace(/[\s,]+/g, "") === "85")) {
      el.remove();
    }
    if (dash && (dash.includes("4 4") || dash.includes("4, 4") || dash.replace(/[\s,]+/g, "") === "44")) {
      el.remove();
    }
  });
}

// The generation rail is kept as a group, but its drawn rectangle and line are removed. With no people
// there is nothing to line up with, so the whole rail goes.
function stripGenerationRails(clone: SVGSVGElement, nodes: ExportNode[]): void {
  const hasPeople = nodes.some((n) => typeof n.x === "number" && !isNaN(n.x));
  const railGroups = clone.querySelectorAll('g[data-generation-rail="true"]');
  if (!hasPeople) {
    railGroups.forEach((g) => g.remove());
    return;
  }
  railGroups.forEach((railGroup) => {
    railGroup.querySelector("rect")?.remove();
    railGroup.querySelector("line")?.remove();
  });
}

// Measures the clone's bounds in the page, with a padding around them. Falls back to the computed frame
// when the bounds are too small or cannot be measured.
function measureExportViewBox(clone: SVGSVGElement, nodes: ExportNode[]): ViewBox {
  try {
    clone.style.position = "absolute";
    clone.style.visibility = "hidden";
    clone.style.pointerEvents = "none";
    document.body.appendChild(clone);
    const b = clone.getBBox();
    if (b.width < 10 || b.height < 10) return computeExportViewBox(nodes);
    const PAD = Math.max(16, Math.min(40, Math.min(b.width, b.height) * 0.15));
    return { x: b.x - PAD, y: b.y - PAD, w: b.width + PAD * 2, h: b.height + PAD * 2 };
  } catch {
    return computeExportViewBox(nodes);
  } finally {
    if (clone.parentNode) document.body.removeChild(clone);
    clone.removeAttribute("style");
  }
}

function addBackground(clone: SVGSVGElement, vb: ViewBox): void {
  const bg = document.createElementNS(SVG_NS, "rect");
  bg.setAttribute("x", String(vb.x));
  bg.setAttribute("y", String(vb.y));
  bg.setAttribute("width", String(vb.w));
  bg.setAttribute("height", String(vb.h));
  bg.setAttribute("fill", "#FFFFFF");
  clone.insertBefore(bg, clone.firstChild);
}

// Removes the page's mouse and touch handlers and the hover cursors, which mean nothing in a file.
function stripInteractionAttributes(clone: SVGSVGElement): void {
  for (const name of ["onmousemove", "onmouseup", "onmousedown", "ontouchstart", "ontouchmove", "ontouchend"]) {
    clone.removeAttribute(name);
  }
  clone.querySelectorAll("*").forEach((el) => {
    if (el instanceof SVGElement) {
      el.style.cursor = "";
      if (el.getAttribute("cursor") === "grab") el.removeAttribute("cursor");
    }
  });
}

// The app's monospace font stack is written for the page. The exported file gets plain "monospace".
function simplifyMonospaceFonts(clone: SVGSVGElement): void {
  clone.querySelectorAll("text").forEach((el) => {
    const style = el.getAttribute("style");
    if (style && style.includes("JetBrains Mono")) {
      el.setAttribute("style", style.replace(/JetBrains Mono,\s*monospace/g, "monospace"));
    }
  });
}

export function prepareSvgForExport(
  svgEl: SVGSVGElement | null,
  nodes: ExportNode[],
  options?: { transparentBg?: boolean }
): { clone: SVGSVGElement; vb: ViewBox } {
  if (!svgEl) throw new Error("No pedigree canvas SVG found on the page.");

  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  inlineComputedStyles(svgEl, clone);
  removeEditorOverlays(clone);
  stripGenerationRails(clone, nodes);

  const vb = measureExportViewBox(clone, nodes);
  clone.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  clone.setAttribute("width", String(vb.w));
  clone.setAttribute("height", String(vb.h));

  if (!options?.transparentBg) addBackground(clone, vb);
  stripInteractionAttributes(clone);
  simplifyMonospaceFonts(clone);
  return { clone, vb };
}
