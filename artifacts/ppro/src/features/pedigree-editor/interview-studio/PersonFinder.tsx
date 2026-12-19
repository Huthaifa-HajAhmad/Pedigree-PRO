import { Search, ChevronDown } from "lucide-react";
import { useState } from "react";
import { PedigreeSymbolGlyph } from "../panels/family-interview/PedigreeSymbolGlyph";
import type { InterviewTopHudProps } from "./InterviewTopHud";
import { MoveHandle } from "./MoveHandle";
import { getInterviewClinicalStatus } from "./interview-status";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";

export function PersonFinder({
  canvas,
  autoLabels,
  selectedId,
  onSelectNode,
}: Pick<InterviewTopHudProps, "canvas" | "autoLabels" | "selectedId" | "onSelectNode">) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = canvas.nodes.find((n) => n.id === selectedId);
  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          data-testid="find-person"
          type="button"
          aria-label="Find a family member"
          className="flex min-w-0 max-w-80 flex-1 h-11 items-center gap-2 rounded-lg bg-muted px-3 text-sm hover:bg-accent"
        >
          <Search size={16} className="shrink-0 text-muted-foreground" />
          <span className="truncate">{current?.label || "Find a person"}</span>
          <span className="ml-auto font-mono text-xs text-muted-foreground">
            {current && autoLabels.get(current.id)}
          </span>
          <ChevronDown size={14} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        data-family-panel="true"
        className="w-80 p-2"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).querySelector("input")?.focus();
        }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <MoveHandle label="person finder" />
        <input
          aria-label="Search family"
          placeholder="Name or pedigree number"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-11 w-full rounded-md border bg-background px-3 text-sm"
        />
        <div className="max-h-[45vh] overflow-y-auto">
          {(() => {
            const needle = query.trim().toLowerCase();
            const matches = canvas.nodes.filter((n) =>
              (n.label + " " + (autoLabels.get(n.id) ?? "")).toLowerCase().includes(needle),
            );
            if (matches.length === 0) {
              return (
                <p role="status" className="py-3 text-center text-xs text-muted-foreground">
                  No matches
                </p>
              );
            }
            return matches.map((n) => (
              <button
                type="button"
                key={n.id}
                data-testid={"person-option-" + n.id}
                className="flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-sm hover:bg-accent aria-pressed:bg-accent"
                aria-pressed={n.id === selectedId}
                onClick={() => {
                  setOpen(false);
                  onSelectNode(n.id);
                }}
              >
                <PedigreeSymbolGlyph type={n.type} status={getInterviewClinicalStatus(n)} proband={n.proband} />
                <span className="truncate">{n.label || "Unnamed"}</span>
                <span className="ml-auto font-mono text-xs">{autoLabels.get(n.id)}</span>
              </button>
            ));
          })()}
        </div>
      </PopoverContent>
    </Popover>
  );
}
