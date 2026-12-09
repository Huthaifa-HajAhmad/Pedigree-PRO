import { Ruler } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { DocumentBounds } from "@/lib/layout-bounds";

/** Stands in for "no limit" on one side. A finite number, so it survives saving as JSON. */
const NO_LIMIT = Number.MAX_SAFE_INTEGER;

export interface DocumentSizeSectionProps {
  value: DocumentBounds | undefined;
  genGrid: number;
  onChange: (bounds: DocumentBounds | undefined) => void;
}

interface Draft {
  width: string;
  height: string;
}

function toDraft(value: DocumentBounds | undefined): Draft {
  if (!value) return { width: "", height: "" };
  return {
    width: value.maxX >= NO_LIMIT ? "" : String(value.maxX),
    height: value.maxY >= NO_LIMIT ? "" : String(value.maxY),
  };
}

/** An empty field means no limit. Otherwise the text must be a plain number larger than the left margin. */
function isValidSize(text: string, genGrid: number): boolean {
  const trimmed = text.trim();
  return trimmed === "" || (/^\d+(\.\d+)?$/.test(trimmed) && Number(trimmed) > genGrid);
}

/** Both fields empty means no document limit at all. Only valid drafts reach this function. */
function toBounds(draft: Draft): DocumentBounds | undefined {
  const width = draft.width.trim();
  const height = draft.height.trim();
  if (width === "" && height === "") return undefined;
  return {
    maxX: width === "" ? NO_LIMIT : Number(width),
    maxY: height === "" ? NO_LIMIT : Number(height),
  };
}

export function DocumentSizeSection({ value, genGrid, onChange }: DocumentSizeSectionProps) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(value));
  const widthId = useId();
  const heightId = useId();
  const errorId = useId();

  useEffect(() => {
    setDraft(toDraft(value));
  }, [value]);

  const widthInvalid = !isValidSize(draft.width, genGrid);
  const heightInvalid = !isValidSize(draft.height, genGrid);

  const update = (field: keyof Draft, text: string) => {
    const next = { ...draft, [field]: text };
    setDraft(next);
    if (isValidSize(next.width, genGrid) && isValidSize(next.height, genGrid)) {
      onChange(toBounds(next));
    }
  };

  return (
    <PanelSection title="Document Size" icon={<Ruler className="w-3.5 h-3.5" />}>
      <div className="space-y-3">
        <p className="text-[11px] text-muted-foreground">
          People stay inside this size. Leave both fields empty for no limit.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor={widthId} className="text-xs">Width (px)</Label>
            <Input
              id={widthId}
              inputMode="decimal"
              value={draft.width}
              aria-invalid={widthInvalid}
              aria-describedby={widthInvalid ? errorId : undefined}
              onChange={(e) => update("width", e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={heightId} className="text-xs">Height (px)</Label>
            <Input
              id={heightId}
              inputMode="decimal"
              value={draft.height}
              aria-invalid={heightInvalid}
              aria-describedby={heightInvalid ? errorId : undefined}
              onChange={(e) => update("height", e.target.value)}
            />
          </div>
        </div>
        {(widthInvalid || heightInvalid) && (
          <p id={errorId} role="alert" className="text-[11px] text-destructive">
            Enter a number greater than {genGrid}, or leave the field empty for no limit.
          </p>
        )}
      </div>
    </PanelSection>
  );
}
