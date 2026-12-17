import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { InterviewClinicalStatus } from "@/features/pedigree-editor/interview-studio/interview-status";

export interface PedigreeSymbolGlyphProps {
  type: PedigreeNode["type"];
  status?: InterviewClinicalStatus;
  deceased?: boolean;
  proband?: boolean;
  size?: number;
  className?: string;
}

/**
 * Renders a crisp, accessible miniature clinical pedigree symbol using `currentColor` ink.
 * Reflects four clinical interview states (`not_asked` dashed, `unaffected` outline,
 * `affected` solid ink, `unknown` with `?`) plus optional deceased slash and proband arrow.
 */
export function PedigreeSymbolGlyph({
  type,
  status = "unaffected",
  deceased = false,
  proband = false,
  size = 18,
  className = "",
}: PedigreeSymbolGlyphProps) {
  const isUnasked = status === "not_asked";
  const isAffected = status === "affected";
  const isUnknown = status === "unknown";
  const fill = isAffected ? "currentColor" : "none";
  const strokeDash = isUnasked ? "3 2" : undefined;
  const strokeOpacity = isUnasked ? 0.65 : 1;

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="-10 -10 20 20"
      className={`shrink-0 ${className}`.trim()}
    >
      <g fill={fill} stroke="currentColor" strokeWidth={1.7} strokeDasharray={strokeDash} strokeOpacity={strokeOpacity}>
        {type === "male" && <rect x={-6} y={-6} width={12} height={12} rx={0.8} />}
        {type === "female" && <circle cx={0} cy={0} r={6} />}
        {type === "sab" && <polygon points="0,-6 -6,5.5 6,5.5" />}
        {(type === "unknown" || type === "pregnancy") && <polygon points="0,-6.5 6.5,0 0,6.5 -6.5,0" />}
      </g>
      {deceased && (
        <>
          {isAffected && (
            <line
              x1={-7.5}
              y1={7.5}
              x2={7.5}
              y2={-7.5}
              stroke="hsl(var(--background))"
              strokeWidth={3.2}
              strokeLinecap="round"
            />
          )}
          <line x1={-7.5} y1={7.5} x2={7.5} y2={-7.5} stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" />
        </>
      )}
      {proband && (
        <path
          d="M -9 9 L -5.5 5.5 M -8.5 5.5 L -5.5 5.5 L -5.5 8.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {isUnknown && !isUnasked && (
        <text
          x={0}
          y={2.5}
          textAnchor="middle"
          fontSize={8}
          fontWeight={800}
          fill="currentColor"
          style={{ fontFamily: "var(--font-mono, monospace)" }}
        >
          ?
        </text>
      )}
    </svg>
  );
}
