import { ArrowLeftRight, Check, RotateCcw } from "lucide-react";
import React, { useId, useState } from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { getQuadrantsForStyle } from "@/features/pedigree-editor/utils/helpers";

export interface ClinicalSwatch {
  hex: string;
  name: string;
  lightText?: boolean;
}

export const VIVID_CLINICAL_SWATCHES: readonly ClinicalSwatch[] = [
  { hex: "#e11d48", name: "Crimson", lightText: true },
  { hex: "#d97706", name: "Amber", lightText: true },
  { hex: "#059669", name: "Emerald", lightText: true },
  { hex: "#2563eb", name: "Cobalt", lightText: true },
  { hex: "#7c3aed", name: "Violet", lightText: true },
  { hex: "#db2777", name: "Rose", lightText: true },
  { hex: "#475569", name: "Slate", lightText: true },
];

export const PASTEL_CLINICAL_SWATCHES: readonly ClinicalSwatch[] = [
  { hex: "#ffb3b3", name: "Soft Coral" },
  { hex: "#ffd9b3", name: "Peach" },
  { hex: "#ffffb3", name: "Butter" },
  { hex: "#c1f0c1", name: "Mint" },
  { hex: "#b3d9ff", name: "Sky" },
  { hex: "#d9b3ff", name: "Lavender" },
  { hex: "#ffb3d9", name: "Blush" },
  { hex: "#e2e8f0", name: "Cool Gray" },
];

const ALL_PRESET_HEXES = new Set([
  ...VIVID_CLINICAL_SWATCHES.map((s) => s.hex.toLowerCase()),
  ...PASTEL_CLINICAL_SWATCHES.map((s) => s.hex.toLowerCase()),
]);

const SPLIT_STYLES = new Set(["left-half", "right-half", "top-half", "bottom-half"]);

type ShadingOptionValue =
  | "none"
  | "solid"
  | "striped"
  | "cross-hatched"
  | "dots"
  | "left-half"
  | "right-half"
  | "top-half"
  | "bottom-half"
  | "quadrant";

const FILL_OPTIONS: readonly { value: ShadingOptionValue; label: string }[] = [
  { value: "none", label: "None" },
  { value: "solid", label: "Solid" },
  { value: "striped", label: "Striped" },
  { value: "cross-hatched", label: "Crossed" },
  { value: "dots", label: "Dotted" },
];

const SPLIT_OPTIONS: readonly { value: ShadingOptionValue; label: string }[] = [
  { value: "left-half", label: "Left ½" },
  { value: "right-half", label: "Right ½" },
  { value: "top-half", label: "Top ½" },
  { value: "bottom-half", label: "Bottom ½" },
  { value: "quadrant", label: "Quads" },
];

const QUADS = [
  { id: "q2" as const, short: "Q2", label: "Q2 · Top-Left", colorField: "colorQ2" as const },
  { id: "q1" as const, short: "Q1", label: "Q1 · Top-Right", colorField: "colorQ1" as const },
  { id: "q3" as const, short: "Q3", label: "Q3 · Bottom-Left", colorField: "colorQ3" as const },
  { id: "q4" as const, short: "Q4", label: "Q4 · Bottom-Right", colorField: "colorQ4" as const },
];

function isHexLight(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62;
}

function getShadingSummary(style: string): string {
  switch (style) {
    case "none":
      return "Unaffected · Hollow";
    case "solid":
      return "Solid Fill";
    case "striped":
      return "Diagonal Stripes";
    case "cross-hatched":
      return "Cross-Hatched";
    case "dots":
      return "Dotted Pattern";
    case "left-half":
      return "Left Half Split";
    case "right-half":
      return "Right Half Split";
    case "top-half":
      return "Top Half Split";
    case "bottom-half":
      return "Bottom Half Split";
    default: {
      const [q1, q2, q3, q4] = getQuadrantsForStyle(style);
      const count = [q1, q2, q3, q4].filter(Boolean).length;
      return `Quadrants (${count}/4)`;
    }
  }
}

function NodeShapeOutline({
  type,
  r,
  fill,
  stroke,
  strokeWidth,
}: {
  type: PedigreeNode["type"];
  r: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
}) {
  if (type === "male") {
    return <rect x={-r} y={-r} width={r * 2} height={r * 2} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
  }
  if (type === "female") {
    return <circle cx={0} cy={0} r={r} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
  }
  if (type === "sab") {
    return <polygon points={`0,${-r} ${-r},${r} ${r},${r}`} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
  }
  return <polygon points={`0,${-r} ${r},0 0,${r} ${-r},0`} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
}

function MiniShadingGlyph({
  type,
  style,
  color,
  color2,
  colorQ1,
  colorQ2,
  colorQ3,
  colorQ4,
  carrier,
  deceased,
  size = 18,
  prefixId,
}: {
  type: PedigreeNode["type"];
  style: string;
  color?: string;
  color2?: string;
  colorQ1?: string;
  colorQ2?: string;
  colorQ3?: string;
  colorQ4?: string;
  carrier?: boolean;
  deceased?: boolean;
  size?: number;
  prefixId: string;
}) {
  const r = 7;
  const ink = color || "hsl(var(--foreground))";
  const clipId = `${prefixId}-clip`;
  const patId = `${prefixId}-pat`;
  const [q1, q2, q3, q4] = getQuadrantsForStyle(style);

  const isSplitOrQuad =
    style !== "none" && style !== "solid" && style !== "striped" && style !== "cross-hatched" && style !== "dots";
  const baseFill =
    style === "solid"
      ? ink
      : style === "striped" || style === "cross-hatched" || style === "dots"
        ? `url(#${patId})`
        : isSplitOrQuad && color2
          ? color2
          : "hsl(var(--card))";

  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="-10 -10 20 20" className="shrink-0 overflow-visible">
      <defs>
        <clipPath id={clipId}>
          {type === "male" ? (
            <rect x={-r} y={-r} width={r * 2} height={r * 2} />
          ) : type === "female" ? (
            <circle cx={0} cy={0} r={r} />
          ) : type === "sab" ? (
            <polygon points={`0,${-r} ${-r},${r} ${r},${r}`} />
          ) : (
            <polygon points={`0,${-r} ${r},0 0,${r} ${-r},0`} />
          )}
        </clipPath>
        {style === "striped" && (
          <pattern id={patId} width="4" height="4" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <rect width="4" height="4" fill="hsl(var(--card))" />
            <line x1="0" y1="0" x2="0" y2="4" stroke={ink} strokeWidth="1.6" />
          </pattern>
        )}
        {style === "cross-hatched" && (
          <pattern id={patId} width="4.5" height="4.5" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <rect width="4.5" height="4.5" fill="hsl(var(--card))" />
            <line x1="0" y1="0" x2="0" y2="4.5" stroke={ink} strokeWidth="1.3" />
            <line x1="0" y1="0" x2="4.5" y2="0" stroke={ink} strokeWidth="1.3" />
          </pattern>
        )}
        {style === "dots" && (
          <pattern id={patId} width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="4" height="4" fill="hsl(var(--card))" />
            <circle cx="2" cy="2" r="1.05" fill={ink} />
          </pattern>
        )}
      </defs>

      <NodeShapeOutline type={type} r={r} fill={baseFill} stroke="none" strokeWidth={0} />

      {isSplitOrQuad && (
        <g clipPath={`url(#${clipId})`}>
          {q2 && <rect x={-r} y={-r} width={r} height={r} fill={colorQ2 || ink} />}
          {q1 && <rect x={0} y={-r} width={r} height={r} fill={colorQ1 || ink} />}
          {q3 && <rect x={-r} y={0} width={r} height={r} fill={colorQ3 || ink} />}
          {q4 && <rect x={0} y={0} width={r} height={r} fill={colorQ4 || ink} />}
        </g>
      )}

      <NodeShapeOutline type={type} r={r} fill="none" stroke="hsl(var(--foreground) / 0.8)" strokeWidth={1.35} />

      {carrier && style === "none" && <circle cx={0} cy={0} r={2.2} fill="hsl(var(--foreground))" />}
      {type === "pregnancy" && (
        <text
          x={0}
          y={0.4}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={6.5}
          fontWeight={700}
          fill={style === "solid" && !isHexLight(color || "#000000") ? "#ffffff" : "hsl(var(--foreground))"}
        >
          P
        </text>
      )}
      {deceased && (
        <line
          x1={-r - 1.5}
          y1={r + 1.5}
          x2={r + 1.5}
          y2={-r - 1.5}
          stroke="hsl(var(--foreground) / 0.85)"
          strokeWidth={1.35}
        />
      )}
    </svg>
  );
}

export function NodeAppearanceSection({
  singleSelected,
  onUpdateSelectedNode,
}: {
  singleSelected: PedigreeNode;
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
}) {
  const uid = useId();
  const [splitTarget, setSplitTarget] = useState<"primary" | "secondary">("primary");
  const [selectedQuad, setSelectedQuad] = useState<"q1" | "q2" | "q3" | "q4">("q1");

  const effectiveStyle = singleSelected.shading || (singleSelected.affected ? "solid" : "none");
  const isSplitMode = SPLIT_STYLES.has(effectiveStyle);
  const isQuadMode = effectiveStyle === "quadrant" || effectiveStyle.startsWith("q") || effectiveStyle.includes(",");
  const activeOptionValue: ShadingOptionValue = isQuadMode ? "quadrant" : (effectiveStyle as ShadingOptionValue);

  const [q1, q2, q3, q4] = getQuadrantsForStyle(effectiveStyle);
  const quadStateMap = { q1, q2, q3, q4 };
  const activeQuadMeta = QUADS.find((q) => q.id === selectedQuad) ?? QUADS[1]!;

  const hasAnyCustomization = Boolean(
    singleSelected.color ||
    singleSelected.color2 ||
    singleSelected.colorQ1 ||
    singleSelected.colorQ2 ||
    singleSelected.colorQ3 ||
    singleSelected.colorQ4 ||
    effectiveStyle !== "none",
  );

  // Determine which color property the unified palette currently edits
  const activeColorValue: string | undefined = isQuadMode
    ? singleSelected[activeQuadMeta.colorField]
    : isSplitMode && splitTarget === "secondary"
      ? singleSelected.color2
      : singleSelected.color;

  const isCustomHex = Boolean(activeColorValue) && !ALL_PRESET_HEXES.has(activeColorValue!.toLowerCase());

  const handleSelectShading = (value: ShadingOptionValue) => {
    if (value === "none") {
      onUpdateSelectedNode({
        shading: undefined,
        affected: false,
        color2: undefined,
        colorQ1: undefined,
        colorQ2: undefined,
        colorQ3: undefined,
        colorQ4: undefined,
      });
      return;
    }
    if (value === "solid") {
      onUpdateSelectedNode({
        shading: undefined,
        affected: true,
        color2: undefined,
      });
      return;
    }
    if (value === "striped" || value === "cross-hatched" || value === "dots") {
      onUpdateSelectedNode({
        shading: value,
        affected: true,
        color2: undefined,
      });
      return;
    }
    if (value === "quadrant") {
      onUpdateSelectedNode({
        shading: isQuadMode ? effectiveStyle : "q1",
        affected: true,
        color2: undefined,
      });
      return;
    }
    // Split half modes
    setSplitTarget("primary");
    onUpdateSelectedNode({
      shading: value,
      affected: true,
    });
  };

  const handleApplyColor = (hex: string | undefined) => {
    if (isQuadMode) {
      const updates: Partial<PedigreeNode> = { [activeQuadMeta.colorField]: hex };
      // If applying a color to an unshaded quadrant, turn that quadrant on automatically
      if (hex && !quadStateMap[selectedQuad]) {
        const nextActive: string[] = [];
        if (selectedQuad === "q1" || q1) nextActive.push("q1");
        if (selectedQuad === "q2" || q2) nextActive.push("q2");
        if (selectedQuad === "q3" || q3) nextActive.push("q3");
        if (selectedQuad === "q4" || q4) nextActive.push("q4");
        updates.shading = nextActive.length === 4 ? "q1,q2,q3,q4" : nextActive.join(",");
        updates.affected = true;
      }
      onUpdateSelectedNode(updates);
      return;
    }

    if (isSplitMode && splitTarget === "secondary") {
      onUpdateSelectedNode({ color2: hex });
      return;
    }

    // Applying a fill color to an unaffected node activates solid fill so feedback is immediate
    if (hex && effectiveStyle === "none") {
      onUpdateSelectedNode({ color: hex, affected: true, carrier: false });
      return;
    }
    onUpdateSelectedNode({ color: hex });
  };

  const handleToggleQuadrant = (quadId: "q1" | "q2" | "q3" | "q4", forceEnable?: boolean) => {
    const nextVal = forceEnable !== undefined ? forceEnable : !quadStateMap[quadId];
    const active: string[] = [];
    if (quadId === "q1" ? nextVal : q1) active.push("q1");
    if (quadId === "q2" ? nextVal : q2) active.push("q2");
    if (quadId === "q3" ? nextVal : q3) active.push("q3");
    if (quadId === "q4" ? nextVal : q4) active.push("q4");

    onUpdateSelectedNode({
      shading: active.length === 0 ? undefined : active.join(","),
      affected: active.length > 0,
    });
  };

  const handleSwapSplitColors = () => {
    onUpdateSelectedNode({
      color: singleSelected.color2,
      color2: singleSelected.color,
    });
  };

  const handleResetAppearance = () => {
    onUpdateSelectedNode({
      color: undefined,
      color2: undefined,
      colorQ1: undefined,
      colorQ2: undefined,
      colorQ3: undefined,
      colorQ4: undefined,
      shading: undefined,
      affected: false,
    });
  };

  const paletteTitle = isQuadMode
    ? `${activeQuadMeta.short} Color`
    : isSplitMode
      ? splitTarget === "primary"
        ? "Shaded Half Color"
        : "Other Half Color"
      : "Fill Color";

  return (
    <div className="space-y-3" data-testid="node-appearance-section">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground uppercase tracking-wider">Appearance & Shading</span>
        {hasAnyCustomization && (
          <button
            type="button"
            onClick={handleResetAppearance}
            data-testid="button-reset-appearance"
            className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground hover:text-foreground transition-colors duration-150 active:scale-[0.96]"
            title="Reset shading and colors"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            Reset
          </button>
        )}
      </div>

      {/* Live Symbol Preview Header Card */}
      <div className="flex items-center gap-2.5 p-2 rounded-xl border border-border/70 bg-muted/25">
        <div
          className="w-11 h-11 rounded-lg bg-card border border-border/60 shadow-xs flex items-center justify-center shrink-0"
          data-testid="node-appearance-preview"
        >
          <MiniShadingGlyph
            type={singleSelected.type}
            style={effectiveStyle}
            color={singleSelected.color}
            color2={singleSelected.color2}
            colorQ1={singleSelected.colorQ1}
            colorQ2={singleSelected.colorQ2}
            colorQ3={singleSelected.colorQ3}
            colorQ4={singleSelected.colorQ4}
            carrier={singleSelected.carrier}
            deceased={singleSelected.deceased}
            size={30}
            prefixId={`${uid}-live`}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-foreground truncate">{getShadingSummary(effectiveStyle)}</div>
          <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-muted-foreground">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                background: singleSelected.color || "hsl(var(--foreground))",
                boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.14)",
              }}
            />
            <span className="font-mono uppercase truncate">
              {singleSelected.color ? singleSelected.color : "Default ink"}
            </span>
            {isSplitMode && singleSelected.color2 && (
              <>
                <span className="opacity-40">/</span>
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    background: singleSelected.color2,
                    boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.14)",
                  }}
                />
                <span className="font-mono uppercase truncate">{singleSelected.color2}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Visual Shading Pattern Grid */}
      <div className="space-y-1.5" role="group" aria-label="Shading style">
        {[FILL_OPTIONS, SPLIT_OPTIONS].map((row, rowIdx) => (
          <div key={rowIdx} className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-muted/45 border border-border/60">
            {row.map((opt) => {
              const isActive = activeOptionValue === opt.value;
              const previewStyle = opt.value === "quadrant" ? "q1,q3" : opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  data-testid={`shading-option-${opt.value}`}
                  aria-pressed={isActive}
                  onClick={() => handleSelectShading(opt.value)}
                  className={`flex flex-col items-center justify-center gap-1 py-1.5 px-0.5 rounded-md border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                    isActive
                      ? "bg-card text-primary border-border/80 shadow-xs font-semibold"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/45"
                  }`}
                >
                  <MiniShadingGlyph
                    type={singleSelected.type}
                    style={previewStyle}
                    color={singleSelected.color}
                    color2={opt.value === activeOptionValue ? singleSelected.color2 : undefined}
                    size={17}
                    prefixId={`${uid}-opt-${opt.value}`}
                  />
                  <span className="text-[9.5px] leading-none tracking-tight whitespace-nowrap">{opt.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Contextual Dual-Split Target Bar */}
      {isSplitMode && (
        <div className="flex items-center gap-1.5">
          <div
            role="group"
            aria-label="Split half color target"
            className="flex flex-1 bg-muted/50 p-0.5 rounded-lg border border-border/60"
          >
            <button
              type="button"
              data-testid="split-target-primary"
              aria-pressed={splitTarget === "primary"}
              onClick={() => setSplitTarget("primary")}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2 rounded-md text-[10px] font-medium transition-[transform,background-color,color] duration-150 active:scale-[0.96] ${
                splitTarget === "primary"
                  ? "bg-card text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  background: singleSelected.color || "hsl(var(--foreground))",
                  boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.14)",
                }}
              />
              Primary
            </button>
            <button
              type="button"
              data-testid="split-target-secondary"
              aria-pressed={splitTarget === "secondary"}
              onClick={() => setSplitTarget("secondary")}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2 rounded-md text-[10px] font-medium transition-[transform,background-color,color] duration-150 active:scale-[0.96] ${
                splitTarget === "secondary"
                  ? "bg-card text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  background: singleSelected.color2 || "hsl(var(--card))",
                  boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.18)",
                }}
              />
              Secondary
            </button>
          </div>
          <button
            type="button"
            data-testid="button-swap-split-colors"
            onClick={handleSwapSplitColors}
            title="Swap primary and secondary colors"
            aria-label="Swap primary and secondary colors"
            className="p-1.5 rounded-lg border border-border/70 text-muted-foreground hover:text-foreground hover:bg-accent/40 transition-[transform,background-color,color] duration-150 active:scale-[0.96]"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Contextual Interactive Quadrant Editor */}
      {isQuadMode && (
        <div className="flex items-center gap-3 p-2.5 rounded-xl border border-border/60 bg-muted/20">
          <div
            className={`grid grid-cols-2 gap-1 p-1 w-14 h-14 bg-card border border-border/80 shrink-0 ${
              singleSelected.type === "female" ? "rounded-full overflow-hidden" : "rounded-lg"
            }`}
            role="group"
            aria-label="Quadrant segments"
          >
            {QUADS.map((q) => {
              const isShaded = quadStateMap[q.id];
              const isFocused = selectedQuad === q.id;
              const quadColor = singleSelected[q.colorField] || singleSelected.color || "hsl(var(--foreground))";
              return (
                <button
                  key={q.id}
                  type="button"
                  data-testid={`quad-cell-${q.id}`}
                  aria-label={`${q.label}${isShaded ? " (shaded)" : " (empty)"}`}
                  aria-pressed={isShaded}
                  onClick={() => {
                    if (isFocused) {
                      handleToggleQuadrant(q.id);
                    } else {
                      setSelectedQuad(q.id);
                      if (!isShaded) handleToggleQuadrant(q.id, true);
                    }
                  }}
                  className={`w-full h-full rounded-[3px] border transition-[transform,box-shadow,background-color] duration-150 active:scale-[0.94] ${
                    isFocused ? "ring-2 ring-primary ring-offset-1 ring-offset-card z-10" : "border-border/50"
                  }`}
                  style={{
                    backgroundColor: isShaded ? quadColor : "transparent",
                  }}
                  title={`${q.label} — click to focus/toggle`}
                />
              );
            })}
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-foreground truncate">{activeQuadMeta.label}</span>
              <div className="flex items-center gap-1.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => onUpdateSelectedNode({ shading: "q1,q2,q3,q4", affected: true })}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  All
                </button>
                <span className="text-border">·</span>
                <button
                  type="button"
                  onClick={() => onUpdateSelectedNode({ shading: undefined, affected: false })}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  Clear
                </button>
              </div>
            </div>
            <button
              type="button"
              data-testid="button-toggle-active-quad"
              aria-pressed={quadStateMap[selectedQuad]}
              onClick={() => handleToggleQuadrant(selectedQuad)}
              className={`w-full py-1 px-2 rounded-md text-[10px] font-medium border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] ${
                quadStateMap[selectedQuad]
                  ? "bg-primary/10 text-primary border-primary/35 font-semibold"
                  : "bg-card text-muted-foreground border-border/70 hover:text-foreground"
              }`}
            >
              {quadStateMap[selectedQuad] ? "Shaded (Click to clear)" : "Unshaded (Click to shade)"}
            </button>
          </div>
        </div>
      )}

      {/* Unified Clinical Color Palette */}
      <div className="space-y-2 rounded-xl border border-border/60 bg-muted/20 p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {paletteTitle}
          </span>
          {activeColorValue && (
            <button
              type="button"
              onClick={() => handleApplyColor(undefined)}
              className="text-[10px] font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              {isSplitMode && splitTarget === "secondary" ? "Transparent" : "Default"}
            </button>
          )}
        </div>

        {/* Row 1: Default + Vivid Clinical Accents */}
        <div className="grid grid-cols-8 gap-1.5">
          <button
            type="button"
            data-testid="swatch-default"
            aria-label={isSplitMode && splitTarget === "secondary" ? "No secondary fill" : "Default ink color"}
            aria-pressed={!activeColorValue}
            onClick={() => handleApplyColor(undefined)}
            title={isSplitMode && splitTarget === "secondary" ? "None (transparent)" : "Default ink"}
            className={`relative w-6 h-6 rounded-full flex items-center justify-center transition-[transform,box-shadow] duration-150 active:scale-[0.94] hover:scale-105 ${
              !activeColorValue ? "ring-2 ring-primary ring-offset-1 ring-offset-background" : ""
            }`}
            style={{
              background:
                isSplitMode && splitTarget === "secondary"
                  ? "hsl(var(--card))"
                  : "linear-gradient(135deg, hsl(var(--foreground)) 50%, hsl(var(--card)) 50%)",
              boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.18)",
            }}
          >
            {!activeColorValue && (
              <Check
                className="w-3 h-3 text-primary drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)]"
                strokeWidth={2.5}
              />
            )}
          </button>

          {VIVID_CLINICAL_SWATCHES.map((swatch) => {
            const isSelected = activeColorValue?.toLowerCase() === swatch.hex.toLowerCase();
            return (
              <button
                key={swatch.hex}
                type="button"
                data-testid={`swatch-${swatch.hex.slice(1)}`}
                aria-label={`${swatch.name} (${swatch.hex})`}
                aria-pressed={isSelected}
                onClick={() => handleApplyColor(swatch.hex)}
                title={`${swatch.name} (${swatch.hex})`}
                className={`relative w-6 h-6 rounded-full flex items-center justify-center transition-[transform,box-shadow] duration-150 active:scale-[0.94] hover:scale-105 ${
                  isSelected ? "ring-2 ring-primary ring-offset-1 ring-offset-background" : ""
                }`}
                style={{
                  backgroundColor: swatch.hex,
                  boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.12)",
                }}
              >
                {isSelected && <Check className="w-3 h-3 text-white" strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>

        {/* Row 2: Soft Clinical Pastels */}
        <div className="grid grid-cols-8 gap-1.5">
          {PASTEL_CLINICAL_SWATCHES.map((swatch) => {
            const isSelected = activeColorValue?.toLowerCase() === swatch.hex.toLowerCase();
            return (
              <button
                key={swatch.hex}
                type="button"
                data-testid={`swatch-${swatch.hex.slice(1)}`}
                aria-label={`${swatch.name} (${swatch.hex})`}
                aria-pressed={isSelected}
                onClick={() => handleApplyColor(swatch.hex)}
                title={`${swatch.name} (${swatch.hex})`}
                className={`relative w-6 h-6 rounded-full flex items-center justify-center transition-[transform,box-shadow] duration-150 active:scale-[0.94] hover:scale-105 ${
                  isSelected ? "ring-2 ring-primary ring-offset-1 ring-offset-background" : ""
                }`}
                style={{
                  backgroundColor: swatch.hex,
                  boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.12)",
                }}
              >
                {isSelected && <Check className="w-3 h-3 text-slate-900" strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>

        {/* Custom Color Picker Row */}
        <label
          className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg border cursor-pointer transition-colors duration-150 ${
            isCustomHex
              ? "border-primary/50 bg-primary/5 text-foreground"
              : "border-border/60 bg-card/70 text-muted-foreground hover:text-foreground hover:bg-card"
          }`}
        >
          <span className="flex items-center gap-2 text-[11px] font-medium">
            <span
              className="w-4 h-4 rounded-full shrink-0"
              style={{
                background: isCustomHex
                  ? activeColorValue
                  : "conic-gradient(from 0deg, #ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ec4899, #ef4444)",
                boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.14)",
              }}
            />
            Custom Color
          </span>
          <span className="font-mono text-[10px] uppercase opacity-75">
            {isCustomHex ? activeColorValue : "Pick hex"}
          </span>
          <input
            type="color"
            value={activeColorValue || "#2563eb"}
            onChange={(e) => handleApplyColor(e.target.value)}
            className="sr-only"
            aria-label={`Custom ${paletteTitle.toLowerCase()}`}
          />
        </label>
      </div>
    </div>
  );
}
