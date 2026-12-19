import { PanelLeftClose } from "lucide-react";

function PanelTitleBar({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-center justify-between px-3 py-2 border-b border-border gap-2">
      <span className="text-sm font-semibold tracking-tight text-foreground">Family Interview</span>
      <button
        type="button"
        data-testid="button-close-family-panel"
        onClick={onClose}
        aria-label="Close family panel"
        title="Collapse family panel"
        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
      >
        <PanelLeftClose className="w-4 h-4" />
      </button>
    </div>
  );
}

function PanelModeTabs({
  mode,
  onModeChange,
}: {
  mode: "listen" | "sweep";
  onModeChange: (mode: "listen" | "sweep") => void;
}) {
  return (
    <div role="tablist" aria-label="Interview mode" className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-muted">
      <button
        type="button"
        role="tab"
        aria-selected={mode === "listen"}
        data-testid="tab-family-listen"
        onClick={() => onModeChange("listen")}
        className={`min-h-[44px] rounded-md text-xs font-semibold transition-colors ${
          mode === "listen" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        Listen
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === "sweep"}
        data-testid="tab-family-sweep"
        onClick={() => onModeChange("sweep")}
        className={`min-h-[44px] rounded-md text-xs font-semibold transition-colors ${
          mode === "sweep" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        Sweep
      </button>
    </div>
  );
}

function SweepProgressBar({
  answered,
  total,
  pct,
  onNextQuestion,
}: {
  answered: number;
  total: number;
  pct: number;
  onNextQuestion: () => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground font-medium" data-testid="family-sweep-progress">
          {answered} of {total} asked
        </span>
        <button
          type="button"
          data-testid="button-next-question"
          onClick={onNextQuestion}
          className="min-h-[44px] px-2 rounded text-primary font-semibold hover:bg-primary/10 transition-colors"
        >
          Next question ▸
        </button>
      </div>
      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
        <div className="h-full bg-primary transition-all duration-200" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export interface FamilyPanelHeaderProps {
  mode: "listen" | "sweep";
  answered: number;
  total: number;
  pct: number;
  onClose: () => void;
  onModeChange: (mode: "listen" | "sweep") => void;
  onNextQuestion: () => void;
}

export function FamilyPanelHeader({
  mode,
  answered,
  total,
  pct,
  onClose,
  onModeChange,
  onNextQuestion,
}: FamilyPanelHeaderProps) {
  return (
    <>
      <PanelTitleBar onClose={onClose} />
      <div className="px-3 pt-2.5 pb-2 border-b border-border space-y-2">
        <PanelModeTabs mode={mode} onModeChange={onModeChange} />
        <SweepProgressBar answered={answered} total={total} pct={pct} onNextQuestion={onNextQuestion} />
      </div>
    </>
  );
}
