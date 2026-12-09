import { useEffect, useState } from "react";
import { safeSetItem } from "@/lib/safe-local-storage";
import { TOUR_SLIDES } from "@/components/feature-tour/tour-slides";

/** Current slide, keyboard navigation (arrows and Escape) and the Back / Next / Finish actions. */
export function useTourNavigation(open: boolean, onClose: () => void) {
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    if (open) setCurrentSlide(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && currentSlide < TOUR_SLIDES.length - 1) setCurrentSlide(prev => prev + 1);
      if (e.key === "ArrowLeft" && currentSlide > 0) setCurrentSlide(prev => prev - 1);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, currentSlide, onClose]);

  const handleComplete = () => {
    safeSetItem("ppro_feature_tour_seen", "true");
    onClose();
  };

  const handleNext = () => {
    if (currentSlide < TOUR_SLIDES.length - 1) {
      setCurrentSlide(prev => prev + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (currentSlide > 0) {
      setCurrentSlide(prev => prev - 1);
    }
  };

  return { currentSlide, setCurrentSlide, handleNext, handleBack, handleComplete };
}
