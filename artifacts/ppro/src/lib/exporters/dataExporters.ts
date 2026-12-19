import { exportPedigreePpro } from "@workspace/api-client-react";
import { buildAdjacency, buildNodeMap } from "../layout-shared";
import { protectPpro } from "../ppro-password";
import { stripPlaceholders } from "../placeholderFilter";
import type { ExportCanvas, ExportInfo } from "./types";
import { safeFilename, triggerDownload } from "./utils";

export async function exportJSON(info: ExportInfo, canvas: ExportCanvas): Promise<void> {
  const filtered = stripPlaceholders(canvas.nodes, canvas.edges);
  const keptIds = new Set(filtered.nodes.map((n) => n.id));
  const filteredCanvas: ExportCanvas = {
    ...canvas,
    nodes: filtered.nodes,
    edges: filtered.edges,
    ...(canvas.annotations
      ? { annotations: canvas.annotations.filter((a) => !a.nodeId || keptIds.has(a.nodeId)) }
      : {}),
  };
  const payload = {
    format: "pedigree-pro-v1",
    exportedAt: new Date().toISOString(),
    pedigree: { title: info.title, patientId: info.patientId ?? null, notes: info.notes ?? null },
    canvas: filteredCanvas,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  await triggerDownload(blob, `${safeFilename(info.title)}.json`);
}

export async function exportPED(info: ExportInfo, canvas: ExportCanvas): Promise<void> {
  const filtered = stripPlaceholders(canvas.nodes, canvas.edges);
  const adj = buildAdjacency(filtered.nodes, filtered.edges);
  const nodeMap = buildNodeMap(filtered.nodes);
  // PED tools expect plain ASCII identifiers, unlike the file name.
  const famId =
    info.title
      .replace(/[^a-z0-9\-_. ]/gi, "_")
      .replace(/\s+/g, "_")
      .slice(0, 60) || "FAM1";

  // PED is tab/space delimited: an individual id containing whitespace would
  // silently shift every following column.
  const pedId = (id: string) => id.replace(/[\s\t\n\r]+/g, "_") || "0";

  const lines: string[] = [];
  for (const node of filtered.nodes) {
    const pIds = adj.parentsOf.get(node.id) ?? [];
    let fatherId = "0";
    let motherId = "0";
    for (const pId of pIds) {
      const parentNode = nodeMap.get(pId);
      if (parentNode) {
        if (parentNode.type === "male") {
          fatherId = pedId(parentNode.id);
        } else if (parentNode.type === "female") {
          motherId = pedId(parentNode.id);
        }
      }
    }

    // Pregnancy/SAB nodes are not individuals; PED has no representation for
    // them, so they degrade to "unknown sex" rather than being dropped.
    const sexCode = node.type === "male" ? "1" : node.type === "female" ? "2" : "0";
    const phenoCode = node.affected ? "2" : node.interview?.statusUnknown ? "0" : "1";

    lines.push(`${famId}\t${pedId(node.id)}\t${fatherId}\t${motherId}\t${sexCode}\t${phenoCode}`);
  }

  const content = lines.join("\n") + "\n";
  const blob = new Blob([content], { type: "text/plain" });
  await triggerDownload(blob, `${safeFilename(info.title)}.ped`);
}

/** Saves a .ppro file. With a password the file is encrypted; without one anyone can read it. */
export async function exportPPRO(
  pedigreeId: number,
  exporterKey: string,
  title: string,
  password?: string,
): Promise<void> {
  const pproJson = await exportPedigreePpro(pedigreeId, exporterKey);
  const blob = new Blob([password ? await protectPpro(pproJson, password) : pproJson], { type: "application/json" });
  await triggerDownload(blob, `${safeFilename(title)}.ppro`);
}
