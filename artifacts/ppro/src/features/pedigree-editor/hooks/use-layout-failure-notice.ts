import { useEffect, useRef } from "react";
import { toast } from "@/hooks/use-toast";
import type { LayoutConflict } from "@/lib/layout-bounds";

const MAX_NAMES_SHOWN = 5;

/** Adds the people named in the notice, such as ": Ann, Bo", or nothing when there are none. */
function namesPart(names: string[]): string {
  if (names.length === 0) return "";
  const more = names.length - MAX_NAMES_SHOWN;
  const shown = names.slice(0, MAX_NAMES_SHOWN).join(", ");
  return `: ${shown}${more > 0 ? ` and ${more} more` : ""}`;
}

/** The notice text for a failed layout. It names the people involved and says what to do next. */
export function layoutFailureDescription(reason: LayoutConflict["reason"], names: string[]): string {
  if (reason === "document_bounds_exceeded") {
    return `Outside the document size${namesPart(names)}. Enlarge the document size, or move them inside it, then try again.`;
  }
  return `Pinned people are in the way${namesPart(names)}. Move or unpin them, then try again.`;
}

/** Shows one notice per failed layout. The reason picks the wording. */
export function useLayoutFailureNotice(count: number, reason: LayoutConflict["reason"] | null, names: string[]) {
  const reported = useRef(0);
  useEffect(() => {
    const previous = reported.current;
    reported.current = count;
    if (!reason) return;
    const description = layoutFailureDescription(reason, names);
    for (let index = previous; index < count; index++) {
      toast({ title: "Unable to arrange pedigree", description, variant: "destructive" });
    }
  }, [count, reason, names]);
}
