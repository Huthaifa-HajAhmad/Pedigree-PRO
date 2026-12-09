export const LEGEND_H = 13;

export interface PageLayout {
  PW: number;
  PH: number;
  M: number;
  CW: number;
  legendY: number;
}

// Page size and margins for an A4 sheet in portrait or landscape.
export function pageLayout(usePortrait: boolean): PageLayout {
  const PW = usePortrait ? 210 : 297;
  const PH = usePortrait ? 297 : 210;
  const M = 12;
  return { PW, PH, M, CW: PW - 2 * M, legendY: PH - LEGEND_H - 10 };
}
