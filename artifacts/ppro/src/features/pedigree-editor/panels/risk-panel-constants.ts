import type { InheritanceMode } from "@/lib/risk-calculator";

export const MODES: { id: InheritanceMode; label: string; title: string }[] = [
  { id: "AD",  label: "AD",  title: "Autosomal Dominant"   },
  { id: "AR",  label: "AR",  title: "Autosomal Recessive"  },
  { id: "XLR", label: "XLR", title: "X-Linked Recessive"   },
  { id: "XLD", label: "XLD", title: "X-Linked Dominant"    },
];

export const TIER_COLORS = {
  low:      { bar: "hsl(var(--primary))", text: "hsl(var(--primary))" },
  moderate: { bar: "hsl(var(--warning))", text: "hsl(var(--warning))" },
  high:     { bar: "hsl(var(--destructive))", text: "hsl(var(--destructive))" },
};

export const CARRIER_RATES = [
  { label: "Generic Recessive (1/50)", value: 1 / 50 },
  { label: "Cystic Fibrosis (1/25)", value: 1 / 25 },
  { label: "Spinal Muscular Atrophy (1/40)", value: 1 / 40 },
  { label: "Sickle Cell Disease (1/12)", value: 1 / 12 },
  { label: "Custom Rate", value: -1 },
];
