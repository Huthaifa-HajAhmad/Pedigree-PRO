import { ArrowRight, ArrowLeft, ShieldAlert, Sparkles, Check, Plus, Activity, Grid } from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { safeSetItem } from "@/lib/safe-local-storage";

interface FeatureTourModalProps {
  open: boolean;
  onClose: () => void;
}

interface Slide {
  title: string;
  desc: string;
  icon: React.ReactNode;
  features: { title: string; desc: string }[];
}

const SLIDES: Slide[] = [
  {
    title: "Welcome to the canvas editor",
    desc: "Learn how to use the editor toolbar and canvas interaction tools to build family trees quickly.",
    icon: <Sparkles className="w-5 h-5 text-primary" aria-hidden="true" />,
    features: [
      {
        title: "Dynamic canvas",
        desc: "Zoom with trackpad pinch or Ctrl + mouse wheel, drag the canvas while holding Space, or toggle snap guides.",
      },
      {
        title: "Version timeline",
        desc: "Save historical drafts with the save button or auto-saving, and restore them using the Version Timeline.",
      },
      {
        title: "Canvas settings",
        desc: "Customize node border colors, default spacing gaps, and toggle generation labels in the Canvas Settings sidebar.",
      },
    ],
  },
  {
    title: "Adding symbols",
    desc: "Use the left-most group of tools on the toolbar to add nodes or customize patient phenotypes.",
    icon: <Plus className="w-5 h-5 text-primary" aria-hidden="true" />,
    features: [
      {
        title: "Symbol quick-add",
        desc: "Click Male, Female, or Unknown to place a node, or use shortcuts: M (Male), F (Female), U (Unknown), S (SAB), R (Partner), B (Sibling).",
      },
      {
        title: "Clinical status",
        desc: "Select a node to toggle Affected, Carrier, Deceased, or Proband status from the Properties sidepanel.",
      },
      {
        title: "Quick annotations",
        desc: "Double-click any empty canvas space to create a text annotation, or drag to position them relative to nodes.",
      },
    ],
  },
  {
    title: "Linking relationships",
    desc: "Toggle relationship linking modes on the toolbar to create couple or parent-child lines.",
    icon: <Activity className="w-5 h-5 text-primary" aria-hidden="true" />,
    features: [
      {
        title: "Connection tool",
        desc: "Select a link type (Couple, Parent-Child, Consanguinity) and click the source and destination symbols.",
      },
      {
        title: "Twin tool",
        desc: "Click the Twin button, select two siblings, and designate them as Identical or Fraternal twins.",
      },
      {
        title: "Keyboard linking",
        desc: "Hold Ctrl and drag from one symbol to another to quickly draw relationship lines.",
      },
    ],
  },
  {
    title: "Layout and spacing",
    desc: "Use smart layout tools on the toolbar to align coordinates and resolve node overlaps automatically.",
    icon: <Grid className="w-5 h-5 text-primary" aria-hidden="true" />,
    features: [
      {
        title: "Auto-layout",
        desc: "Click the 'Auto-Layout' button (or press L) to re-arrange nodes cleanly according to clinical standards.",
      },
      {
        title: "Live layout",
        desc: "Enable 'Live Layout' from settings to automatically re-route and position symbols as you draw.",
      },
      {
        title: "Generation rail",
        desc: "Drag the vertical Roman numeral rail on the left to adjust horizontal positioning offset.",
      },
    ],
  },
  {
    title: "Diagnostics and sharing",
    desc: "Analyze pedigree health and collaborate securely using clinical panel options.",
    icon: <ShieldAlert className="w-5 h-5 text-primary" aria-hidden="true" />,
    features: [
      {
        title: "Validation panel",
        desc: "Check real-time clinical errors (e.g. gender conflicts, generational cycles) and focus directly on problem nodes.",
      },
      {
        title: "Risk calculator",
        desc: "Select any node as an index patient to compute Autosomal Dominant or Recessive inheritance risk probabilities.",
      },
      {
        title: "Secure sharing",
        desc: "Hybrid-encrypt pedigrees via zero-knowledge relay links or export reports in PDF, PPTX, PNG, and native formats.",
      },
    ],
  },
];

export function FeatureTourModal({ open, onClose }: FeatureTourModalProps) {
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    if (open) setCurrentSlide(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && currentSlide < SLIDES.length - 1) {
        setCurrentSlide((prev) => prev + 1);
      } else if (e.key === "ArrowLeft" && currentSlide > 0) {
        setCurrentSlide((prev) => prev - 1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, currentSlide]);

  const handleComplete = useCallback(() => {
    safeSetItem("ppro_feature_tour_seen", "true");
    onClose();
  }, [onClose]);

  const handleNext = () => {
    if (currentSlide < SLIDES.length - 1) {
      setCurrentSlide((prev) => prev + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (currentSlide > 0) {
      setCurrentSlide((prev) => prev - 1);
    }
  };

  const slide = SLIDES[currentSlide]!;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) handleComplete();
      }}
    >
      <DialogContent className="max-w-lg">
        <div className="flex items-center gap-1.5 pr-9">
          {SLIDES.map((_, i) => (
            <button
              type="button"
              key={i}
              onClick={() => setCurrentSlide(i)}
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === currentSlide ? "step" : undefined}
              className={`h-1.5 rounded-full transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                i === currentSlide ? "w-7 bg-primary" : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50"
              }`}
            />
          ))}
          <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">
            {currentSlide + 1} / {SLIDES.length}
          </span>
        </div>

        <DialogHeader className="pr-0">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              {slide.icon}
            </div>
            <div className="space-y-1 min-w-0">
              <DialogTitle>{slide.title}</DialogTitle>
              <DialogDescription>{slide.desc}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-2.5">
          {slide.features.map((f, idx) => (
            <div key={idx} className="flex gap-3 p-3 rounded-lg border border-border bg-muted/40">
              <div className="w-5 h-5 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-3 h-3 text-primary" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-semibold text-foreground leading-snug">{f.title}</h4>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <DialogFooter className="pt-1">
          {currentSlide > 0 ? (
            <Button type="button" variant="outline" size="sm" onClick={handleBack}>
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back
            </Button>
          ) : (
            <Button type="button" variant="outline" size="sm" onClick={handleComplete}>
              Skip
            </Button>
          )}
          <Button type="button" size="sm" onClick={handleNext}>
            {currentSlide === SLIDES.length - 1 ? "Finish tour" : "Next step"}
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
