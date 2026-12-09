import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Clock } from "lucide-react";
import type { LocalProfile } from "@workspace/api-client-react";
import type { VersionItem } from "@/features/pedigree-editor/panels/version-history/version-items";
import { VersionRow } from "@/features/pedigree-editor/panels/version-history/VersionRow";

interface VersionListBodyProps {
  items: VersionItem[];
  loading: boolean;
  /** The version being previewed, or null when no preview is open. */
  previewId: number | null;
  profiles: LocalProfile[] | undefined;
  onPreview: (id: number) => void;
  onExitPreview: () => void;
  onRestore: (id: number) => void;
  onDelete: (id: number) => void;
}

/** The scrollable list of versions, with a loading state and an empty state. */
export function VersionListBody({ items, loading, previewId, profiles, onPreview, onExitPreview, onRestore, onDelete }: VersionListBodyProps) {
  const parentRef = useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 92,
    overscan: 5,
  });

  return (
    <div ref={parentRef} className="flex-1 overflow-y-auto pr-1 min-h-0 relative">
      {loading ? (
        <VersionListSkeleton />
      ) : items.length === 0 ? (
        <VersionListEmpty />
      ) : (
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
            width: "100%",
            position: "relative",
          }}
        >
          {rowVirtualizer.getVirtualItems().map((virtualRow) => {
            const v = items[virtualRow.index];
            if (!v) return null;
            const selected = previewId === v.id;
            return (
              <VersionRow
                key={v.id}
                item={v}
                start={virtualRow.start}
                selected={selected}
                profiles={profiles}
                onToggle={() => (selected ? onExitPreview() : onPreview(v.id))}
                onRestore={() => onRestore(v.id)}
                onDelete={() => onDelete(v.id)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function VersionListSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="p-3 animate-pulse h-16 bg-muted/20 rounded-lg border border-border/50" />
      ))}
    </div>
  );
}

function VersionListEmpty() {
  return (
    <div className="p-6 text-center">
      <Clock className="w-6 h-6 mx-auto mb-2 text-muted-foreground/40" />
      <div className="text-xs text-muted-foreground">No sessions saved yet.</div>
      <div className="text-xs text-muted-foreground/60 mt-1">
        Click the Save icon in the toolbar or sidebar header to snapshot the current state.
      </div>
    </div>
  );
}
