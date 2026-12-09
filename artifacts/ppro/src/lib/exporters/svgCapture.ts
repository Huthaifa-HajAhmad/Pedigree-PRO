import { prepareSvgForExport, type ViewBox } from "./svg-export-clone";
import type { ExportNode, ExportCanvas, ExportInfo } from "./types";
import { safeFilename, triggerDownload } from "./utils";

// The SVG of the pedigree on the page: the canvas itself, or the first SVG when the canvas is not tagged.
function canvasSvgElement(): Element | null {
  return document.querySelector('svg[data-canvas-svg="true"]') ?? document.querySelector("svg");
}

export async function capturePedigreeImage(nodes: ExportNode[]): Promise<{ dataUrl: string; vb: ViewBox }> {
  const svgEl = canvasSvgElement();
  const { clone, vb } = prepareSvgForExport(svgEl as SVGSVGElement, nodes);

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgString], { type: "image/svg+xml" });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  const DPI = 3;
  const dataUrl = await new Promise<string>((resolve, reject) => {
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = vb.w * DPI;
      canvas.height = vb.h * DPI;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("Canvas 2D context unavailable")); return; }
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => reject(new Error("Failed to render SVG to image"));
    img.src = url;
  });

  URL.revokeObjectURL(url);
  return { dataUrl, vb };
}

export async function exportSVG(
  info: ExportInfo,
  canvas: ExportCanvas,
  options?: { transparent?: boolean }
): Promise<void> {
  const svgEl = canvasSvgElement();
  if (!svgEl) {
    throw new Error("No pedigree canvas SVG element found on the page.");
  }
  const { clone } = prepareSvgForExport(svgEl as SVGSVGElement, canvas.nodes, { transparentBg: options?.transparent });
  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(clone);
  const blob = new Blob([svgString], { type: "image/svg+xml" });
  await triggerDownload(blob, `${safeFilename(info.title)}_pedigree.svg`);
}

export async function exportPNG(
  info: ExportInfo,
  canvas: ExportCanvas,
  options?: { transparent?: boolean }
): Promise<void> {
  const svgEl = canvasSvgElement();
  if (!svgEl) {
    throw new Error("No pedigree canvas SVG element found on the page.");
  }
  let svgBlobUrl: string | null = null;
  try {
    const { clone, vb } = prepareSvgForExport(svgEl as SVGSVGElement, canvas.nodes, { transparentBg: options?.transparent });
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(clone);
    const img = new Image();
    const blob = await new Promise<Blob>((resolve, reject) => {
      img.onload = () => {
        const scale = 4;
        const cvs = document.createElement("canvas");
        cvs.width = vb.w * scale;
        cvs.height = vb.h * scale;
        const ctx = cvs.getContext("2d");
        if (!ctx) { reject(new Error("Canvas 2D context unavailable")); return; }
        if (!options?.transparent) {
          ctx.fillStyle = "#f8f9fa";
          ctx.fillRect(0, 0, cvs.width, cvs.height);
        }
        ctx.drawImage(img, 0, 0, cvs.width, cvs.height);
        cvs.toBlob((b) => {
          if (b) resolve(b);
          else reject(new Error("Canvas toBlob returned null"));
        }, "image/png");
      };
      img.onerror = () => reject(new Error("Failed to render SVG to image"));
      const svgBlob = new Blob([svgString], { type: "image/svg+xml" });
      svgBlobUrl = URL.createObjectURL(svgBlob);
      img.src = svgBlobUrl;
    });
    await triggerDownload(blob, `${safeFilename(info.title)}_pedigree.png`);
  } finally {
    if (svgBlobUrl) URL.revokeObjectURL(svgBlobUrl);
  }
}
