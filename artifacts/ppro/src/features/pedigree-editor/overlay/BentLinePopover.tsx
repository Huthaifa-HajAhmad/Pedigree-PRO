import { ArrowLeftRight, LayoutGrid, MoveHorizontal, UnfoldHorizontal } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import type { BentLineTarget } from "@/features/pedigree-editor/hooks/use-bent-line-fixes";
import type { BentLineFix } from "@/lib/bent-line-fixes";

const ICONS = { shift: MoveHorizontal, flip: ArrowLeftRight, widen: UnfoldHorizontal, tidy: LayoutGrid };

const people = (count: number) => (count === 1 ? "1 person" : `${count} people`);

function describeFix(fix: BentLineFix, children: string, nameOf: (id: string) => string) {
  const count = fix.positions.size;
  switch (fix.kind) {
    case "shift":
      return { title: `Move ${children} into line`, detail: "There is free space under the parents." };
    case "flip":
      return {
        title: fix.flipped
          .map((f) => `Move ${nameOf(f.partnerId)} to the other side of ${nameOf(f.spouseId)}`)
          .join(" and "),
        detail: "This frees the space. Their numbers may swap.",
      };
    case "widen":
      return {
        title: "Make room",
        detail: `Moves ${people(count)} and keeps everyone's order. A later edit may close the gap again.`,
      };
    case "tidy":
      return {
        title: "Tidy the whole chart",
        detail: `Arranges everyone who is not pinned. Moves ${people(count)}.`,
      };
  }
}

export function BentLinePopover({
  target,
  fixes,
  hasPinned,
  labels,
  onApply,
  onClose,
}: {
  target: BentLineTarget;
  fixes: BentLineFix[];
  hasPinned: boolean;
  labels: Map<string, string>;
  onApply: (fix: BentLineFix) => void;
  onClose: () => void;
}) {
  const nameOf = (id: string) => labels.get(id) || "this person";
  const children = target.childIds.length === 1 ? nameOf(target.childIds[0]!) : `${target.childIds.length} children`;

  return (
    <Popover open onOpenChange={(open) => !open && onClose()}>
      <PopoverAnchor className="fixed size-0" style={{ left: target.x, top: target.y }} />
      <PopoverContent
        side="right"
        align="center"
        sideOffset={16}
        collisionPadding={12}
        aria-label="Straighten this line"
        data-testid="bent-line-popover"
        className="w-[300px] p-2"
      >
        <div className="px-2 pb-2 pt-1">
          <p className="text-xs font-semibold text-foreground">Bent line to {children}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {fixes.length > 0 ? "Choose how to straighten it. You can undo it." : noFixText(hasPinned)}
          </p>
        </div>
        {fixes.map((fix) => {
          const { title, detail } = describeFix(fix, children, nameOf);
          const Icon = ICONS[fix.kind];
          return (
            <button
              key={fix.kind}
              type="button"
              onClick={() => onApply(fix)}
              className="flex min-h-11 w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left transition-colors duration-150 hover:bg-muted focus-visible:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>
                <span className="block text-xs font-medium text-foreground">{title}</span>
                <span className="block text-[11px] text-muted-foreground">{detail}</span>
              </span>
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}

function noFixText(hasPinned: boolean): string {
  return hasPinned
    ? "No automatic fix works. A pinned person may be in the way: unpin them and try again."
    : "No automatic fix works here. Try dragging the parents or the child.";
}
