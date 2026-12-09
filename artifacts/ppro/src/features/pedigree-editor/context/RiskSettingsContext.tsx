import { createContext, useContext, useState, type ReactNode } from "react";
import { readPenetranceInput } from "@/lib/risk-penetrance";
import type { RiskSettings } from "@/lib/risk-settings-canvas";

// Risk settings typed in the risk calculator panel. They sit above the panel,
// so they stay when the panel is closed and reopened, and the clinical report
// export reads the same values.
export interface RiskSettingsValue {
  // Population carrier frequency as a fraction, such as 0.02 for 1 in 50. undefined means not set.
  carrierFrequency: number | undefined;
  setCarrierFrequency: (value: number | undefined) => void;
  // The penetrance box text, kept as typed so an invalid entry stays visible.
  penetranceText: string;
  setPenetranceText: (text: string) => void;
  // Penetrance as a fraction, such as 0.8 for 80%. undefined when the box is empty or invalid.
  penetrance: number | undefined;
}

const RiskSettingsContext = createContext<RiskSettingsValue | null>(null);

// The box shows a percentage, such as "80" for 0.8. Rounding removes floating-point noise such as 0.33 × 100.
function percentText(penetrance: number | undefined): string {
  return penetrance === undefined ? "" : String(Number((penetrance * 100).toFixed(6)));
}

// With `stored` (the pedigree canvas values), those are what the panel shows, and each change is passed to
// `onStoredChange` so the canvas holds it. Without `stored`, the values are kept in memory while the provider is mounted.
export function RiskSettingsProvider({ stored, onStoredChange, children }: {
  stored?: RiskSettings;
  onStoredChange?: (next: RiskSettings) => void;
  children: ReactNode;
}) {
  const [memory, setMemory] = useState<RiskSettings>({});
  const current = stored ?? memory;
  const [penetranceText, setPenetranceText] = useState(() => percentText(current.penetrance));

  // When the saved penetrance changes from outside (such as an undo), the box follows it. This runs during render,
  // not in an effect, and only when the saved value changes, so the box is not overwritten while the user types.
  const [lastPenetrance, setLastPenetrance] = useState(current.penetrance);
  if (lastPenetrance !== current.penetrance) {
    setLastPenetrance(current.penetrance);
    const typed = readPenetranceInput(penetranceText);
    const typedValue = typed.status === "set" ? typed.value : undefined;
    if (typedValue !== current.penetrance) setPenetranceText(percentText(current.penetrance));
  }

  const update = (patch: RiskSettings) => {
    const next = { ...current, ...patch };
    setMemory(next);
    onStoredChange?.(next);
  };

  const value: RiskSettingsValue = {
    carrierFrequency: current.carrierFrequency,
    setCarrierFrequency: (carrierFrequency) => update({ carrierFrequency }),
    penetranceText,
    setPenetranceText: (text) => {
      setPenetranceText(text);
      const typed = readPenetranceInput(text);
      update({ penetrance: typed.status === "set" ? typed.value : undefined });
    },
    penetrance: current.penetrance,
  };

  return <RiskSettingsContext.Provider value={value}>{children}</RiskSettingsContext.Provider>;
}

export function useRiskSettings(): RiskSettingsValue {
  const value = useContext(RiskSettingsContext);
  if (!value) throw new Error("useRiskSettings must be used within a RiskSettingsProvider");
  return value;
}
