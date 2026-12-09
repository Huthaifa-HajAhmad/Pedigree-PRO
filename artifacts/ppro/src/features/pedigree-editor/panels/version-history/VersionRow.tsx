import { RotateCcw, Trash2, Clock, Calendar } from "lucide-react";
import type { LocalProfile } from "@workspace/api-client-react";
import type { VersionItem } from "@/features/pedigree-editor/panels/version-history/version-items";

interface VersionRowProps {
  item: VersionItem;
  /** Vertical offset from the virtual list's own top edge. */
  start: number;
  selected: boolean;
  profiles: LocalProfile[] | undefined;
  onToggle: () => void;
  onRestore: () => void;
  onDelete: () => void;
}

/** One saved version in the list: thumbnail, name, date, who saved it, and its size. */
export function VersionRow({ item, start, selected, profiles, onToggle, onRestore, onDelete }: VersionRowProps) {
  const { nodesCount, coupleCount, dateText, timeText } = item;
  return (
    <div
      data-testid={`version-${item.id}`}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        transform: `translateY(${start}px)`,
        paddingBottom: "8px",
      }}
    >
      <div
        onClick={onToggle}
        className={`p-2.5 rounded-lg border transition-all cursor-pointer group flex gap-2.5 items-start ${
          selected
            ? "border-primary bg-primary/5 ring-1 ring-primary/20"
            : "border-border/60 bg-card/50 hover:border-muted-foreground/30 hover:bg-accent/30"
        }`}
      >
        <VersionThumbnail item={item} />

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-1">
            <div className="text-xs font-semibold text-foreground leading-tight break-words pr-4">
              {item.label ?? `Session v${item.version_number}`}
            </div>
            <VersionRowActions id={item.id} onRestore={onRestore} onDelete={onDelete} />
          </div>

          <div className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1">
            <span className="font-medium">v{item.version_number}</span>
            <span className="opacity-30">·</span>
            <span className="flex items-center gap-0.5 font-mono">
              <Calendar className="w-2.5 h-2.5 opacity-60" />
              {dateText} {timeText}
            </span>
          </div>

          {item.saver_key && <SaverLabel saverKey={item.saver_key} profiles={profiles} />}

          <FamilySizeBadge nodesCount={nodesCount} coupleCount={coupleCount} />
        </div>
      </div>
    </div>
  );
}

/** The "Family tree: N members" line, with the number of nuclear families when there are any. */
function FamilySizeBadge({ nodesCount, coupleCount }: { nodesCount: number; coupleCount: number }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      <span className="px-1.5 py-0.5 rounded bg-primary/5 border border-primary/10 text-primary/80 text-[10px] font-medium leading-normal">
        Family tree: {nodesCount} member{nodesCount !== 1 ? "s" : ""}{coupleCount > 0 ? `, ${coupleCount} nuclear famil${coupleCount !== 1 ? "ies" : "y"}` : ""}
      </span>
    </div>
  );
}

function VersionThumbnail({ item }: { item: VersionItem }) {
  return (
    <div className="flex-shrink-0 w-16 h-10 rounded border border-border overflow-hidden bg-muted/20 relative flex items-center justify-center">
      {item.thumbnail ? (
        <img
          src={item.thumbnail}
          alt={`Session v${item.version_number} preview`}
          className="w-full h-full object-contain"
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      ) : (
        <Clock className="w-3.5 h-3.5 text-muted-foreground/40" />
      )}
    </div>
  );
}

/** The restore and delete buttons, shown when the row is hovered. */
function VersionRowActions({ id, onRestore, onDelete }: { id: number; onRestore: () => void; onDelete: () => void }) {
  return (
    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-all flex-shrink-0">
      <button
        type="button"
        aria-label="Restore this session"
        data-testid={`button-restore-${id}`}
        onClick={(e) => {
          e.stopPropagation();
          onRestore();
        }}
        className="p-1 rounded text-muted-foreground hover:text-primary hover:bg-primary/10"
        title="Restore this session"
      >
        <RotateCcw className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label="Delete this session"
        data-testid={`button-delete-version-${id}`}
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10"
        title="Delete this session"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

/** "by <name>" when the saver is a known profile, otherwise the first 8 characters of their key. */
function SaverLabel({ saverKey, profiles }: { saverKey: string; profiles: LocalProfile[] | undefined }) {
  const matched = profiles?.find((p) => p.public_key === saverKey);
  return (
    <div className="text-[9px] text-primary/75 truncate font-mono mt-0.5" title={saverKey}>
      by {matched ? matched.display_name : saverKey.slice(0, 8)}
    </div>
  );
}
