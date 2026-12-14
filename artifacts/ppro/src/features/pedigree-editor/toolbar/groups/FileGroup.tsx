import { Clock, Save, Trash2 } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface FileGroupProps {
  handleSaveVersion: () => void;
  showSaveModal: boolean;
  setShowSaveModal: (v: boolean) => void;
  sessionLabel: string;
  setSessionLabel: (v: string) => void;
  commitSaveVersion: () => void;
  saveVersion: { isPending: boolean };
  showVersions: boolean;
  setShowVersions: (v: boolean) => void;
  canvasNodesLength: number;
  canvasEdgesLength: number;
  pedigreeTitle: string;
  onDeletePedigree: () => void;
  labelHidden?: boolean;
}

export function FileGroup({
  handleSaveVersion,
  showSaveModal,
  setShowSaveModal,
  sessionLabel,
  setSessionLabel,
  commitSaveVersion,
  saveVersion,
  showVersions,
  setShowVersions,
  canvasNodesLength,
  canvasEdgesLength,
  pedigreeTitle: _pedigreeTitle,
  onDeletePedigree,
  labelHidden = false,
}: FileGroupProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col justify-between h-full flex-shrink-0 px-2 pt-2 pb-2">
      <div className="flex-1 flex items-center gap-1">
        <Popover
          open={showSaveModal}
          onOpenChange={(nextOpen) => {
            if (nextOpen) {
              handleSaveVersion();
            } else {
              setShowSaveModal(false);
            }
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              data-testid="button-save-version"
              title="Save session snapshot to database"
              aria-label="Save session snapshot"
              aria-pressed={showSaveModal}
              className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors ${
                showSaveModal
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              <Save className="w-5 h-5" />
              <span>Save</span>
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            sideOffset={4}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              inputRef.current?.focus();
            }}
            className="w-72 p-0 overflow-hidden border border-border bg-popover shadow-md rounded-lg"
          >
            <div className="px-3.5 py-2.5 border-b border-border text-xs font-semibold text-foreground">
              Save session
            </div>
            <div className="p-3.5 space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="session-label-input" className="block text-xs font-medium text-muted-foreground">
                  Snapshot label
                </label>
                <input
                  ref={inputRef}
                  id="session-label-input"
                  value={sessionLabel}
                  onChange={(e) => setSessionLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !saveVersion.isPending) {
                      e.preventDefault();
                      commitSaveVersion();
                    }
                  }}
                  className="w-full px-2.5 py-1.5 text-xs bg-background text-foreground border border-border rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Session name…"
                />
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums">
                {canvasNodesLength} nodes · {canvasEdgesLength} connections
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={commitSaveVersion}
                  disabled={saveVersion.isPending}
                  className="flex-1 h-8 text-xs"
                >
                  {saveVersion.isPending ? "Saving…" : "Save session"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSaveModal(false)}
                  className="h-8 text-xs"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>

        <button
          type="button"
          data-testid="button-history"
          onClick={() => setShowVersions(!showVersions)}
          title="Browse saved sessions"
          aria-label="Browse saved sessions"
          aria-pressed={showVersions}
          className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors ${
            showVersions ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          <Clock className="w-5 h-5" />
          <span>Sessions</span>
        </button>

        <button
          type="button"
          data-testid="button-delete-pedigree"
          onClick={onDeletePedigree}
          title="Delete this pedigree"
          aria-label="Delete pedigree"
          className="flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="w-5 h-5" />
          <span>Delete</span>
        </button>
      </div>
      {!labelHidden && (
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider text-center border-t border-border/40 pt-1">
          File
        </div>
      )}
    </div>
  );
}
