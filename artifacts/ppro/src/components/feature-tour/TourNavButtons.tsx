import { ArrowRight, ArrowLeft } from "lucide-react";

/** Skip or Back on the left, and Next or Finish on the right. */
export function TourNavButtons({
  isFirst, isLast, onBack, onSkip, onNext,
}: {
  isFirst: boolean;
  isLast: boolean;
  onBack: () => void;
  onSkip: () => void;
  onNext: () => void;
}) {
  return (
    <div className="w-full flex gap-3 max-w-sm mt-2">
      {!isFirst ? (
        <button
          type="button"
          onClick={onBack}
          className="flex items-center justify-center gap-2 px-4 py-2 border border-border bg-card hover:bg-accent text-xs font-semibold rounded-lg transition-colors focus:outline-none focus:ring-1 focus:ring-ring shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
      ) : (
        <button
          type="button"
          onClick={onSkip}
          className="flex items-center justify-center px-4 py-2 border border-border bg-card hover:bg-accent text-xs font-semibold rounded-lg text-muted-foreground hover:text-foreground transition-colors focus:outline-none focus:ring-1 focus:ring-ring shrink-0"
        >
          Skip
        </button>
      )}

      <button
        type="button"
        onClick={onNext}
        className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold rounded-lg shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20"
      >
        {isLast ? "Finish Tour" : "Next Step"}
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
