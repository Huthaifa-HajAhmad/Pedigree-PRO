import { X } from "lucide-react";
import { TOUR_SLIDES } from "@/components/feature-tour/tour-slides";
import { useTourNavigation } from "@/components/feature-tour/use-tour-navigation";
import { TourSlideContent } from "@/components/feature-tour/TourSlideContent";
import { TourNavButtons } from "@/components/feature-tour/TourNavButtons";
import { TourProgressDots } from "@/components/feature-tour/TourProgressDots";

interface FeatureTourModalProps {
  open: boolean;
  onClose: () => void;
}

export function FeatureTourModal({ open, onClose }: FeatureTourModalProps) {
  const { currentSlide, setCurrentSlide, handleNext, handleBack, handleComplete } = useTourNavigation(open, onClose);

  if (!open) return null;

  const slide = TOUR_SLIDES[currentSlide]!;

  return (
    <div role="dialog" aria-modal="true" aria-label="Feature tour" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg border border-border bg-card rounded-2xl shadow-2xl p-6 flex flex-col items-center justify-between relative overflow-hidden transition-all duration-300"
        style={{ minHeight: "460px" }}
      >
        {/* Top ambient glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 bg-primary/10 rounded-full filter blur-[40px] -z-10" />

        {/* Close Button */}
        <button
          type="button"
          onClick={handleComplete}
          aria-label="Skip Tour"
          className="absolute top-4 right-4 text-muted-foreground hover:text-foreground p-1 hover:bg-accent rounded-md transition-all focus:outline-none focus:ring-1 focus:ring-ring"
        >
          <X className="w-4 h-4" />
        </button>

        <TourProgressDots count={TOUR_SLIDES.length} current={currentSlide} onSelect={setCurrentSlide} />

        <TourSlideContent slide={slide} />

        <TourNavButtons
          isFirst={currentSlide === 0}
          isLast={currentSlide === TOUR_SLIDES.length - 1}
          onBack={handleBack}
          onSkip={handleComplete}
          onNext={handleNext}
        />
      </div>
    </div>
  );
}
