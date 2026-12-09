import type { SaveStatus } from "./types";

/** "Saving" or "Saved" pill at the right end of the tab bar. Shows nothing when idle. */
export function SaveStatusBadge({ saveStatus }: { saveStatus: SaveStatus }) {
  return (
    <div className="flex items-center px-3.5 flex-shrink-0">
      {saveStatus === "saving" && (
        <div className="inline-flex items-center gap-1.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 px-2.5 py-0.5 rounded-full font-medium text-[10px] shadow-xs select-none">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          <span>Saving</span>
        </div>
      )}
      {saveStatus === "saved" && (
        <div className="inline-flex items-center gap-1.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2.5 py-0.5 rounded-full font-medium text-[10px] shadow-xs select-none">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>Saved</span>
        </div>
      )}
    </div>
  );
}
