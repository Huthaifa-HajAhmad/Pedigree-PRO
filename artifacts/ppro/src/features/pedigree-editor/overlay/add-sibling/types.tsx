import React from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export interface SiblingEntry {
  id: string;
  type: PedigreeNode["type"];
  dob: string;
  affected: boolean;
  carrier: boolean;
  deceased: boolean;
  proband: boolean;
  condition: string;
  isSource?: boolean;
}

export function makeSibling(type: PedigreeNode["type"]): SiblingEntry {
  return {
    id: `new_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
    type: type || "unknown",
    dob: "",
    affected: false,
    carrier: false,
    deceased: type === "sab",
    proband: false,
    condition: "",
  };
}

export function getSexShortLabel(type: PedigreeNode["type"]): string {
  switch (type) {
    case "male":
      return "Male";
    case "female":
      return "Female";
    case "unknown":
      return "Unknown";
    case "pregnancy":
      return "Pregnancy";
    case "sab":
      return "SAB";
  }
}

export function sexSummary(siblings: SiblingEntry[]): string {
  const counts = { male: 0, female: 0, unknown: 0, pregnancy: 0, sab: 0 };
  for (const s of siblings) {
    if (s.type in counts) {
      counts[s.type]++;
    }
  }
  const parts: string[] = [];
  if (counts.male) parts.push(`${counts.male}M`);
  if (counts.female) parts.push(`${counts.female}F`);
  if (counts.unknown) parts.push(`${counts.unknown}?`);
  if (counts.pregnancy) parts.push(`${counts.pregnancy}P`);
  if (counts.sab) parts.push(`${counts.sab} SAB`);
  return parts.join(" · ") || "—";
}

/** Miniature clinical pedigree shape icon for Male, Female, Unknown, Pregnancy, and SAB. */
export function ClinicalTypeGlyph({
  type,
  size = 14,
  className = "",
}: {
  type: PedigreeNode["type"];
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="-9 -9 18 18"
      className={`shrink-0 overflow-visible ${className}`}
    >
      {type === "male" ? (
        <rect x={-5.8} y={-5.8} width={11.6} height={11.6} fill="none" stroke="currentColor" strokeWidth={1.6} />
      ) : type === "female" ? (
        <circle cx={0} cy={0} r={6} fill="none" stroke="currentColor" strokeWidth={1.6} />
      ) : type === "sab" ? (
        <polygon points="0,-6.2 -6.2,5.6 6.2,5.6" fill="none" stroke="currentColor" strokeWidth={1.6} />
      ) : (
        <>
          <polygon points="0,-6.6 6.6,0 0,6.6 -6.6,0" fill="none" stroke="currentColor" strokeWidth={1.6} />
          {type === "pregnancy" && (
            <text
              x={0}
              y={0.4}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={7.2}
              fontWeight={700}
              fill="currentColor"
            >
              P
            </text>
          )}
        </>
      )}
    </svg>
  );
}

export function renderMiniTraitIcon(
  type: PedigreeNode["type"],
  trait: "affected" | "carrier" | "deceased" | "proband" | "stillbirth",
  size = 12,
) {
  const stroke = "currentColor";
  const strokeWidth = 1.35;
  const fill = trait === "affected" ? "currentColor" : "none";

  let shape: React.ReactNode;
  if (type === "male") {
    shape = <rect x="2" y="2" width="8" height="8" fill={fill} stroke={stroke} strokeWidth={strokeWidth} rx={0.4} />;
  } else if (type === "female") {
    shape = <circle cx="6" cy="6" r="4.3" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
  } else if (type === "sab") {
    shape = <polygon points="6,1.6 1.5,10.2 10.5,10.2" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
  } else {
    shape = <polygon points="6,1.5 10.5,6 6,10.5 1.5,6" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
  }

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 12 12"
      className="overflow-visible inline-block select-none flex-shrink-0"
    >
      {shape}
      {type === "pregnancy" && trait !== "affected" && (
        <text
          x="6"
          y="6.2"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="5"
          fontWeight={700}
          fill="currentColor"
        >
          P
        </text>
      )}
      {trait === "carrier" && <circle cx="6" cy="6" r="1.5" fill="currentColor" />}
      {(trait === "deceased" || trait === "stillbirth") && (
        <line x1="0.8" y1="11.2" x2="11.2" y2="0.8" stroke="currentColor" strokeWidth={1.35} strokeLinecap="round" />
      )}
      {trait === "stillbirth" && <circle cx="9.6" cy="9.6" r="1.4" fill="currentColor" />}
      {trait === "proband" && (
        <path
          d="M3.4 8.6 L0.6 11.4 M0.6 11.4 L3.1 11.4 M0.6 11.4 L0.6 8.9"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
