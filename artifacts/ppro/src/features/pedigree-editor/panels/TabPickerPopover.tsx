import { useListPedigrees } from "@workspace/api-client-react";
import { Check, Dna, Search, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ImportDialog } from "@/components/ImportDialog";

export function TabPickerPopover({
  currentId,
  openTabIds,
  onClose,
  onOpen,
}: {
  currentId: number;
  openTabIds: Set<number>;
  onClose: () => void;
  onOpen: (id: number, title: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 200);
    return () => clearTimeout(timer);
  }, [search]);
  const { data: pedigrees } = useListPedigrees({ search: debouncedSearch || undefined });

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    const trigger = document.querySelector<HTMLElement>("[data-tab-picker-trigger]");
    const panelWidth = 288;
    if (trigger) {
      const rect = trigger.getBoundingClientRect();
      const fitsRight = rect.left + panelWidth <= window.innerWidth - 8;
      const preferredLeft = fitsRight ? rect.left : rect.right - panelWidth;
      const clampedLeft = Math.max(8, Math.min(preferredLeft, window.innerWidth - panelWidth - 8));
      const clampedTop = Math.min(rect.bottom + 6, window.innerHeight - 320);
      setPos({ top: Math.max(8, clampedTop), left: clampedLeft });
    } else {
      setPos({ top: 48, left: Math.max(8, window.innerWidth - panelWidth - 8) });
    }
  }, []);

  useEffect(() => {
    if (pos) {
      searchInputRef.current?.focus();
    }
  }, [pos]);

  useEffect(() => {
    mountedRef.current = true;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Element;
      if (
        panelRef.current &&
        !panelRef.current.contains(target) &&
        !target.closest("[data-tab-picker-trigger]") &&
        !target.closest('[role="dialog"]')
      ) {
        onCloseRef.current();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    timeoutRef.current = setTimeout(() => {
      if (mountedRef.current) {
        document.addEventListener("mousedown", onMouseDown);
        document.addEventListener("keydown", onKeyDown);
      }
    }, 0);
    return () => {
      mountedRef.current = false;
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return createPortal(
    <div
      ref={panelRef}
      data-tab-picker
      role="dialog"
      aria-label="Switch pedigree"
      className="fixed z-50 bg-popover text-popover-foreground border border-border/80 rounded-xl shadow-xl w-72 overflow-hidden"
      style={pos ? { top: pos.top, left: pos.left } : { display: "none" }}
    >
      <div className="p-2 border-b border-border/70">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            aria-label="Search pedigrees"
            placeholder="Search pedigrees…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-xs bg-muted/40 border border-border/80 rounded-lg pl-7 pr-2.5 py-1.5 outline-none focus:border-primary/60 focus:bg-background text-foreground placeholder:text-muted-foreground transition-colors duration-150"
          />
        </div>
      </div>

      <div className="max-h-60 overflow-y-auto p-1 space-y-0.5">
        {!pedigrees || pedigrees.length === 0 ? (
          <div className="px-3 py-5 text-xs text-muted-foreground text-center">No pedigrees found</div>
        ) : (
          pedigrees.map((p) => {
            const isCurrent = p.id === currentId;
            const isOpen = openTabIds.has(p.id);
            return (
              <button
                type="button"
                key={p.id}
                onClick={() => {
                  if (!isCurrent) {
                    onOpen(p.id, p.title);
                  }
                  onClose();
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors duration-150 cursor-pointer ${
                  isCurrent ? "bg-primary/10 text-primary font-medium" : "text-foreground hover:bg-accent"
                }`}
              >
                <Dna
                  className={`w-3.5 h-3.5 flex-shrink-0 ${isCurrent ? "text-primary" : "text-muted-foreground"}`}
                  aria-hidden="true"
                />
                <span className="truncate flex-1">{p.title}</span>
                {isCurrent ? (
                  <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" aria-hidden="true" />
                ) : isOpen ? (
                  <span className="text-[10px] font-medium text-muted-foreground bg-muted/80 px-1.5 py-0.5 rounded flex-shrink-0">
                    Open
                  </span>
                ) : null}
              </button>
            );
          })
        )}
      </div>

      <div className="border-t border-border/70 p-1.5 bg-muted/20">
        <ImportDialog>
          <button
            type="button"
            className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg hover:bg-accent text-primary font-medium transition-colors duration-150 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Import PED / .ppro…</span>
          </button>
        </ImportDialog>
      </div>
    </div>,
    document.body,
  );
}
