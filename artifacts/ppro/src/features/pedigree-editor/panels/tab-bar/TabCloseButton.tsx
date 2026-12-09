import { X } from "lucide-react";
import type { TabEntry } from "./types";

/** The small × on a tab. It is dimmed until the tab is active or hovered. */
export function TabCloseButton({ tab, isActive, onClose }: { tab: TabEntry; isActive: boolean; onClose: () => void }) {
  return (
    <button
      type="button"
      className={`
                    flex-shrink-0 w-4 h-4 flex items-center justify-center rounded-full
                    transition-all duration-100
                    ${isActive
                      ? "text-orange-950/60 hover:text-orange-950 hover:bg-black/5"
                      : "opacity-0 group-hover:opacity-60 hover:!opacity-100 text-gray-700/60 hover:text-gray-900 hover:bg-black/10"
                    }
                    focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-primary/60
                  `}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      title="Close tab"
      aria-label={`Close ${tab.title}`}
    >
      <X className="w-2.5 h-2.5" />
    </button>
  );
}
