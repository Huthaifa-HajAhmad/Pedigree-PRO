import type { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";

/** The reusable patterns the canvas fills with: the grid and the shading hatches. */
export function CanvasDefs({ config }: { config: ReturnType<typeof useCanvasConfig>["config"] }) {
  return (
    <defs>
      <pattern id="grid-pattern" width="40" height="40" patternUnits="userSpaceOnUse">
        {config.gridStyle === "dots" ? (
          <circle cx="0" cy="0" r="1.5" fill="currentColor" opacity={config.gridOpacity ?? 0.10} />
        ) : config.gridStyle === "crosses" ? (
          <path d="M -4 0 L 4 0 M 0 -4 L 0 4" fill="none" stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" opacity={config.gridOpacity ?? 0.10} />
        ) : (
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" opacity={config.gridOpacity ?? 0.10} />
        )}
      </pattern>
      <pattern id="shading-striped" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="8" stroke="currentColor" strokeWidth="2.2" />
      </pattern>
      <pattern id="shading-cross-hatched" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="8" stroke="currentColor" strokeWidth="1.8" />
        <line x1="0" y1="0" x2="8" y2="0" stroke="currentColor" strokeWidth="1.8" />
      </pattern>
      <pattern id="shading-dots" width="6" height="6" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="3" r="1.6" fill="currentColor" />
      </pattern>
    </defs>
  );
}
