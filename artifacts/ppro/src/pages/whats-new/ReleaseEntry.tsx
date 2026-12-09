import type { ReleaseNote } from "@/pages/whats-new/whats-new-data";

const DOT_RING: Record<ReleaseNote["tone"], string> = {
  latest: "border-primary",
  standard: "border-border",
  faded: "border-border",
};

const DOT_FILL: Record<ReleaseNote["tone"], string> = {
  latest: "bg-primary",
  standard: "bg-primary/60",
  faded: "bg-muted-foreground/30",
};

const BULLET: Record<ReleaseNote["tone"], string> = {
  latest: "text-primary",
  standard: "text-primary",
  faded: "text-muted-foreground/60",
};

/** One version in the timeline: its dot, version name, date and bullet list. */
export function ReleaseEntry({ release }: { release: ReleaseNote }) {
  const { tone } = release;
  return (
    <div className="relative">
      <div className={`absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full border ${DOT_RING[tone]} bg-background flex items-center justify-center`}>
        <span className={`w-1.5 h-1.5 rounded-full ${DOT_FILL[tone]}`} />
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-foreground">Version {release.version}</span>
        {tone === "latest" && (
          <span className="bg-primary/10 text-primary text-[10px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">Latest</span>
        )}
      </div>
      <p className="text-[10px] text-muted-foreground mt-0.5">{release.date}</p>
      <ul className="mt-3 space-y-2 text-xs text-muted-foreground leading-relaxed">
        {release.items.map((item) => (
          <li key={item.title} className="flex items-start gap-2">
            <span className={`${BULLET[tone]} font-bold select-none mt-0.5`}>•</span>
            <span><strong>{item.title}:</strong> {item.body}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
