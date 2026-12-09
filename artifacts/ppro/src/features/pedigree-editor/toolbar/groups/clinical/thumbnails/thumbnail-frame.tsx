import type { ReactNode } from "react";

// Colours used by every template thumbnail. They follow the theme through CSS variables.
export const strokeNormal = "hsl(var(--foreground) / 0.55)";
export const strokeLineColor = "hsl(var(--foreground) / 0.4)";
export const fillCard = "hsl(var(--card))";
export const affectedStroke = "hsl(var(--primary))";
export const affectedFill = "hsl(var(--primary))";
export const carrierDotColor = "hsl(var(--primary))";

const commonSvgProps = {
  className: "w-28 h-[70px] text-foreground transition-all duration-300 drop-shadow-sm hover:drop-shadow-md",
  viewBox: "0 0 100 60",
  fill: "none",
};

// Soft drop shadow applied to the person and couple shapes in every thumbnail.
const shadowDef = (
  <defs>
    <filter id="thumb-shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="1.2" stdDeviation="0.8" floodColor="black" floodOpacity="0.15" />
    </filter>
  </defs>
);

/** The shared <svg> wrapper for a template thumbnail. `children` are the drawn shapes. */
export function ThumbnailFrame({ children }: { children: ReactNode }) {
  return (
    <svg {...commonSvgProps}>
      {shadowDef}
      {children}
    </svg>
  );
}
