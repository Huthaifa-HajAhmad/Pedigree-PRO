import type { Dispatch, SetStateAction } from "react";
import { ToggleSwitch } from "./ToggleSwitch";

/** The "Live Layout" switch. Turning it on arranges the canvas straight away. */
export function LayoutModeRow({
  liveLayout, setLiveLayout, runAutoLayout,
}: {
  liveLayout: boolean;
  setLiveLayout: Dispatch<SetStateAction<boolean>>;
  runAutoLayout: (respectPinned: boolean, isManual?: boolean, selectedOnly?: boolean) => void;
}) {
  return (
    <div className="border-b border-border">
      <button
        type="button"
        onClick={() => {
          setLiveLayout((v) => !v);
          if (!liveLayout) runAutoLayout(true, true);
        }}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-accent/50 transition-colors text-left"
      >
        <div>
          <div className="text-xs font-semibold text-foreground">Live Layout</div>
          <div className="text-[11px] text-muted-foreground">Auto-arrange as you add connections</div>
        </div>
        <ToggleSwitch on={liveLayout} />
      </button>
    </div>
  );
}
