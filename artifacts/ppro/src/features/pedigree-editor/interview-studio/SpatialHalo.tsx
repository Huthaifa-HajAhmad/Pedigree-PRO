import { ArrowUp, ArrowDown, Plus } from "lucide-react";
import { useRef } from "react";

export type SiblingPreview = { sex: "female" | "male"; count: number } | null;
interface Props {
  sourceId: string;
  canAddParents: boolean;
  onPreview: (value: SiblingPreview) => void;
  onAddSibling: (sourceId: string, sex: "female" | "male") => void;
  onAddSiblingsBatch: (sourceId: string, sex: "female" | "male", count: number) => void;
  onAddChild: (sourceId: string) => void;
  onAddPartner: (sourceId: string) => void;
  onAddParents: (sourceId: string) => void;
}

function SiblingActions({
  sourceId,
  sex,
  onAddSibling,
  onAddSiblingsBatch,
  onPreview,
}: Pick<Props, "sourceId" | "onAddSibling" | "onAddSiblingsBatch" | "onPreview"> & { sex: "female" | "male" }) {
  const start = useRef<number | null>(null);
  const name = sex === "female" ? "sister" : "brother";
  const countAt = (x: number) => Math.min(5, 1 + Math.floor(Math.abs(x - (start.current ?? x)) / 28));
  return (
    <div className="flex items-center overflow-hidden rounded-full border border-border bg-card surface-raised divide-x divide-border">
      <button
        type="button"
        aria-label={`Add ${name}`}
        title={`Add ${name} or drag for more`}
        data-testid={`halo-add-${name}`}
        className="flex min-h-11 touch-none items-center gap-1 px-3 font-medium bg-action text-action-foreground hover:bg-action-hover"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = e.clientX;
        }}
        onPointerMove={(e) => {
          if (start.current !== null) onPreview({ sex, count: countAt(e.clientX) });
        }}
        onPointerCancel={() => {
          start.current = null;
          onPreview(null);
        }}
        onLostPointerCapture={() => {
          start.current = null;
          onPreview(null);
        }}
        onPointerUp={(e) => {
          if (start.current === null) return;
          const count = countAt(e.clientX);
          start.current = null;
          onPreview(null);
          if (count > 1) onAddSiblingsBatch(sourceId, sex, count);
          else onAddSibling(sourceId, sex);
        }}
        onClick={(e) => {
          if (!e.detail) onAddSibling(sourceId, sex);
        }}
      >
        <Plus size={14} />
        {sex === "female" ? "Sister" : "Brother"}
      </button>
      {[2, 3, 4].map((count) => (
        <button
          type="button"
          key={count}
          aria-label={`Add ${count} ${name}s`}
          data-testid={`halo-burst-${sex}-${count}`}
          className="min-h-11 min-w-11 font-medium tabular-nums hover:bg-accent hover:text-primary"
          onClick={() => onAddSiblingsBatch(sourceId, sex, count)}
        >
          ×{count}
        </button>
      ))}
    </div>
  );
}

export function SpatialHalo(props: Props) {
  const { sourceId, onAddParents, onAddPartner, onAddChild, canAddParents } = props;
  const action = "flex items-center justify-center gap-1 min-h-11 px-3 hover:bg-accent text-foreground font-medium";
  return (
    <div
      data-testid="spatial-halo"
      data-family-panel="true"
      role="group"
      aria-label="Add relatives"
      className="flex shrink-0 flex-wrap justify-center items-center gap-2 rounded-b-xl border border-border bg-muted/60 py-2 text-[13px]"
    >
      <SiblingActions {...props} sex="female" />
      <SiblingActions {...props} sex="male" />
      <div className="flex items-center overflow-hidden rounded-full border border-border bg-card divide-x divide-border surface-raised">
        <button type="button" className={action} data-testid="halo-add-partner" onClick={() => onAddPartner(sourceId)}>
          <Plus size={14} />
          Partner
        </button>
        <button type="button" className={action} data-testid="halo-add-child" onClick={() => onAddChild(sourceId)}>
          <ArrowDown size={14} />
          Child
        </button>
        {canAddParents && (
          <button
            type="button"
            className={action}
            data-testid="halo-add-parents"
            onClick={() => onAddParents(sourceId)}
          >
            <ArrowUp size={14} />
            Parents
          </button>
        )}
      </div>
    </div>
  );
}
