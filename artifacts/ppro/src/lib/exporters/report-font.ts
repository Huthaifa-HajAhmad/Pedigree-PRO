import type { jsPDF } from "jspdf";
import { hasArabic } from "./arabic-text";

/**
 * The PDF exports are set in Cairo, which has both Arabic and Latin letters
 * (see `src/assets/fonts/README.md`). jsPDF's built-in Helvetica has no Arabic.
 */
export const REPORT_FONT = "Cairo";

export type FontWeight = "Regular" | "Bold";

export class ReportFontError extends Error {
  override name = "ReportFontError";
}

/** Cairo has no italic, so the italic styles use the upright files. */
const STYLES: Record<FontWeight, readonly string[]> = {
  Regular: ["normal", "italic"],
  Bold: ["bold", "bolditalic"],
};

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

const bundled = new Map<FontWeight, Promise<string>>();

/** Fetches a bundled font once, on the first export that needs it. */
function loadBundledFont(weight: FontWeight): Promise<string> {
  let file = bundled.get(weight);
  if (!file) {
    const asset =
      weight === "Bold" ? import("@/assets/fonts/Cairo-Bold.ttf?url") : import("@/assets/fonts/Cairo-Regular.ttf?url");
    file = asset
      .then(({ default: url }) => fetch(url))
      .then((res) => {
        if (!res.ok) throw new Error(`Report font request failed (${res.status})`);
        return res.arrayBuffer();
      })
      .then(toBase64)
      .catch((err: unknown) => {
        bundled.delete(weight);
        throw err;
      });
    bundled.set(weight, file);
  }
  return file;
}

/**
 * Registers Cairo on `doc` and returns the font family to draw with. If the files
 * can't be loaded, falls back to Helvetica, unless `content` (what the export will
 * print) has Arabic: Helvetica would turn it into garbage without any warning.
 */
export async function loadReportFont(
  doc: jsPDF,
  content: unknown,
  load: (weight: FontWeight) => Promise<string> = loadBundledFont,
): Promise<string> {
  try {
    for (const weight of ["Regular", "Bold"] as const) {
      const file = `Cairo-${weight}.ttf`;
      doc.addFileToVFS(file, await load(weight));
      for (const style of STYLES[weight]) doc.addFont(file, REPORT_FONT, style);
    }
    return REPORT_FONT;
  } catch {
    if (hasArabic(JSON.stringify(content))) {
      throw new ReportFontError(
        "The report font could not be loaded, and Arabic text cannot be printed without it. Reload the app and export again.",
      );
    }
    return "helvetica";
  }
}
