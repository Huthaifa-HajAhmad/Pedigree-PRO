import { useId } from "react";
import { shapeSymbol } from "./ShapeSymbols";
import { ShadingSymbol } from "./ShadingSymbol";

/**
 * The icon for one legend entry. The publication version uses a fixed palette
 * so it reads the same on a white page.
 */
export function LegendSymbol({ k, isPublication }: { k: string; isPublication?: boolean }) {
  // The icon must not depend on <defs> inside the canvas SVG, so the shading patterns get their own id prefix.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const colors = {
    G: isPublication ? "#0284c7" : "hsl(var(--primary))",
    W: isPublication ? "#1e293b" : "hsl(var(--foreground) / 0.6)",
    fillCol: isPublication ? "#1e293b" : "hsl(var(--foreground))",
  };
  if (k.startsWith("shading-")) {
    return <ShadingSymbol k={k} uid={uid} color={colors.W} fillCol={colors.fillCol} />;
  }
  return shapeSymbol(k, colors);
}
