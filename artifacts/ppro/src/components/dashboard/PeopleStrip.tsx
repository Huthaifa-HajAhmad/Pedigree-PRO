import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const MAX_CELLS = 24;

function cellColour(affected: boolean, selected: boolean): string {
  if (selected) return affected ? "bg-primary" : "bg-primary/20";
  return affected ? "bg-foreground/60" : "bg-foreground/15";
}

/** One small block per person, oldest generation first. Filled blocks are people marked affected. */
export function PeopleStrip({ people, selected }: { people: PedigreeNode[]; selected: boolean }) {
  const hiddenCount = people.length - MAX_CELLS;
  return (
    <span className="flex-1 flex items-center gap-[3px] min-w-0" aria-hidden="true">
      {people.slice(0, MAX_CELLS).map((person) => (
        <span
          key={person.id}
          className={`h-2.5 flex-1 max-w-1.5 rounded-[2px] ${cellColour(person.affected, selected)}`}
        />
      ))}
      {hiddenCount > 0 && <span className="pl-1 text-[11px] text-muted-foreground">+{hiddenCount}</span>}
    </span>
  );
}
