import type { jsPDF } from "jspdf";

/**
 * jsPDF joins Arabic letters by itself but lays every line out left to right
 * unless told otherwise, which scrambles the punctuation of an Arabic sentence.
 * These wrappers tell it which way a line reads.
 */

const ARABIC_CHAR = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN_LETTER = /[A-Za-z\u00C0-\u024F]/;
const RIGHT_TO_LEFT = {
  isInputVisual: false,
  isOutputVisual: true,
  isInputRtl: true,
  isOutputRtl: false,
  isSymmetricSwapping: true,
};

export function hasArabic(text: string): boolean {
  return ARABIC_CHAR.test(text);
}

/** A line reads right to left when its first letter is Arabic. */
function startsArabic(text: string): boolean {
  const arabic = text.search(ARABIC_CHAR);
  const latin = text.search(LATIN_LETTER);
  return arabic >= 0 && (latin < 0 || arabic < latin);
}

/** `doc.text` with its left edge at `x`, for text that may be Arabic. */
export function drawText(doc: jsPDF, text: string, x: number, y: number, rtl = startsArabic(text)): void {
  doc.text(text, x, y, rtl ? RIGHT_TO_LEFT : undefined);
}

/** Draws wrapped lines `step` apart, all in the direction of the paragraph they came from. */
export function drawLines(doc: jsPDF, lines: string[], x: number, y: number, step: number): void {
  const rtl = startsArabic(lines.join(" "));
  lines.forEach((line, i) => drawText(doc, line, x, y + i * step, rtl));
}
