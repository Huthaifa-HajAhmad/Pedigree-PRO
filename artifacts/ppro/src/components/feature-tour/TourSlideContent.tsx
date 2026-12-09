import { Check } from "lucide-react";
import type { TourSlide } from "@/components/feature-tour/tour-slides";

/** The icon, title, description and feature checklist for one tour slide. */
export function TourSlideContent({ slide }: { slide: TourSlide }) {
  return (
    <div className="w-full flex-1 flex flex-col items-center text-center animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className={`w-14 h-14 rounded-2xl ${slide.bgColor} flex items-center justify-center mb-4 shadow-sm`}>
        {slide.icon}
      </div>

      <h2 className="text-lg font-bold tracking-tight text-foreground">
        {slide.title}
      </h2>

      <p className="text-muted-foreground text-xs mt-1.5 max-w-sm leading-normal">
        {slide.desc}
      </p>

      {/* Features Checklist */}
      <div className="w-full space-y-3 my-5 text-left max-w-sm">
        {slide.features.map((f, idx) => (
          <div key={idx} className="flex gap-3 p-2.5 rounded-lg border border-border/40 bg-muted/10">
            <div className={`w-5 h-5 rounded-full ${slide.bgColor} flex items-center justify-center shrink-0 mt-0.5`}>
              <Check className={`w-3 h-3 ${slide.color}`} />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-semibold text-foreground leading-snug">{f.title}</h4>
              <p className="text-[10px] text-muted-foreground leading-normal mt-0.5">{f.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
