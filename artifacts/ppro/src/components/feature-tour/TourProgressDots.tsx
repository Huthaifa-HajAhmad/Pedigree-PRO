/** The row of small buttons at the top that show which slide is open and jump to any slide. */
export function TourProgressDots({ count, current, onSelect }: { count: number; current: number; onSelect: (index: number) => void }) {
  return (
    <div className="flex items-center gap-1.5 mb-6">
      {Array.from({ length: count }, (_, i) => (
        <button
          type="button"
          key={i}
          onClick={() => onSelect(i)}
          aria-label={`Go to slide ${i + 1}`}
          className={`h-1.5 rounded-full transition-all duration-300 ${i === current ? "w-8 bg-primary" : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50"}`}
        />
      ))}
    </div>
  );
}
