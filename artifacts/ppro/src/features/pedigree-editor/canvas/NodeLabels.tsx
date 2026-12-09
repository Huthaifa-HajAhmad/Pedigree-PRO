import { parseGenotypeSegments } from "@/lib/genotypeFormatting";
import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { formatAgeLabel } from "./age-label";
import type { NodeLook } from "./node-look";
import type { PedigreeNode } from "./types";

// A paper-coloured outline drawn under each label, so a line passing behind the letters is hidden
// around them. `paint-order` paints the outline first, so only its outer half shows.
const LABEL_HALO = {
  paintOrder: "stroke",
  stroke: "hsl(var(--background))",
  strokeWidth: 4,
  strokeLinejoin: "round",
} as const;

// Where each part of the label block sits, in canvas units from the top of the label area.
interface LabelLayout {
  autoLabelSize: number;
  ageFontSize: number;
  showAge: boolean;
  labelHeight: number;
  ageY: number;
  conditionY: number;
  genotypeFontSize: number;
  genotypeOffset: number;
}

function labelLayout(node: PedigreeNode, autoLabel: string | undefined, config: CanvasConfig, labelTop: number): LabelLayout {
  const autoLabelSize = config.autoLabelFontSize ?? 12;
  const showAge = config.showAge ?? true;
  const ageFontSize = config.ageFontSize ?? autoLabelSize;
  const ageH = ageFontSize + 3;

  let labelHeight = 0;
  if (autoLabel) {
    labelHeight = autoLabelSize + 5;
  } else if (node.label) {
    labelHeight = 14;
  }

  const ageY = labelTop + (labelHeight > 0 ? labelHeight + ageH : ageH + 3);
  if (showAge && (node.age || node.dob)) {
    labelHeight = labelHeight > 0 ? labelHeight + ageH : ageH + 3;
  }

  const conditionY = labelTop + (labelHeight > 0 ? labelHeight + 11 : 14);
  if (node.condition) {
    labelHeight = labelHeight > 0 ? labelHeight + 11 : 14;
  }

  return {
    autoLabelSize,
    ageFontSize,
    showAge,
    labelHeight,
    ageY,
    conditionY,
    genotypeFontSize: config.genotypeFontSize ?? 12,
    genotypeOffset: config.genotypeOffset ?? 3,
  };
}

// One genotype as text. Gene names are italic, "+" is bold in the mutant colour, "/" uses the separator colour.
function genotypeTspans(genotype: string, config: CanvasConfig) {
  const mutantColor = config.genotypeMutantColor || "#EF4444";
  const wildtypeColor = config.genotypeWildtypeColor || "#4B5563";
  const separatorColor = config.genotypeSeparatorColor || "#9CA3AF";

  return parseGenotypeSegments(genotype).map((segment, segIdx) => {
    if (segment.italic) {
      return (
        <tspan key={segIdx} fill={wildtypeColor} fontWeight="normal" fontStyle="italic">
          {segment.text}
        </tspan>
      );
    }
    return Array.from(segment.text).map((char, charIdx) => {
      let fill = wildtypeColor;
      let fontWeight = "normal";
      if (char === "+") {
        fill = mutantColor;
        fontWeight = "bold";
      } else if (char === "/") {
        fill = separatorColor;
      }
      return (
        <tspan key={`${segIdx}-${charIdx}`} fill={fill} fontWeight={fontWeight} fontStyle="normal">
          {char}
        </tspan>
      );
    });
  });
}

interface NodeLabelsProps {
  node: PedigreeNode;
  look: NodeLook;
  config: CanvasConfig;
  autoLabel?: string;
  labelDx: number;
}

// The text under a symbol: the automatic ID or the label, then age or birth year, condition and genotypes.
export function NodeLabels({ node, look, config, autoLabel, labelDx }: NodeLabelsProps) {
  const labelTop = look.S / 2 + look.markRow;
  const { autoLabelSize, ageFontSize, showAge, labelHeight, ageY, conditionY, genotypeFontSize, genotypeOffset } = labelLayout(node, autoLabel, config, labelTop);
  const genotypesToRender = [
    node.genotype,
    node.genotype2,
    ...(node.additionalGenotypes || [])
  ].filter((g): g is string => typeof g === "string" && g !== "");

  return (
    <>
      {autoLabel && <text x={labelDx} y={labelTop + autoLabelSize + 5} textAnchor="middle" {...LABEL_HALO} fontSize={autoLabelSize} fill={config.autoLabelColor || "hsl(var(--foreground) / 0.45)"} style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace", letterSpacing: "0.05em" }}>{autoLabel}</text>}
      {!autoLabel && config.showRelationshipLabels !== false && node.label && <text x={labelDx} y={labelTop + 14} textAnchor="middle" {...LABEL_HALO} fontSize={9} fill="hsl(var(--foreground))" style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace" }}>{node.label}</text>}
      {showAge && node.age && (
        <text x={labelDx} y={ageY} textAnchor="middle" {...LABEL_HALO} fontSize={ageFontSize} fill="hsl(var(--foreground) / 0.55)" style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace" }}>
          {formatAgeLabel(node.age)}
        </text>
      )}
      {showAge && node.dob && !node.age && <text x={labelDx} y={ageY} textAnchor="middle" {...LABEL_HALO} fontSize={ageFontSize} fill="hsl(var(--foreground) / 0.5)" style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace" }}>{node.dob.length >= 4 ? `b.${node.dob.slice(0, 4)}` : node.dob}</text>}
      {node.condition && (
        <text x={labelDx} y={conditionY}
          textAnchor="middle" {...LABEL_HALO} fontSize={8} fill="hsl(var(--foreground) / 0.65)" style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace", fontStyle: "italic" }}>
          {node.condition.length > 18 ? node.condition.slice(0, 17) + "…" : node.condition}
        </text>
      )}
      {config.showGenotypes && genotypesToRender.map((g, idx) => {
        const y = labelTop + labelHeight + genotypeFontSize + genotypeOffset + idx * (genotypeFontSize + 2);
        return (
          <text key={idx} x={labelDx} y={y}
            textAnchor="middle" {...LABEL_HALO} fontSize={config.genotypeFontSize ?? 12} style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace" }}>
            {genotypeTspans(g, config)}
          </text>
        );
      })}
    </>
  );
}
