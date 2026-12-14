import { computeLegendItems } from "./legend";
import type { ExportNode, ExportCanvas, ExportInfo } from "./types";
import { safeFilename, triggerDownload } from "./utils";
import { getNodeFeatures } from "@/features/pedigree-editor/utils/features";
import { getQuadrantsForStyle } from "@/features/pedigree-editor/utils/helpers";
import { formatAgeLabel } from "@/lib/ageFormatting";
import { parseGenotypeSegments } from "@/lib/genotypeFormatting";
import { stripPlaceholders } from "@/lib/placeholderFilter";

export async function exportPPTX(info: ExportInfo, canvas: ExportCanvas): Promise<void> {
  let PptxGenJs: typeof import("pptxgenjs").default;
  try {
    PptxGenJs = (await import("pptxgenjs")).default;
  } catch {
    throw new Error("PPTX export requires the pptxgenjs library. Run: pnpm add pptxgenjs");
  }

  const pptx = new PptxGenJs();
  pptx.layout = "LAYOUT_WIDE";
  const SW = 13.33;
  const SH = 7.5;

  pptx.author = "Pedigree PRO";
  pptx.company = "Pedigree PRO";
  pptx.subject = `Pedigree: ${info.title}`;
  pptx.title = info.title;

  const slide = pptx.addSlide();
  slide.background = { color: "FFFFFF" };

  slide.addText(`Family Pedigree Chart: ${info.title}`, {
    x: 0.6,
    y: 0.3,
    w: 8.0,
    h: 0.4,
    fontSize: 16,
    bold: true,
    color: "0F172A",
    fontFace: "Arial",
  });

  slide.addText(`Exported: ${new Date().toLocaleDateString()}`, {
    x: SW - 4.6,
    y: 0.3,
    w: 4.0,
    h: 0.4,
    fontSize: 9,
    color: "64748B",
    fontFace: "Arial",
    align: "right",
  });

  const filtered = stripPlaceholders(canvas.nodes, canvas.edges);
  const keptIds = new Set(filtered.nodes.map((n) => n.id));
  const exportCanvas: ExportCanvas = {
    ...canvas,
    nodes: filtered.nodes,
    edges: filtered.edges,
    ...(canvas.annotations
      ? { annotations: canvas.annotations.filter((a) => !a.nodeId || keptIds.has(a.nodeId)) }
      : {}),
  };

  const margin = 0.6;
  const dw = SW - 2 * margin;
  const dh = SH - 2 * margin - 0.8;

  const xs = exportCanvas.nodes.length > 0 ? exportCanvas.nodes.map((n) => n.x) : [0];
  const ys = exportCanvas.nodes.length > 0 ? exportCanvas.nodes.map((n) => n.y) : [0];
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const padX = 60;
  const padY = 60;
  const boxMinX = minX - padX;
  const boxMaxX = maxX + padX;
  const boxMinY = minY - padY;
  const boxMaxY = maxY + padY;

  const boxW = boxMaxX - boxMinX;
  const boxH = boxMaxY - boxMinY;

  const scale = Math.min(dw / boxW, dh / boxH);
  const nodeSize = Math.max(0.38, Math.min(44 * scale, 0.8));

  const nodePosMap = new Map<string, { px: number; py: number }>();
  for (const n of exportCanvas.nodes) {
    const px = margin + (dw - boxW * scale) / 2 + (n.x - boxMinX) * scale;
    const py = 0.8 + (dh - boxH * scale) / 2 + (n.y - boxMinY) * scale;
    nodePosMap.set(n.id, { px, py });

    const nodeS = n.stillbirth ? nodeSize * 0.65 : nodeSize;
    let shapeType = pptx.ShapeType.rect;
    let shapeOpts: any = {
      x: px - nodeS / 2,
      y: py - nodeS / 2,
      w: nodeS,
      h: nodeS,
      fill: { color: n.affected ? "0F172A" : "FFFFFF" },
      line: { color: "0F172A", width: 1.5 },
    };

    if (n.type === "female") {
      shapeType = pptx.ShapeType.ellipse;
    } else if (n.type === "unknown" || n.type === "pregnancy") {
      shapeType = pptx.ShapeType.diamond;
    } else if (n.type === "sab") {
      shapeType = pptx.ShapeType.triangle;
      shapeOpts.fill = { color: "64748B" };
      shapeOpts.line = { color: "64748B", width: 1 };
    }

    slide.addShape(shapeType, shapeOpts);

    // Adoption is indicated with square brackets around the symbol.
    if (n.adopted) {
      const bw = nodeS * 0.42;
      const bh = nodeS * 1.05;
      slide.addText("[", {
        x: px - nodeS / 2 - bw,
        y: py - bh / 2,
        w: bw,
        h: bh,
        fontSize: Math.max(8, nodeS * 22),
        color: "0F172A",
        fontFace: "Arial",
        align: "right",
        valign: "middle",
      });
      slide.addText("]", {
        x: px + nodeS / 2,
        y: py - bh / 2,
        w: bw,
        h: bh,
        fontSize: Math.max(8, nodeS * 22),
        color: "0F172A",
        fontFace: "Arial",
        align: "left",
        valign: "middle",
      });
    }

    if (n.insideText) {
      slide.addText(n.insideText, {
        x: px - nodeS / 2,
        y: py - nodeS / 2,
        w: nodeS,
        h: nodeS,
        fontSize: Math.max(6, nodeS * 14),
        bold: true,
        color: n.affected ? "FFFFFF" : "0F172A",
        fontFace: "Arial",
        align: "center",
        valign: "middle",
      });
    }

    if (n.carrier && !n.affected) {
      const dotSize = nodeS * 0.28;
      slide.addShape(pptx.ShapeType.ellipse, {
        x: px - dotSize / 2,
        y: py - dotSize / 2,
        w: dotSize,
        h: dotSize,
        fill: { color: "0D9488" },
        line: { color: "0D9488", width: 0 },
      });
    }

    if (n.deceased || n.stillbirth) {
      slide.addShape(pptx.ShapeType.line, {
        x: px - nodeS * 0.85,
        y: py,
        w: nodeS * 1.7,
        h: 0,
        rotate: -45,
        line: { color: "0F172A", width: 2 },
      });
    }

    if (n.stillbirth) {
      slide.addText("SB", {
        x: px + nodeS / 2,
        y: py + nodeS / 2 - 0.05,
        w: 0.2,
        h: 0.15,
        fontSize: 8,
        color: "0F172A",
        bold: true,
      });
    }

    if (n.proband) {
      slide.addShape(pptx.ShapeType.line, {
        x: px - nodeS * 1.203,
        y: py + nodeS * 0.85,
        w: nodeS * 0.707,
        h: 0,
        rotate: -45,
        line: { color: "0F172A", width: 2, endArrowType: "triangle" },
      });
    }

    const runs: Array<{ text: string; options?: { italic?: boolean; bold?: boolean; breakLine?: boolean } }> = [];
    if (n.interview?.statusUnknown && !n.affected) {
      runs.push({ text: "?", options: { bold: true, breakLine: true } });
    }
    if (n.label) runs.push({ text: n.label, options: { breakLine: true } });
    const formattedAge = formatAgeLabel(n.age);
    if (formattedAge) {
      runs.push({ text: formattedAge, options: { breakLine: true } });
    }
    const features = getNodeFeatures(n);
    for (const f of features.slice(0, 3)) {
      runs.push({ text: f.text, options: { breakLine: true } });
    }
    if (features.length > 3) {
      runs.push({ text: `+${features.length - 3} more`, options: { breakLine: true } });
    }
    const genotypes = [n.genotype, n.genotype2, ...(n.additionalGenotypes ?? [])].filter(
      (g): g is string => typeof g === "string" && g.trim() !== "",
    );
    // Only written gene names are italicised; allele and chromosome symbols stay upright.
    if (genotypes.length > 0) {
      const segments = parseGenotypeSegments(genotypes.join("  "));
      segments.forEach((seg, idx) => {
        const isLastSegment = idx === segments.length - 1;
        runs.push({
          text: seg.text,
          options: {
            italic: seg.italic,
            ...(isLastSegment ? { breakLine: true } : {}),
          },
        });
      });
    }

    if (runs.length > 0) {
      runs[runs.length - 1]!.options!.breakLine = false;
      slide.addText(runs, {
        x: px - 1.0,
        y: py + nodeSize / 2 + 0.05,
        w: 2.0,
        h: 0.8,
        fontSize: 7.5,
        color: "334155",
        fontFace: "Arial",
        align: "center",
        valign: "top",
      });
    }
  }

  const coupleEdges = exportCanvas.edges.filter(
    (e) => e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated",
  );
  for (const edge of coupleEdges) {
    const p1 = nodePosMap.get(edge.sourceId);
    const p2 = nodePosMap.get(edge.targetId);
    if (!p1 || !p2) continue;

    const left = p1.px < p2.px ? p1 : p2;
    const right = p1.px < p2.px ? p2 : p1;

    const xStart = left.px + nodeSize / 2;
    const xEnd = right.px - nodeSize / 2;
    const y = left.py;

    slide.addShape(pptx.ShapeType.line, {
      x: xStart,
      y: y,
      w: xEnd - xStart,
      h: 0,
      line: { color: "0F172A", width: edge.type === "consanguinity" ? 2.5 : 1.5 },
    });

    if (edge.type === "divorced" || edge.type === "separated") {
      const midX = (xStart + xEnd) / 2;
      slide.addShape(pptx.ShapeType.line, {
        x: midX - 0.09,
        y: y,
        w: 0.18,
        h: 0,
        rotate: -63,
        line: { color: "0F172A", width: 1.5 },
      });
      if (edge.type === "divorced") {
        slide.addShape(pptx.ShapeType.line, {
          x: midX - 0.05,
          y: y,
          w: 0.18,
          h: 0,
          rotate: -63,
          line: { color: "0F172A", width: 1.5 },
        });
      }
    }
  }

  const childEdges = exportCanvas.edges.filter((e) => e.type === "parent-child");
  const parentPairMap = new Map<string, string[]>();
  for (const n of exportCanvas.nodes) {
    const parents = childEdges
      .filter((e) => e.targetId === n.id)
      .map((e) => e.sourceId)
      .sort();
    if (parents.length > 0) {
      const key = parents.join(",");
      if (!parentPairMap.has(key)) parentPairMap.set(key, []);
      parentPairMap.get(key)!.push(n.id);
    }
  }

  for (const [parentKey, childrenIds] of parentPairMap.entries()) {
    const parentIds = parentKey.split(",");
    const children = childrenIds
      .map((id) => {
        const n = exportCanvas.nodes.find((node) => node.id === id);
        const pos = nodePosMap.get(id);
        return n && pos ? { node: n, ...pos } : null;
      })
      .filter(Boolean) as { node: ExportNode; px: number; py: number }[];

    if (children.length === 0) continue;

    let mx: number | null = null;
    let my = 0;

    if (parentIds.length === 2) {
      const p1 = nodePosMap.get(parentIds[0]!);
      const p2 = nodePosMap.get(parentIds[1]!);
      if (p1 && p2) {
        mx = (p1.px + p2.px) / 2;
        my = p1.py;
      } else if (p1) {
        mx = p1.px;
        my = p1.py + nodeSize / 2;
      }
    } else if (parentIds.length === 1) {
      const p1 = nodePosMap.get(parentIds[0]!);
      if (p1) {
        mx = p1.px;
        my = p1.py + nodeSize / 2;
      }
    }

    // `mx` can legitimately be 0 (a node at the left edge of the plot area), so
    // only skip when it was never resolved.
    if (mx === null) continue;

    const cy = children[0]!.py;
    const midY = my + (cy - nodeSize / 2 - my) / 2;

    slide.addShape(pptx.ShapeType.line, {
      x: mx,
      y: my,
      w: 0,
      h: midY - my,
      line: { color: "0F172A", width: 1.5 },
    });

    const cxList = children.map((c) => c.px);
    const minCX = Math.min(...cxList);
    const maxCX = Math.max(...cxList);

    slide.addShape(pptx.ShapeType.line, {
      x: minCX,
      y: midY,
      w: maxCX - minCX,
      h: 0,
      line: { color: "0F172A", width: 1.5 },
    });

    for (const c of children) {
      slide.addShape(pptx.ShapeType.line, {
        x: c.px,
        y: midY,
        w: 0,
        h: c.py - nodeSize / 2 - midY,
        line: { color: "0F172A", width: 1.5 },
      });
    }
  }

  const legY = SH - 0.7;
  const legW = 1.3;
  const legendItems = computeLegendItems(exportCanvas);

  legendItems.forEach((item, i) => {
    const lx = 0.6 + i * legW;
    const ly = legY + 0.15;
    const lSize = 0.2;

    let shapeType = pptx.ShapeType.rect;
    let shapeOpts: any = {
      x: lx,
      y: ly - lSize / 2,
      w: lSize,
      h: lSize,
      fill: { color: "FFFFFF" },
      line: { color: "0F172A", width: 1 },
    };

    if (item.shape === "circle") {
      shapeType = pptx.ShapeType.ellipse;
    } else if (item.shape === "diamond" || item.shape === "pregnancy") {
      shapeType = pptx.ShapeType.diamond;
    } else if (item.shape === "sab") {
      shapeType = pptx.ShapeType.triangle;
      shapeOpts.fill = { color: "64748B" };
      shapeOpts.line = { color: "64748B", width: 1 };
    } else if (item.shape === "filled") {
      shapeOpts.fill = { color: "0F172A" };
    } else if (item.shape === "question") {
      slide.addShape(pptx.ShapeType.ellipse, {
        x: lx + lSize * 0.15,
        y: ly - lSize * 0.45,
        w: lSize * 0.7,
        h: lSize * 0.7,
        fill: { color: "FFFFFF" },
        line: { color: "0F172A", width: 1 },
      });
      slide.addText("?", {
        x: lx,
        y: ly + lSize * 0.1,
        w: lSize,
        h: lSize * 0.5,
        fontSize: 7,
        bold: true,
        color: "0F172A",
        fontFace: "Arial",
        align: "center",
        valign: "middle",
      });
    } else if (item.shape === "carrier") {
      slide.addShape(pptx.ShapeType.ellipse, {
        x: lx,
        y: ly - lSize / 2,
        w: lSize,
        h: lSize,
        fill: { color: "FFFFFF" },
        line: { color: "0F172A", width: 1 },
      });
      const dotSize = lSize * 0.3;
      slide.addShape(pptx.ShapeType.ellipse, {
        x: lx + lSize / 2 - dotSize / 2,
        y: ly - dotSize / 2,
        w: dotSize,
        h: dotSize,
        fill: { color: "0D9488" },
        line: { color: "0D9488", width: 0 },
      });
    } else if (item.shape === "slash") {
      slide.addShape(pptx.ShapeType.rect, {
        x: lx,
        y: ly - lSize / 2,
        w: lSize,
        h: lSize,
        fill: { color: "FFFFFF" },
        line: { color: "0F172A", width: 1 },
      });
      slide.addShape(pptx.ShapeType.line, {
        x: lx + lSize / 2 - (lSize + 0.1) * 0.707,
        y: ly,
        w: (lSize + 0.1) * 1.414,
        h: 0,
        rotate: -45,
        line: { color: "0F172A", width: 1.5 },
      });
    } else if (item.shape === "arrow") {
      slide.addShape(pptx.ShapeType.line, {
        x: lx - 0.05 - 0.25 * lSize,
        y: ly - 0.1 * lSize,
        w: 1.7 * lSize,
        h: 0,
        rotate: -45,
        line: { color: "0F172A", width: 1.5, endArrowType: "triangle" },
      });
    } else if (item.shape.startsWith("shading-")) {
      const style = item.shape.replace("shading-", "");
      slide.addShape(pptx.ShapeType.ellipse, {
        x: lx,
        y: ly - lSize / 2,
        w: lSize,
        h: lSize,
        fill: { color: "FFFFFF" },
        line: { color: "0F172A", width: 1 },
      });

      if (style === "solid") {
        slide.addShape(pptx.ShapeType.ellipse, {
          x: lx,
          y: ly - lSize / 2,
          w: lSize,
          h: lSize,
          fill: { color: "64748B" },
          line: { color: "64748B", width: 0 },
        });
      } else if (
        style &&
        (style === "left-half" ||
          style === "right-half" ||
          style === "top-half" ||
          style === "bottom-half" ||
          style === "quadrant" ||
          style.startsWith("q"))
      ) {
        const [q1, q2, q3, q4] = getQuadrantsForStyle(style);
        if (q1) {
          slide.addShape(pptx.ShapeType.rect, {
            x: lx + lSize / 2,
            y: ly - lSize / 2,
            w: lSize / 2,
            h: lSize / 2,
            fill: { color: "64748B" },
            line: { color: "64748B", width: 0 },
          });
        }
        if (q2) {
          slide.addShape(pptx.ShapeType.rect, {
            x: lx,
            y: ly - lSize / 2,
            w: lSize / 2,
            h: lSize / 2,
            fill: { color: "64748B" },
            line: { color: "64748B", width: 0 },
          });
        }
        if (q3) {
          slide.addShape(pptx.ShapeType.rect, {
            x: lx,
            y: ly,
            w: lSize / 2,
            h: lSize / 2,
            fill: { color: "64748B" },
            line: { color: "64748B", width: 0 },
          });
        }
        if (q4) {
          slide.addShape(pptx.ShapeType.rect, {
            x: lx + lSize / 2,
            y: ly,
            w: lSize / 2,
            h: lSize / 2,
            fill: { color: "64748B" },
            line: { color: "64748B", width: 0 },
          });
        }
        slide.addShape(pptx.ShapeType.ellipse, {
          x: lx,
          y: ly - lSize / 2,
          w: lSize,
          h: lSize,
          fill: { color: "transparent" },
          line: { color: "0F172A", width: 1 },
        });
      } else if (style === "striped") {
        slide.addShape(pptx.ShapeType.line, {
          x: lx + 0.05,
          y: ly,
          w: lSize - 0.1,
          h: 0,
          line: { color: "64748B", width: 1.5 },
          rotate: 45,
        });
      } else if (style === "cross-hatched") {
        slide.addShape(pptx.ShapeType.line, {
          x: lx + 0.05,
          y: ly,
          w: lSize - 0.1,
          h: 0,
          line: { color: "64748B", width: 1.2 },
          rotate: 45,
        });
        slide.addShape(pptx.ShapeType.line, {
          x: lx + 0.05,
          y: ly,
          w: lSize - 0.1,
          h: 0,
          line: { color: "64748B", width: 1.2 },
          rotate: -45,
        });
      } else if (style === "dots") {
        slide.addShape(pptx.ShapeType.ellipse, {
          x: lx + lSize / 2 - 0.03,
          y: ly - 0.03,
          w: 0.06,
          h: 0.06,
          fill: { color: "64748B" },
          line: { color: "64748B", width: 0 },
        });
      }
    } else if (item.shape === "dbl-line") {
      slide.addShape(pptx.ShapeType.line, {
        x: lx,
        y: ly - 0.03,
        w: lSize,
        h: 0,
        line: { color: "0F172A", width: 1 },
      });
      slide.addShape(pptx.ShapeType.line, {
        x: lx,
        y: ly + 0.03,
        w: lSize,
        h: 0,
        line: { color: "0F172A", width: 1 },
      });
    }

    if (
      item.shape !== "carrier" &&
      item.shape !== "slash" &&
      item.shape !== "arrow" &&
      item.shape !== "dbl-line" &&
      item.shape !== "question"
    ) {
      slide.addShape(shapeType, shapeOpts);
    }

    // Pregnancy carries a "P" inside the diamond, matching the canvas and legend panel.
    if (item.shape === "pregnancy") {
      slide.addText("P", {
        x: lx,
        y: ly - lSize / 2,
        w: lSize,
        h: lSize,
        fontSize: 7,
        bold: true,
        color: "0F172A",
        fontFace: "Arial",
        align: "center",
        valign: "middle",
      });
    }

    slide.addText(item.label, {
      x: lx + lSize + 0.06,
      y: ly - 0.12,
      w: legW - lSize - 0.08,
      h: 0.3,
      fontSize: 8,
      color: "475569",
      fontFace: "Arial",
      align: "left",
      valign: "middle",
    });
  });

  // Canvas annotations (free-floating annotations have no anchor and are skipped)
  for (const ann of exportCanvas.annotations ?? []) {
    const pos = ann.nodeId ? nodePosMap.get(ann.nodeId) : undefined;
    const annText = (ann.text ?? "").trim();
    if (!pos || !annText) continue;

    const offset = nodeSize / 2 + 0.12;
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

    slide.addText(annText, {
      x: ax,
      y: ay,
      w: aw,
      h: 0.3,
      fontSize: Math.max(6, Math.min(12, (ann.fontSize || 10) * 0.7)),
      color: (ann.color || "#475569").replace("#", ""),
      fontFace: "Arial",
      align,
      valign: "middle",
    });
  }

  const blob = (await pptx.write({ outputType: "blob" })) as Blob;
  await triggerDownload(blob, `${safeFilename(info.title)}.pptx`);
}
