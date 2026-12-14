import type { ReactNode } from "react";

const COMMON_SVG_PROPS = {
  className: "w-28 h-[70px] text-foreground transition-colors duration-150",
  viewBox: "0 0 100 60",
  fill: "none",
  "aria-hidden": true as const,
};

const STROKE_NORMAL = "hsl(var(--foreground) / 0.6)";
const STROKE_LINE = "hsl(var(--foreground) / 0.4)";
const FILL_CARD = "hsl(var(--card))";
const AFFECTED_STROKE = "hsl(var(--primary))";
const AFFECTED_FILL = "hsl(var(--primary))";
const CARRIER_DOT = "hsl(var(--primary))";

function ThreeGenSkeletonLines() {
  return (
    <>
      <line x1="38" y1="10" x2="46" y2="10" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="42" y1="10" x2="42" y2="18" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="18" x2="42" y2="18" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="18" x2="22" y2="20" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="42" y1="18" x2="42" y2="20" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="46" y1="24" x2="58" y2="24" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="52" y1="24" x2="52" y2="34" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="38" y1="34" x2="66" y2="34" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="38" y1="34" x2="38" y2="38" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="66" y1="34" x2="66" y2="38" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
    </>
  );
}

function SmallSquare({ x, y, affected = false }: { x: number; y: number; affected?: boolean }) {
  return (
    <rect
      x={x}
      y={y}
      width="8"
      height="8"
      rx="1"
      stroke={affected ? AFFECTED_STROKE : STROKE_NORMAL}
      fill={affected ? AFFECTED_FILL : FILL_CARD}
      strokeWidth="1.2"
    />
  );
}

function SmallCircle({ cx, cy, affected = false }: { cx: number; cy: number; affected?: boolean }) {
  return (
    <circle
      cx={cx}
      cy={cy}
      r="4"
      stroke={affected ? AFFECTED_STROKE : STROKE_NORMAL}
      fill={affected ? AFFECTED_FILL : FILL_CARD}
      strokeWidth="1.2"
    />
  );
}

function SmallDiamond({ cx, cy, affected = false }: { cx: number; cy: number; affected?: boolean }) {
  return (
    <polygon
      points={`${cx},${cy - 4} ${cx + 4},${cy} ${cx},${cy + 4} ${cx - 4},${cy}`}
      stroke={affected ? AFFECTED_STROKE : STROKE_NORMAL}
      fill={affected ? AFFECTED_FILL : FILL_CARD}
      strokeWidth="1.2"
    />
  );
}

export function getTemplateSvg(key: string): ReactNode {
  if (key.startsWith("custom_")) {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <rect
          x="15"
          y="10"
          width="70"
          height="40"
          rx="4"
          stroke={STROKE_NORMAL}
          strokeDasharray="3 2"
          fill="none"
          strokeWidth="1.2"
        />
        <path
          d="M 35 30 L 50 30 L 65 30 M 50 20 L 50 30 M 35 30 L 35 40 M 65 30 L 65 40"
          stroke={STROKE_LINE}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <rect x="45" y="15" width="10" height="10" rx="1.5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.2" />
        <circle cx="35" cy="40" r="5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.2" />
        <polygon points="65,35 70,40 65,45 60,40" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.2" />
      </svg>
    );
  }

  if (key === "nuclear") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <line x1="37" y1="18" x2="65" y2="18" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="51" y1="18" x2="51" y2="35" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <rect x="25" y="12" width="12" height="12" rx="1.5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
        <circle cx="71" cy="18" r="6" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
        <polygon points="51,35 57,41 51,47 45,41" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
        <path
          d="M33 53 L43 43 M39 43 L45 41 L43 47"
          stroke={AFFECTED_STROKE}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (key === "three-gen") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <line x1="18" y1="12" x2="24" y2="12" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="21" y1="12" x2="21" y2="22" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="80" y1="12" x2="86" y2="12" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="83" y1="12" x2="83" y2="22" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="25" y1="26" x2="79" y2="26" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="52" y1="26" x2="52" y2="40" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />

        <SmallSquare x={10} y={8} />
        <SmallCircle cx={28} cy={12} />
        <SmallSquare x={72} y={8} />
        <SmallCircle cx={90} cy={12} />

        <SmallSquare x={17} y={22} />
        <SmallCircle cx={83} cy={26} />

        <polygon points="52,40 57,45 52,50 47,45" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.2" />
        <path
          d="M37 55 L45 47 M41 47 L47 45 L45 51"
          stroke={AFFECTED_STROKE}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (key === "affected-siblings") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <line x1="44" y1="15" x2="61" y2="15" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="52.5" y1="15" x2="52.5" y2="26" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="25" y1="26" x2="80" y2="26" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="25" y1="26" x2="25" y2="36" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="52.5" y1="26" x2="52.5" y2="36" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="80" y1="26" x2="80" y2="36" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />

        <rect x="34" y="10" width="10" height="10" rx="1.5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
        <circle cx="66" cy="15" r="5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />

        <rect x="20" y="36" width="10" height="10" rx="1.5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
        <polygon
          points="52.5,36 57.5,41 52.5,46 47.5,41"
          stroke={AFFECTED_STROKE}
          fill={AFFECTED_FILL}
          strokeWidth="1.5"
        />
        <circle cx="80" cy="41" r="5" stroke={AFFECTED_STROKE} fill={AFFECTED_FILL} strokeWidth="1.5" />
      </svg>
    );
  }

  if (key === "consanguineous") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <line x1="37" y1="16" x2="65" y2="16" stroke={AFFECTED_STROKE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="37" y1="20" x2="65" y2="20" stroke={AFFECTED_STROKE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="51" y1="20" x2="51" y2="35" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />

        <rect x="25" y="12" width="12" height="12" rx="1.5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
        <circle cx="71" cy="18" r="6" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
        <polygon points="51,35 57,41 51,47 45,41" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
      </svg>
    );
  }

  if (key === "cousin-marriage") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <line x1="50" y1="9" x2="54" y2="9" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="52" y1="9" x2="52" y2="18" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="34" y1="18" x2="70" y2="18" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="34" y1="18" x2="34" y2="24" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="70" y1="18" x2="70" y2="24" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />

        <SmallSquare x={42} y={5} />
        <SmallCircle cx={58} cy={9} />

        <line x1="20" y1="28" x2="30" y2="28" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="25" y1="28" x2="25" y2="36" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="74" y1="28" x2="84" y2="28" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="79" y1="28" x2="79" y2="36" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />

        <SmallCircle cx={16} cy={28} />
        <SmallSquare x={30} y={24} />
        <SmallCircle cx={70} cy={28} />
        <SmallSquare x={84} y={24} />

        <line x1="29" y1="38" x2="71" y2="38" stroke={AFFECTED_STROKE} strokeWidth="1.0" strokeLinecap="round" />
        <line x1="29" y1="42" x2="71" y2="42" stroke={AFFECTED_STROKE} strokeWidth="1.0" strokeLinecap="round" />
        <line x1="50" y1="42" x2="50" y2="50" stroke={STROKE_LINE} strokeWidth="1.2" strokeLinecap="round" />

        <SmallSquare x={21} y={36} />
        <SmallCircle cx={75} cy={40} />
        <SmallDiamond cx={50} cy={54} />
      </svg>
    );
  }

  if (key === "dominant-transmission") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <ThreeGenSkeletonLines />
        <SmallSquare x={30} y={6} affected />
        <SmallCircle cx={50} cy={10} />
        <SmallSquare x={18} y={20} />
        <SmallCircle cx={42} cy={24} affected />
        <SmallSquare x={58} y={20} />
        <SmallDiamond cx={38} cy={42} affected />
        <SmallCircle cx={66} cy={42} />
      </svg>
    );
  }

  if (key === "recessive-transmission") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <ThreeGenSkeletonLines />
        <SmallSquare x={30} y={6} />
        <circle cx="34" cy="10" r="1.2" fill={CARRIER_DOT} />
        <SmallCircle cx={50} cy={10} affected />
        <SmallSquare x={18} y={20} affected />
        <SmallCircle cx={42} cy={24} affected />
        <SmallSquare x={58} y={20} />
        <SmallDiamond cx={38} cy={42} affected />
        <SmallCircle cx={66} cy={42} affected />
      </svg>
    );
  }

  if (key === "x-linked-carrier") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <ThreeGenSkeletonLines />
        <SmallSquare x={30} y={6} affected />
        <SmallCircle cx={50} cy={10} />
        <circle cx="50" cy="10" r="1.2" fill={CARRIER_DOT} />
        <SmallSquare x={18} y={20} />
        <SmallCircle cx={42} cy={24} />
        <SmallSquare x={58} y={20} affected />
        <SmallSquare x={34} y={38} affected />
        <SmallCircle cx={66} cy={42} />
        <circle cx="66" cy="42" r="1.2" fill={CARRIER_DOT} />
      </svg>
    );
  }

  if (key === "x-linked-dominant") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <ThreeGenSkeletonLines />
        <SmallSquare x={30} y={6} affected />
        <SmallCircle cx={50} cy={10} />
        <SmallSquare x={18} y={20} />
        <SmallCircle cx={42} cy={24} affected />
        <SmallSquare x={58} y={20} />
        <SmallDiamond cx={38} cy={42} affected />
        <SmallCircle cx={66} cy={42} affected />
      </svg>
    );
  }

  if (key === "mitochondrial-transmission") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <ThreeGenSkeletonLines />
        <SmallSquare x={30} y={6} />
        <SmallCircle cx={50} cy={10} affected />
        <SmallSquare x={18} y={20} affected />
        <SmallCircle cx={42} cy={24} affected />
        <SmallSquare x={58} y={20} />
        <SmallDiamond cx={38} cy={42} affected />
        <SmallCircle cx={66} cy={42} affected />
      </svg>
    );
  }

  if (key === "y-linked-transmission") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <ThreeGenSkeletonLines />
        <SmallSquare x={30} y={6} affected />
        <SmallCircle cx={50} cy={10} />
        <SmallSquare x={18} y={20} affected />
        <SmallCircle cx={42} cy={24} />
        <SmallSquare x={58} y={20} affected />
        <SmallSquare x={34} y={38} affected />
        <SmallCircle cx={66} cy={42} />
      </svg>
    );
  }

  if (key === "incomplete-penetrance") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <ThreeGenSkeletonLines />
        <SmallSquare x={30} y={6} affected />
        <SmallCircle cx={50} cy={10} />
        <SmallSquare x={18} y={20} />
        <SmallCircle cx={42} cy={24} />
        <SmallSquare x={58} y={20} />
        <SmallDiamond cx={38} cy={42} affected />
        <SmallCircle cx={66} cy={42} />
      </svg>
    );
  }

  if (key === "imprinting-paternal") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <ThreeGenSkeletonLines />
        <SmallSquare x={30} y={6} affected />
        <SmallCircle cx={50} cy={10} />
        <SmallSquare x={18} y={20} />
        <SmallCircle cx={42} cy={24} />
        <SmallSquare x={58} y={20} />
        <SmallDiamond cx={38} cy={42} affected />
        <SmallCircle cx={66} cy={42} />
      </svg>
    );
  }

  if (key === "imprinting-maternal") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <ThreeGenSkeletonLines />
        <SmallSquare x={30} y={6} />
        <SmallCircle cx={50} cy={10} affected />
        <SmallSquare x={18} y={20} affected />
        <SmallCircle cx={42} cy={24} affected />
        <SmallSquare x={58} y={20} />
        <SmallDiamond cx={38} cy={42} />
        <SmallCircle cx={66} cy={42} affected />
      </svg>
    );
  }

  if (key === "pseudodominance") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <ThreeGenSkeletonLines />
        <SmallSquare x={30} y={6} affected />
        <SmallCircle cx={50} cy={10} />
        <circle cx="50" cy="10" r="1.2" fill={CARRIER_DOT} />
        <SmallSquare x={18} y={20} affected />
        <SmallCircle cx={42} cy={24} />
        <circle cx="42" cy="24" r="1.2" fill={CARRIER_DOT} />
        <SmallSquare x={58} y={20} />
        <circle cx="62" cy="24" r="1.2" fill={CARRIER_DOT} />
        <SmallDiamond cx={38} cy={42} affected />
        <SmallCircle cx={66} cy={42} />
        <circle cx="66" cy="42" r="1.2" fill={CARRIER_DOT} />
      </svg>
    );
  }

  if (key === "germline-mosaicism") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <line x1="44" y1="17" x2="61" y2="17" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="52.5" y1="17" x2="52.5" y2="28" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="25" y1="28" x2="80" y2="28" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="25" y1="28" x2="25" y2="38" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="52.5" y1="28" x2="52.5" y2="38" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="80" y1="28" x2="80" y2="38" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />

        <rect x="34" y="12" width="10" height="10" rx="1.5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
        <circle cx="66" cy="17" r="5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />

        <rect
          x="20"
          y="38"
          width="10"
          height="10"
          rx="1.5"
          stroke={AFFECTED_STROKE}
          fill={AFFECTED_FILL}
          strokeWidth="1.5"
        />
        <polygon
          points="52.5,38 57.5,43 52.5,48 47.5,43"
          stroke={AFFECTED_STROKE}
          fill={AFFECTED_FILL}
          strokeWidth="1.5"
        />
        <circle cx="80" cy="43" r="5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
      </svg>
    );
  }

  if (key === "de-novo") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <ThreeGenSkeletonLines />
        <SmallSquare x={30} y={6} />
        <SmallCircle cx={50} cy={10} />
        <SmallSquare x={18} y={20} />
        <SmallCircle cx={42} cy={24} />
        <SmallSquare x={58} y={20} />
        <SmallDiamond cx={38} cy={42} affected />
        <SmallCircle cx={66} cy={42} />
      </svg>
    );
  }

  if (key === "twins-template") {
    return (
      <svg {...COMMON_SVG_PROPS}>
        <line x1="42" y1="13" x2="63" y2="13" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="52.5" y1="13" x2="52.5" y2="24" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />

        <line x1="52.5" y1="24" x2="30" y2="40" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="52.5" y1="24" x2="48" y2="40" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="38.5" y1="31" x2="40" y2="31" stroke={STROKE_LINE} strokeWidth="1.5" />

        <line x1="52.5" y1="24" x2="65" y2="40" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="52.5" y1="24" x2="80" y2="40" stroke={STROKE_LINE} strokeWidth="1.5" strokeLinecap="round" />

        <rect x="32" y="8" width="10" height="10" rx="1.5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
        <circle cx="68" cy="13" r="5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />

        <rect x="25" y="40" width="10" height="10" rx="1.5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
        <rect x="43" y="40" width="10" height="10" rx="1.5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />

        <circle cx="65" cy="45" r="5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
        <circle cx="80" cy="45" r="5" stroke={STROKE_NORMAL} fill={FILL_CARD} strokeWidth="1.5" />
      </svg>
    );
  }

  return null;
}
