import { Square, Circle, Diamond, Triangle } from "lucide-react";
import { SiblingEntry, renderMiniTraitIcon } from "./types";

/** The sex icon and name shown for the current node, which cannot be edited in the list. */
export function SourceSexValue({ type }: { type: SiblingEntry["type"] }) {
  return (
    <>
      {type === "male" ? (
        <Square className="w-3.5 h-3.5 text-sky-500/70 stroke-[2.5px]" />
      ) : type === "female" ? (
        <Circle className="w-3.5 h-3.5 text-pink-500/70 stroke-[2.5px]" />
      ) : type === "sab" ? (
        <Triangle className="w-3.5 h-3.5 text-slate-500/70 stroke-[2.5px]" />
      ) : (
        <Diamond className="w-3.5 h-3.5 text-slate-500/70 stroke-[2.5px]" />
      )}
      <span className="capitalize">{type}</span>
    </>
  );
}

/** The trait chips shown for the current node, or "Normal" when it has no traits. */
export function SourceTraitChips({ sibling }: { sibling: SiblingEntry }) {
  const active = [
    sibling.affected && { label: "Affected", key: "affected" },
    sibling.carrier && { label: "Carrier", key: "carrier" },
    sibling.deceased && { label: "Deceased", key: "deceased" },
    sibling.proband && { label: "Proband", key: "proband" },
  ].filter((t): t is { label: string; key: string } => !!t);
  if (active.length === 0) return <span className="italic text-muted-foreground/40">Normal</span>;
  return (
    <div className="flex items-center gap-1">
      {active.map((t) => (
        <span key={t.key} className="inline-flex items-center gap-1 bg-primary/5 text-primary/70 border border-primary/10 px-1 py-0.5 rounded text-[9px] font-bold">
          {renderMiniTraitIcon(sibling.type, t.key as any, 10)}
          <span>{t.label}</span>
        </span>
      ))}
    </div>
  );
}
