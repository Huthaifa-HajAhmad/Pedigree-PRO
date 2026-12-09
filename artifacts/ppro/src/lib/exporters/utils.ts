import type { ExportNode, ExportEdge } from "./types";

export function safeFilename(title: string): string {
  return title.replace(/[^a-z0-9\-_. ]/gi, "_").replace(/\s+/g, "_").slice(0, 60);
}

export function browserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }, 5000);
}

export async function triggerDownload(blob: Blob, filename: string): Promise<void> {
  if (typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)) {
    try {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const ext = filename.split(".").pop() || "";
      const path = await save({
        defaultPath: filename,
        filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : undefined,
      });
      if (!path) return; // user cancelled

      const { writeTextFile, writeFile } = await import("@tauri-apps/plugin-fs");
      const isText = blob.type.startsWith("text/") || blob.type === "application/json" || blob.type === "image/svg+xml";

      if (isText) {
        const text = await blob.text();
        await writeTextFile(path, text);
      } else {
        const buffer = await blob.arrayBuffer();
        await writeFile(path, new Uint8Array(buffer));
      }
    } catch (err) {
      console.error("Tauri save failed:", err);
      browserDownload(blob, filename);
    }
  } else {
    browserDownload(blob, filename);
  }
}

export function computeGenerations(nodes: ExportNode[], edges: ExportEdge[]): Map<string, number> {
  const children = new Map(nodes.map(n => [n.id, [] as string[]]));
  const pendingParents = new Map(nodes.map(n => [n.id, 0]));
  for (const edge of edges) {
    if (edge.type !== "parent-child") continue;
    const family = children.get(edge.sourceId);
    const count = pendingParents.get(edge.targetId);
    // A link to a person who is no longer in the pedigree is stale; ignore it.
    if (!family || count === undefined) continue;
    family.push(edge.targetId);
    pendingParents.set(edge.targetId, count + 1);
  }
  const ready = nodes.filter(n => pendingParents.get(n.id) === 0).map(n => n.id);
  const gen = new Map(ready.map(id => [id, 1]));
  for (let i = 0; i < ready.length; i++) {
    const id = ready[i]!;
    const next = gen.get(id)! + 1;
    for (const child of children.get(id)!) {
      gen.set(child, Math.max(next, gen.get(child) ?? 1));
      const remaining = pendingParents.get(child)! - 1;
      pendingParents.set(child, remaining);
      if (remaining === 0) ready.push(child);
    }
  }
  if (ready.length !== nodes.length) throw new Error("Cannot number generations with circular ancestry.");
  return gen;
}

export const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
export const toRoman = (n: number): string => ROMAN[n - 1] ?? `G${n}`;
