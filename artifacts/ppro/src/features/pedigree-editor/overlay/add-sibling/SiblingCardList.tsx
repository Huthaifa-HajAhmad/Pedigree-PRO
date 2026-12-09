import React from "react";
import { GripVertical, Trash2 } from "lucide-react";
import { DatePicker } from "@/components/ui/date-picker";
import { SexSelect } from "./SexSelect";
import { TraitsSelect } from "./TraitsSelect";
import { SourceSexValue, SourceTraitChips } from "./source-cells";
import type { SiblingEntry } from "./types";

export interface SiblingCardListProps {
  siblings: SiblingEntry[];
  scrollRef: React.RefObject<HTMLDivElement | null>;
  isDraggable: boolean;
  setIsDraggable: (val: boolean) => void;
  draggedIdx: number | null;
  handleDragStart: (e: React.DragEvent, index: number) => void;
  handleDragOver: (e: React.DragEvent, index: number) => void;
  handleDrop: (e: React.DragEvent, index: number) => void;
  handleDragEnd: () => void;
  deleteSibling: (idx: number) => void;
  updateSibling: (idx: number, patch: Partial<SiblingEntry>) => void;
}

export function SiblingCardList({
  siblings,
  scrollRef,
  isDraggable,
  setIsDraggable,
  draggedIdx,
  handleDragStart,
  handleDragOver,
  handleDrop,
  handleDragEnd,
  deleteSibling,
  updateSibling,
}: SiblingCardListProps) {
  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4 lg:border-l lg:border-border/60">
      {siblings.map((sb, idx) => {
        const isSource = !!sb.isSource;
        const sibNum = siblings.filter((s, i) => !s.isSource && i <= idx).length;

        return (
          <div
            key={sb.id}
            draggable={isDraggable}
            onDragStart={(e) => handleDragStart(e, idx)}
            onDragOver={(e) => handleDragOver(e, idx)}
            onDrop={(e) => handleDrop(e, idx)}
            onDragEnd={handleDragEnd}
            className={`border rounded-xl pl-4 pr-5 py-3.5 shadow-xs transition-all flex flex-col sm:grid sm:grid-cols-[auto_120px_120px_160px] gap-3 sm:items-center relative ${
              isSource
                ? "bg-primary/5 border-primary/30 dark:bg-primary/10 dark:border-primary/50 shadow-inner"
                : "border-border/80 bg-card hover:border-border"
            } ${draggedIdx === idx ? "opacity-40 bg-accent/20" : ""}`}
          >
            <CardHeader
              isSource={isSource}
              sibNum={sibNum}
              setIsDraggable={setIsDraggable}
              onRemove={() => deleteSibling(idx)}
            />
            <SexField sibling={sb} isSource={isSource} onChange={(val) => updateSibling(idx, { type: val })} />
            <DobField sibling={sb} isSource={isSource} onChange={(val) => updateSibling(idx, { dob: val })} />
            <TraitsField sibling={sb} isSource={isSource} onChange={(patch) => updateSibling(idx, patch)} />
          </div>
        );
      })}
    </div>
  );
}

/** The grip handle, the remove button (not for the current node) and the card's name. */
function CardHeader({ isSource, sibNum, setIsDraggable, onRemove }: {
  isSource: boolean;
  sibNum: number;
  setIsDraggable: (val: boolean) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-2 border-b sm:border-b-0 sm:border-r border-border/40 pb-2 sm:pb-0 sm:pr-3.5 shrink-0">
      <div
        className="p-1 text-muted-foreground/40 hover:text-muted-foreground/75 cursor-grab active:cursor-grabbing transition-colors shrink-0"
        onMouseEnter={() => setIsDraggable(true)}
        onMouseLeave={() => setIsDraggable(false)}
        title="Drag to reorder"
      >
        <GripVertical className="w-3.5 h-3.5" />
      </div>
      {isSource ? (
        <div className="w-[28px] h-6 flex items-center justify-center shrink-0" />
      ) : (
        <button
          type="button"
          onClick={onRemove}
          className="p-1 rounded-md text-muted-foreground/50 hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
          title="Remove sibling"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
      <span className={`text-xs font-bold whitespace-nowrap ${isSource ? "text-primary" : "text-foreground"}`}>
        {isSource ? "Current Node" : `Sibling #${sibNum}`}
      </span>
    </div>
  );
}

/** The "Sex" field: a read-only value for the current node, otherwise a dropdown. */
function SexField({ sibling, isSource, onChange }: {
  sibling: SiblingEntry;
  isSource: boolean;
  onChange: (val: SiblingEntry["type"]) => void;
}) {
  return (
    <div className="space-y-1 shrink-0 w-full sm:w-[120px]">
      <label className="text-[9px] font-bold text-muted-foreground/60 uppercase tracking-widest block whitespace-nowrap">Sex</label>
      {isSource ? (
        <div className="w-full h-8 flex items-center gap-2 px-2.5 rounded-lg border border-border bg-muted/30 text-[11px] font-medium text-muted-foreground/80 cursor-not-allowed">
          <SourceSexValue type={sibling.type} />
        </div>
      ) : (
        <SexSelect value={sibling.type} onChange={onChange} />
      )}
    </div>
  );
}

/** The "Date of Birth" field: a read-only value for the current node, otherwise a date picker. */
function DobField({ sibling, isSource, onChange }: {
  sibling: SiblingEntry;
  isSource: boolean;
  onChange: (val: SiblingEntry["dob"]) => void;
}) {
  return (
    <div className="space-y-1 shrink-0 w-full sm:w-[120px]">
      <label className="text-[9px] font-bold text-muted-foreground/60 uppercase tracking-widest block whitespace-nowrap">Date of Birth</label>
      {isSource ? (
        <div className="w-full h-8 flex items-center px-2.5 rounded-lg border border-border bg-muted/30 text-[11px] font-medium text-muted-foreground/80 cursor-not-allowed">
          {sibling.dob ? sibling.dob : <span className="italic text-muted-foreground/40">Not specified</span>}
        </div>
      ) : (
        <DatePicker
          value={sibling.dob}
          onChange={onChange}
          maxDate={new Date()}
          placeholder="Select date..."
          className="h-8 w-full text-[11px] px-2.5 border-border rounded-lg bg-background hover:bg-accent/50 shadow-none font-medium"
        />
      )}
    </div>
  );
}

/** The "Traits" field: read-only chips for the current node, otherwise a trait dropdown. */
function TraitsField({ sibling, isSource, onChange }: {
  sibling: SiblingEntry;
  isSource: boolean;
  onChange: (patch: Partial<SiblingEntry>) => void;
}) {
  return (
    <div className="space-y-1 shrink-0 w-full sm:w-[160px]">
      <label className="text-[9px] font-bold text-muted-foreground/60 uppercase tracking-widest block whitespace-nowrap">Traits</label>
      {isSource ? (
        <div className="w-full h-8 flex items-center gap-1.5 px-2.5 rounded-lg border border-border bg-muted/30 text-[11px] font-medium text-muted-foreground/80 cursor-not-allowed overflow-x-auto">
          <SourceTraitChips sibling={sibling} />
        </div>
      ) : (
        <TraitsSelect sibling={sibling} onChange={onChange} />
      )}
    </div>
  );
}
