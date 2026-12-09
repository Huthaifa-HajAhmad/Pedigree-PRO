import { SLIDE_WIDTH, type PptxSlide } from "./slide-frame";

// The title and the export date across the top of the slide.
export function addTitleBlock(slide: PptxSlide, title: string): void {
  slide.addText(`Family Pedigree Chart: ${title}`, {
    x: 0.6,
    y: 0.3,
    w: 8.0,
    h: 0.4,
    fontSize: 16,
    bold: true,
    color: "0F172A",
    fontFace: "Arial"
  });

  slide.addText(`Exported: ${new Date().toLocaleDateString()}`, {
    x: SLIDE_WIDTH - 4.6,
    y: 0.3,
    w: 4.0,
    h: 0.4,
    fontSize: 9,
    color: "64748B",
    fontFace: "Arial",
    align: "right"
  });
}
