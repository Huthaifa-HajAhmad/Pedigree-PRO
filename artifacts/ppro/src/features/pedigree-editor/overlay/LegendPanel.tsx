import { useState, useEffect } from "react";
import { BookOpen } from "lucide-react";
import { ExpandedLegendCard } from "./legend/ExpandedLegendCard";
import { groupLegendEntries } from "./legend/legend-categories";
import { PublicationLegendModal } from "./legend/PublicationLegendModal";
import type { LegendEntry } from "./legend/types";

/** Keeps the open/closed state. The parent controls it when `controlledExpanded` is given. */
function useLegendExpansion(controlledExpanded: boolean | undefined, onToggle: ((value: boolean) => void) | undefined) {
  const [internalExpanded, setInternalExpanded] = useState(false);
  const isControlled = controlledExpanded !== undefined;
  const expanded = isControlled ? controlledExpanded : internalExpanded;
  const setExpanded = (v: boolean) => {
    if (onToggle) onToggle(v);
    if (!isControlled) setInternalExpanded(v);
  };
  return { expanded, isControlled, setExpanded };
}

/** Closes the publication modal when the user presses Escape while it is open. */
function useEscapeToClose(open: boolean, setOpen: (v: boolean) => void) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, setOpen]);
}

export function LegendPanel({ entries, expanded: controlledExpanded, onToggle, className = "" }: {
  entries: LegendEntry[];
  expanded?: boolean;
  onToggle?: (value: boolean) => void;
  className?: string;
}) {
  const [showPubModal, setShowPubModal] = useState(false);
  const { expanded, isControlled, setExpanded } = useLegendExpansion(controlledExpanded, onToggle);
  useEscapeToClose(showPubModal, setShowPubModal);

  if (entries.length === 0) return null;

  const publicationModal = showPubModal ? (
    <PublicationLegendModal categories={groupLegendEntries(entries)} onClose={() => setShowPubModal(false)} />
  ) : null;

  if (!expanded) {
    return (
      <>
        <button
          type="button"
          aria-label="Open legend"
          onClick={() => setExpanded(true)}
          className={`absolute bottom-4 left-4 z-10 rounded-lg border border-border/50 bg-popover/95 backdrop-blur-sm shadow-lg p-2 hover:bg-accent transition-colors ${className}`}
        >
          <BookOpen className="w-4 h-4 text-muted-foreground" />
        </button>
        {publicationModal}
      </>
    );
  }

  return (
    <>
      <ExpandedLegendCard
        entries={entries}
        className={className}
        isControlled={isControlled}
        onCollapse={() => setExpanded(false)}
        onOpenPublication={() => setShowPubModal(true)}
      />
      {publicationModal}
    </>
  );
}
