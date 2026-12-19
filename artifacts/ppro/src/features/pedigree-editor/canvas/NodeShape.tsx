import { memo, useCallback } from "react";
import type { PedigreeNode } from "./types";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { CanvasHoverHintRequest } from "@/features/pedigree-editor/overlay/quick-settings/types";
import { getNodeFeatures } from "@/features/pedigree-editor/utils/features";
import { getQuadrantsForStyle } from "@/features/pedigree-editor/utils/helpers";
import { formatAgeLabel } from "@/lib/ageFormatting";
import { parseGenotypeSegments } from "@/lib/genotypeFormatting";

interface NodeShapeProps {
  node: PedigreeNode;
  selected: boolean;
  isLinkSource: boolean;
  isTwinCandidate?: boolean;
  invalid: boolean;
  autoLabel?: string;
  hasEdges?: boolean;
  renderOffsetY?: number;
  onClick: (e: React.MouseEvent) => void;
  onDragStart: (e: React.MouseEvent) => void;
  onContextMenu: (e: React.MouseEvent) => void;
  onDoubleClick: (e: React.MouseEvent) => void;
  onSubElementDoubleClick?: (kind: "genotype" | "label" | "age", nodeId: string, e: React.MouseEvent) => void;
  onShowHint?: (req: CanvasHoverHintRequest) => void;
  onHideHint?: () => void;
  diffStatus?: "added" | "deleted" | "modified" | null;
  isPlaceholder?: boolean;
}

export const NodeShape = memo(function NodeShape({
  node,
  selected,
  isLinkSource,
  isTwinCandidate,
  invalid,
  autoLabel,
  hasEdges = true,
  renderOffsetY = 0,
  onClick,
  onDragStart,
  onContextMenu,
  onDoubleClick,
  onSubElementDoubleClick,
  onShowHint,
  onHideHint,
  diffStatus,
  isPlaceholder: isPlaceholderProp,
}: NodeShapeProps) {
  const isEffectivePlaceholder = isPlaceholderProp ?? Boolean(node.isPlaceholder);
  const cfg = useCanvasConfig();

  const handleMouseEnter = useCallback(
    (e: React.MouseEvent) => {
      onShowHint?.({
        text: hasEdges ? "Double-click for style · Ctrl+drag to extend" : "Double-click to adjust symbol style",
        isQuickSettingsOnly: !hasEdges,
        fallbackText: hasEdges ? "Ctrl+drag → extend line" : undefined,
        clientX: e.clientX,
        clientY: e.clientY,
      });
    },
    [hasEdges, onShowHint],
  );

  const handleMouseLeave = useCallback(() => {
    onHideHint?.();
  }, [onHideHint]);

  const ERR = "#FF4040";
  const DIFF_DELETED = "#EF4444";
  const DIFF_ADDED = "#10B981";
  const DIFF_MODIFIED = "#F59E0B";

  const highlight = isLinkSource ? "#00BFFF" : "hsl(var(--primary))";
  const stroke = invalid
    ? ERR
    : diffStatus === "deleted"
      ? DIFF_DELETED
      : diffStatus === "added"
        ? DIFF_ADDED
        : diffStatus === "modified"
          ? DIFF_MODIFIED
          : selected || isLinkSource
            ? highlight
            : cfg.config.nodeStrokeColor || "hsl(var(--foreground) / 0.75)";
  const fillShadingColor = node.color || "hsl(var(--foreground))";
  const sStyle = node.shading || (node.affected ? "solid" : "none");
  const isTexturedShading = sStyle === "striped" || sStyle === "cross-hatched" || sStyle === "dots";
  const safePatternSuffix = node.id.replace(/[^a-zA-Z0-9_-]/g, "_");
  const customPatternId = node.color && isTexturedShading ? `shading-${sStyle}-${safePatternSuffix}` : null;

  const fill = invalid
    ? "rgba(255,64,64,0.07)"
    : sStyle === "solid"
      ? fillShadingColor
      : customPatternId
        ? `url(#${customPatternId})`
        : sStyle === "striped"
          ? "url(#shading-striped)"
          : sStyle === "cross-hatched"
            ? "url(#shading-cross-hatched)"
            : sStyle === "dots"
              ? "url(#shading-dots)"
              : node.color2 && ["left-half", "right-half", "top-half", "bottom-half", "quadrant"].includes(sStyle)
                ? node.color2
                : node.carrier
                  ? "hsl(var(--primary) / 0.08)"
                  : "hsl(var(--card))";
  const isStillbirth = !!node.stillbirth;
  const scale = isStillbirth ? 0.65 : 1.0;
  const S = cfg.config.nodeSize * scale;
  const strokeWidth =
    selected || isLinkSource || invalid || diffStatus ? cfg.config.edgeWidthSelected : cfg.config.edgeWidthNormal;
  const carrierR = cfg.config.carrierDotRadius;
  const glow = invalid
    ? { filter: `drop-shadow(0 0 6px ${ERR})` }
    : diffStatus === "modified"
      ? { filter: `drop-shadow(0 0 6px ${DIFF_MODIFIED})` }
      : selected || isLinkSource
        ? { filter: `drop-shadow(0 0 7px ${highlight})` }
        : {};

  const strokeDash = isEffectivePlaceholder
    ? "6 3"
    : diffStatus === "deleted" || diffStatus === "added"
      ? "4 3"
      : undefined;

  const renderShadingOverlay = () => {
    if (
      sStyle === "none" ||
      sStyle === "solid" ||
      sStyle === "striped" ||
      sStyle === "cross-hatched" ||
      sStyle === "dots"
    ) {
      return null;
    }
    const [q1, q2, q3, q4] = getQuadrantsForStyle(sStyle);
    if (!q1 && !q2 && !q3 && !q4) return null;

    const elements: React.ReactNode[] = [];
    const R = S / 2;

    if (node.type === "male") {
      if (q1)
        elements.push(
          <rect
            key="q1"
            x={0}
            y={-R}
            width={R}
            height={R}
            fill={node.colorQ1 || fillShadingColor}
            pointerEvents="none"
          />,
        );
      if (q2)
        elements.push(
          <rect
            key="q2"
            x={-R}
            y={-R}
            width={R}
            height={R}
            fill={node.colorQ2 || fillShadingColor}
            pointerEvents="none"
          />,
        );
      if (q3)
        elements.push(
          <rect
            key="q3"
            x={-R}
            y={0}
            width={R}
            height={R}
            fill={node.colorQ3 || fillShadingColor}
            pointerEvents="none"
          />,
        );
      if (q4)
        elements.push(
          <rect
            key="q4"
            x={0}
            y={0}
            width={R}
            height={R}
            fill={node.colorQ4 || fillShadingColor}
            pointerEvents="none"
          />,
        );
    } else if (node.type === "female") {
      if (q1)
        elements.push(
          <path
            key="q1"
            d={`M 0 0 L 0 ${-R} A ${R} ${R} 0 0 1 ${R} 0 Z`}
            fill={node.colorQ1 || fillShadingColor}
            pointerEvents="none"
          />,
        );
      if (q2)
        elements.push(
          <path
            key="q2"
            d={`M 0 0 L ${-R} 0 A ${R} ${R} 0 0 1 0 ${-R} Z`}
            fill={node.colorQ2 || fillShadingColor}
            pointerEvents="none"
          />,
        );
      if (q3)
        elements.push(
          <path
            key="q3"
            d={`M 0 0 L 0 ${R} A ${R} ${R} 0 0 1 ${-R} 0 Z`}
            fill={node.colorQ3 || fillShadingColor}
            pointerEvents="none"
          />,
        );
      if (q4)
        elements.push(
          <path
            key="q4"
            d={`M 0 0 L ${R} 0 A ${R} ${R} 0 0 1 0 ${R} Z`}
            fill={node.colorQ4 || fillShadingColor}
            pointerEvents="none"
          />,
        );
    } else if (node.type === "unknown" || node.type === "pregnancy") {
      if (q1)
        elements.push(
          <polygon
            key="q1"
            points={`0,0 0,${-R} ${R},0`}
            fill={node.colorQ1 || fillShadingColor}
            pointerEvents="none"
          />,
        );
      if (q2)
        elements.push(
          <polygon
            key="q2"
            points={`0,0 ${-R},0 0,${-R}`}
            fill={node.colorQ2 || fillShadingColor}
            pointerEvents="none"
          />,
        );
      if (q3)
        elements.push(
          <polygon
            key="q3"
            points={`0,0 0,${R} ${-R},0`}
            fill={node.colorQ3 || fillShadingColor}
            pointerEvents="none"
          />,
        );
      if (q4)
        elements.push(
          <polygon
            key="q4"
            points={`0,0 ${R},0 0,${R}`}
            fill={node.colorQ4 || fillShadingColor}
            pointerEvents="none"
          />,
        );
    }

    return <>{elements}</>;
  };

  return (
    <g
      id={`node-shape-${node.id}`}
      data-placeholder={isEffectivePlaceholder ? "true" : undefined}
      opacity={isEffectivePlaceholder ? 0.35 : undefined}
      role="img"
      aria-label={`${node.type}${node.label ? `: ${node.label}` : ""}${node.affected ? " (affected)" : ""}${node.carrier ? " (carrier)" : ""}`}
      transform={`translate(${node.x}, ${node.y + renderOffsetY})`}
      style={{ cursor: "grab" }}
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onHideHint?.();
        onDoubleClick(e);
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
        onHideHint?.();
        onDragStart(e);
      }}
      onContextMenu={(e) => {
        e.stopPropagation();
        onHideHint?.();
        onContextMenu(e);
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {customPatternId && node.color && (
        <defs>
          {sStyle === "striped" && (
            <pattern
              id={customPatternId}
              width="8"
              height="8"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <rect width="8" height="8" fill="hsl(var(--card))" />
              <line x1="0" y1="0" x2="0" y2="8" stroke={node.color} strokeWidth="2.4" />
            </pattern>
          )}
          {sStyle === "cross-hatched" && (
            <pattern
              id={customPatternId}
              width="8"
              height="8"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <rect width="8" height="8" fill="hsl(var(--card))" />
              <line x1="0" y1="0" x2="0" y2="8" stroke={node.color} strokeWidth="2" />
              <line x1="0" y1="0" x2="8" y2="0" stroke={node.color} strokeWidth="2" />
            </pattern>
          )}
          {sStyle === "dots" && (
            <pattern id={customPatternId} width="6" height="6" patternUnits="userSpaceOnUse">
              <rect width="6" height="6" fill="hsl(var(--card))" />
              <circle cx="3" cy="3" r="1.7" fill={node.color} />
            </pattern>
          )}
        </defs>
      )}
      {selected && (
        <rect
          x={-S / 2 - 5}
          y={-S / 2 - 5}
          width={S + 10}
          height={S + 10}
          fill="none"
          stroke={highlight}
          strokeWidth={1}
          strokeDasharray="3 3"
          opacity={0.5}
          rx={4}
        />
      )}
      {isTwinCandidate && (
        <rect
          x={-S / 2 - 6}
          y={-S / 2 - 6}
          width={S + 12}
          height={S + 12}
          fill="none"
          stroke="#F59E0B"
          strokeWidth={1.5}
          strokeDasharray="4 3"
          opacity={0.85}
          rx={4}
        />
      )}
      {node.pinned && <circle cx={S / 2 + 4} cy={-S / 2 - 4} r={3} fill="hsl(var(--muted-foreground))" opacity={0.6} />}
      {/* Shapes by type */}
      {node.type === "male" && (
        <>
          <rect
            x={-S / 2}
            y={-S / 2}
            width={S}
            height={S}
            fill={fill}
            rx={0}
            style={{ ...glow, color: fillShadingColor }}
          />
          {renderShadingOverlay()}
          <rect
            x={-S / 2}
            y={-S / 2}
            width={S}
            height={S}
            fill="none"
            stroke={stroke}
            strokeWidth={strokeWidth}
            rx={0}
            strokeDasharray={strokeDash}
            style={glow}
          />
        </>
      )}
      {node.type === "female" && (
        <>
          <circle cx={0} cy={0} r={S / 2} fill={fill} style={{ ...glow, color: fillShadingColor }} />
          {renderShadingOverlay()}
          <circle
            cx={0}
            cy={0}
            r={S / 2}
            fill="none"
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={strokeDash}
            style={glow}
          />
        </>
      )}
      {node.type === "unknown" && (
        <>
          <polygon
            points={`0,${-S / 2} ${S / 2},0 0,${S / 2} ${-S / 2},0`}
            fill={fill}
            style={{ ...glow, color: fillShadingColor }}
          />
          {renderShadingOverlay()}
          <polygon
            points={`0,${-S / 2} ${S / 2},0 0,${S / 2} ${-S / 2},0`}
            fill="none"
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={strokeDash}
            style={glow}
          />
        </>
      )}
      {node.type === "pregnancy" && (
        <>
          <polygon
            points={`0,${-S / 2} ${S / 2},0 0,${S / 2} ${-S / 2},0`}
            fill={fill}
            style={{ ...glow, color: fillShadingColor }}
          />
          {renderShadingOverlay()}
          <polygon
            points={`0,${-S / 2} ${S / 2},0 0,${S / 2} ${-S / 2},0`}
            fill="none"
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={strokeDash}
            style={glow}
          />
          {!node.insideText && (
            <text
              x={0}
              y={0}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={9}
              fill={stroke}
              style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace" }}
            >
              P
            </text>
          )}
        </>
      )}
      {node.type === "sab" && (
        <>
          <polygon
            points={`0,${-S * 0.36} ${-S * 0.38},${S * 0.26} ${S * 0.38},${S * 0.26}`}
            fill={fill}
            style={{ ...glow, color: fillShadingColor }}
          />
          {renderShadingOverlay()}
          <polygon
            points={`0,${-S * 0.36} ${-S * 0.38},${S * 0.26} ${S * 0.38},${S * 0.26}`}
            fill="none"
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={strokeDash}
            style={glow}
          />
        </>
      )}
      {node.insideText && (
        <text
          x={0}
          y={0}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={S * 0.38}
          fill={node.affected ? (node.color ? "white" : "hsl(var(--card))") : "hsl(var(--foreground))"}
          style={{ userSelect: "none", fontFamily: "Inter, sans-serif", fontWeight: 600 }}
        >
          {node.insideText}
        </text>
      )}
      {node.carrier && !node.affected && (
        <circle cx={0} cy={0} r={carrierR} fill={"hsl(var(--primary))"} opacity={0.85} />
      )}
      {node.deceased && !isStillbirth && (
        <line
          x1={-S / 2 - 8}
          y1={S / 2 + 8}
          x2={S / 2 + 8}
          y2={-S / 2 - 8}
          stroke="hsl(var(--foreground) / 0.6)"
          strokeWidth={1.5}
        />
      )}
      {isStillbirth && (
        <>
          <line x1={-S / 2 - 4} y1={S / 2 + 4} x2={S / 2 + 4} y2={-S / 2 - 4} stroke={stroke} strokeWidth={1.5} />
          <text
            x={S / 2 + 3}
            y={S / 2 + 4}
            textAnchor="start"
            fontSize={10}
            fill={stroke}
            style={{ userSelect: "none", fontFamily: "Inter, sans-serif", fontWeight: 600 }}
          >
            SB
          </text>
        </>
      )}
      {node.proband && (
        <g>
          <line
            x1={-S / 2 - 16}
            y1={S / 2 + 16}
            x2={-S / 2 - 5}
            y2={S / 2 + 5}
            stroke="hsl(var(--foreground))"
            strokeWidth={2}
            strokeLinecap="round"
          />
          <polygon
            points={`${-S / 2},${S / 2} ${-S / 2 - 2.8},${S / 2 + 8.5} ${-S / 2 - 8.5},${S / 2 + 2.8}`}
            fill="hsl(var(--foreground))"
          />
        </g>
      )}
      {/* Labels */}
      {(() => {
        const autoLabelSize = cfg.config.autoLabelFontSize ?? 12;
        const showStatusUnknown = !isEffectivePlaceholder && Boolean(node.interview?.statusUnknown) && !node.affected;
        const unknownH = showStatusUnknown ? 12 : 0;
        const labelStartY = S / 2 + unknownH;
        let labelHeight = unknownH;
        if (autoLabel) {
          labelHeight += autoLabelSize + 5;
        } else if (node.label) {
          labelHeight += 14;
        }

        const showAgeSetting = cfg.config.showAge ?? true;
        const ageFontSize = cfg.config.ageFontSize ?? autoLabelSize;
        const ageH = ageFontSize + 3;

        const ageY = S / 2 + (labelHeight > 0 ? labelHeight + ageH : ageH + 3);
        if (showAgeSetting && (node.age || node.dob)) {
          labelHeight = labelHeight > 0 ? labelHeight + ageH : ageH + 3;
        }

        const nodeFeatures = getNodeFeatures(node);
        const featureLines = nodeFeatures
          .slice(0, 3)
          .map((f) => (f.text.length > 18 ? f.text.slice(0, 17) + "…" : f.text));
        if (nodeFeatures.length > 3) {
          featureLines.push(`+${nodeFeatures.length - 3} more`);
        }
        const featureStartY = S / 2 + (labelHeight > 0 ? labelHeight + 11 : 14);
        if (featureLines.length > 0) {
          labelHeight = labelHeight > 0 ? labelHeight + featureLines.length * 11 : 14 + (featureLines.length - 1) * 11;
        }

        const genotypeOffset = cfg.config.genotypeOffset ?? 3;
        const genotypeFontSize = cfg.config.genotypeFontSize ?? 12;
        const genotypesToRender = [node.genotype, node.genotype2, ...(node.additionalGenotypes || [])].filter(
          (g): g is string => typeof g === "string" && g !== "",
        );

        const renderGenotype = (genotype: string) => {
          const mutantColor = cfg.config.genotypeMutantColor || "#EF4444";
          const wildtypeColor = cfg.config.genotypeWildtypeColor || "#4B5563";
          const separatorColor = cfg.config.genotypeSeparatorColor || "#9CA3AF";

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
        };

        const showSubHint = (text: string, e: React.MouseEvent) => {
          e.stopPropagation();
          onShowHint?.({
            text,
            isQuickSettingsOnly: true,
            clientX: e.clientX,
            clientY: e.clientY,
          });
        };

        const genoBlockTop = S / 2 + labelHeight + genotypeOffset;
        const genoBlockHeight =
          genotypesToRender.length > 0 ? genotypesToRender.length * (genotypeFontSize + 2) + 4 : 0;
        const maxGenotypeChars = genotypesToRender.reduce((max, g) => Math.max(max, g.length), 0);
        const genoHitW = Math.max(56, maxGenotypeChars * genotypeFontSize * 0.68 + 16);

        const formattedAge = formatAgeLabel(node.age);
        const formattedDob = node.dob ? (node.dob.length >= 4 ? `b.${node.dob.slice(0, 4)}` : node.dob) : "";

        return (
          <>
            {showStatusUnknown && (
              <text
                x={0}
                y={S / 2 + 11}
                textAnchor="middle"
                fontSize={10}
                fontWeight="bold"
                fill="hsl(var(--foreground) / 0.75)"
                style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace" }}
              >
                ?
              </text>
            )}
            {autoLabel && (
              <g
                id={`node-label-${node.id}`}
                style={{ cursor: onSubElementDoubleClick ? "pointer" : undefined }}
                onMouseEnter={(e) => showSubHint("Double-click to adjust label style", e)}
                onMouseLeave={handleMouseLeave}
                onDoubleClick={(e) => {
                  if (!onSubElementDoubleClick) return;
                  e.stopPropagation();
                  onHideHint?.();
                  onSubElementDoubleClick("label", node.id, e);
                }}
              >
                {onSubElementDoubleClick && (
                  <rect
                    x={-Math.max(24, (autoLabel.length * autoLabelSize * 0.68 + 12) / 2)}
                    y={labelStartY + 2}
                    width={Math.max(48, autoLabel.length * autoLabelSize * 0.68 + 12)}
                    height={autoLabelSize + 8}
                    rx={3}
                    fill="transparent"
                    pointerEvents="all"
                  />
                )}
                <text
                  x={0}
                  y={labelStartY + autoLabelSize + 5}
                  textAnchor="middle"
                  fontSize={autoLabelSize}
                  fill={cfg.config.autoLabelColor || "hsl(var(--foreground) / 0.45)"}
                  style={{
                    userSelect: "none",
                    fontFamily: "JetBrains Mono, monospace",
                    letterSpacing: "0.05em",
                  }}
                >
                  {autoLabel}
                </text>
              </g>
            )}
            {!autoLabel && cfg.config.showRelationshipLabels !== false && node.label && (
              <g
                id={`node-label-${node.id}`}
                style={{ cursor: onSubElementDoubleClick ? "pointer" : undefined }}
                onMouseEnter={(e) => showSubHint("Double-click to adjust label style", e)}
                onMouseLeave={handleMouseLeave}
                onDoubleClick={(e) => {
                  if (!onSubElementDoubleClick) return;
                  e.stopPropagation();
                  onHideHint?.();
                  onSubElementDoubleClick("label", node.id, e);
                }}
              >
                {onSubElementDoubleClick && (
                  <rect
                    x={-Math.max(24, (node.label.length * 9 * 0.68 + 12) / 2)}
                    y={labelStartY + 3}
                    width={Math.max(48, node.label.length * 9 * 0.68 + 12)}
                    height={16}
                    rx={3}
                    fill="transparent"
                    pointerEvents="all"
                  />
                )}
                <text
                  x={0}
                  y={labelStartY + 14}
                  textAnchor="middle"
                  fontSize={9}
                  fill="hsl(var(--foreground))"
                  style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace" }}
                >
                  {node.label}
                </text>
              </g>
            )}
            {showAgeSetting && (formattedAge || formattedDob) && (
              <g
                id={`node-age-${node.id}`}
                style={{ cursor: onSubElementDoubleClick ? "pointer" : undefined }}
                onMouseEnter={(e) => showSubHint("Double-click to adjust age style", e)}
                onMouseLeave={handleMouseLeave}
                onDoubleClick={(e) => {
                  if (!onSubElementDoubleClick) return;
                  e.stopPropagation();
                  onHideHint?.();
                  onSubElementDoubleClick("age", node.id, e);
                }}
              >
                {onSubElementDoubleClick && (
                  <rect
                    x={-Math.max(22, ((formattedAge || formattedDob).length * ageFontSize * 0.68 + 12) / 2)}
                    y={ageY - ageFontSize - 1}
                    width={Math.max(44, (formattedAge || formattedDob).length * ageFontSize * 0.68 + 12)}
                    height={ageFontSize + 6}
                    rx={3}
                    fill="transparent"
                    pointerEvents="all"
                  />
                )}
                <text
                  x={0}
                  y={ageY}
                  textAnchor="middle"
                  fontSize={ageFontSize}
                  fill={formattedAge ? "hsl(var(--foreground) / 0.55)" : "hsl(var(--foreground) / 0.5)"}
                  style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace" }}
                >
                  {formattedAge || formattedDob}
                </text>
              </g>
            )}
            {featureLines.map((line, idx) => (
              <text
                key={idx}
                x={0}
                y={featureStartY + idx * 11}
                textAnchor="middle"
                fontSize={8}
                fill="hsl(var(--foreground) / 0.65)"
                style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace", fontStyle: "italic" }}
              >
                {line}
              </text>
            ))}
            {cfg.config.showGenotypes && genotypesToRender.length > 0 && (
              <g
                id={`node-genotype-${node.id}`}
                style={{ cursor: onSubElementDoubleClick ? "pointer" : undefined }}
                onMouseEnter={(e) => showSubHint("Double-click to adjust genotype style", e)}
                onMouseLeave={handleMouseLeave}
                onDoubleClick={(e) => {
                  if (!onSubElementDoubleClick) return;
                  e.stopPropagation();
                  onHideHint?.();
                  onSubElementDoubleClick("genotype", node.id, e);
                }}
              >
                {onSubElementDoubleClick && (
                  <rect
                    x={-genoHitW / 2}
                    y={genoBlockTop - 2}
                    width={genoHitW}
                    height={Math.max(20, genoBlockHeight + 6)}
                    rx={4}
                    fill="transparent"
                    pointerEvents="all"
                  />
                )}
                {genotypesToRender.map((g, idx) => {
                  const y = S / 2 + labelHeight + genotypeFontSize + genotypeOffset + idx * (genotypeFontSize + 2);
                  return (
                    <text
                      key={idx}
                      x={0}
                      y={y}
                      textAnchor="middle"
                      fontSize={cfg.config.genotypeFontSize ?? 12}
                      style={{ userSelect: "none", fontFamily: "JetBrains Mono, monospace" }}
                    >
                      {renderGenotype(g)}
                    </text>
                  );
                })}
              </g>
            )}
          </>
        );
      })()}
    </g>
  );
});
