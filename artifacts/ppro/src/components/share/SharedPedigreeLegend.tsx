/** Explains the basic symbols on a read-only shared chart. */
export function SharedPedigreeLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-2 border-t flex-shrink-0 bg-card">
      {[
        { shape: "square", label: "Male" },
        { shape: "circle", label: "Female" },
        { shape: "diamond", label: "Unknown" },
        { shape: "filled", label: "Affected" },
      ].map(({ shape, label }) => (
        <div key={label} className="flex items-center gap-1.5">
          <svg width="14" height="14" viewBox="-7 -7 14 14">
            {shape === "square" && (
              <rect
                x="-5"
                y="-5"
                width="10"
                height="10"
                fill="none"
                stroke="hsl(var(--foreground) / 0.45)"
                strokeWidth="1.2"
                rx="1"
              />
            )}
            {shape === "circle" && (
              <circle cx="0" cy="0" r="5" fill="none" stroke="hsl(var(--foreground) / 0.45)" strokeWidth="1.2" />
            )}
            {shape === "diamond" && (
              <polygon
                points="0,-5 5,0 0,5 -5,0"
                fill="none"
                stroke="hsl(var(--foreground) / 0.45)"
                strokeWidth="1.2"
              />
            )}
            {shape === "filled" && (
              <circle
                cx="0"
                cy="0"
                r="5"
                fill="hsl(var(--primary) / 0.2)"
                stroke="hsl(var(--primary))"
                strokeWidth="1.2"
              />
            )}
          </svg>
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
      ))}
      <span className="ml-auto text-xs text-muted-foreground opacity-50">View-only · Shared via Pedigree PRO</span>
    </div>
  );
}
