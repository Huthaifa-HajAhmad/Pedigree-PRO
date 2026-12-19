import { ChevronDown, Dna, Pencil, Plus, Trash2, X, XCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { TabPickerPopover } from "@/features/pedigree-editor/panels/TabPickerPopover";

interface TabEntry {
  id: number;
  title: string;
}

interface TabBarProps {
  tabs: TabEntry[];
  currentId: number;
  showTabPicker: boolean;
  onToggleTabPicker: () => void;
  onCloseTabPicker: () => void;
  onCloseTab: (tabId: number) => void;
  onCloseOtherTabs?: (keepId: number) => void;
  onRenameTab: (tabId: number, newTitle: string) => void;
  onNavigate: (path: string) => void;
  onOpenTab: (id: number, title: string) => void;
  onReorderTab?: (fromIndex: number, toIndex: number) => void;
  onDeletePedigree: (tabId: number, tabTitle: string) => void;
  onCreatePedigree?: () => void;
  saveStatus?: "idle" | "saving" | "saved";
}

export function TabBar({
  tabs,
  currentId,
  showTabPicker,
  onToggleTabPicker,
  onCloseTabPicker,
  onCloseTab,
  onCloseOtherTabs,
  onRenameTab,
  onNavigate,
  onOpenTab,
  onReorderTab,
  onDeletePedigree,
  onCreatePedigree,
  saveStatus = "idle",
}: TabBarProps) {
  const dragIndexRef = useRef<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const renameInputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const tabCtxMenuRef = useRef<HTMLDivElement>(null);
  const [tabCtxMenu, setTabCtxMenu] = useState<{ x: number; y: number; tab: TabEntry } | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollIndicators = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 2);
  }, []);

  useEffect(() => {
    updateScrollIndicators();
    const el = scrollContainerRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateScrollIndicators, { passive: true });
    const observer = new ResizeObserver(updateScrollIndicators);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", updateScrollIndicators);
      observer.disconnect();
    };
  }, [updateScrollIndicators, tabs]);

  useEffect(() => {
    if (!tabCtxMenu) return;
    const menuEl = tabCtxMenuRef.current;
    const items = menuEl ? Array.from(menuEl.querySelectorAll<HTMLElement>('[role="menuitem"]')) : [];
    items[0]?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      const currentItems = tabCtxMenuRef.current
        ? Array.from(tabCtxMenuRef.current.querySelectorAll<HTMLElement>('[role="menuitem"]'))
        : [];
      const activeIdx = currentItems.indexOf(document.activeElement as HTMLElement);
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        const tabId = tabCtxMenu.tab.id;
        setTabCtxMenu(null);
        tabRefs.current.get(tabId)?.focus();
      } else if (e.key === "ArrowDown" && currentItems.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        currentItems[(activeIdx + 1) % currentItems.length]?.focus();
      } else if (e.key === "ArrowUp" && currentItems.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        currentItems[(activeIdx - 1 + currentItems.length) % currentItems.length]?.focus();
      } else if (e.key === "Home" && currentItems.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        currentItems[0]?.focus();
      } else if (e.key === "End" && currentItems.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        currentItems[currentItems.length - 1]?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tabCtxMenu]);

  const startRename = (tab: TabEntry) => {
    setRenamingId(tab.id);
    setRenameValue(tab.title);
    setTimeout(() => renameInputRef.current?.select(), 0);
  };

  const commitRename = () => {
    if (renamingId !== null && renameValue.trim()) {
      onRenameTab(renamingId, renameValue.trim());
    }
    setRenamingId(null);
    setRenameValue("");
  };

  const cancelRename = () => {
    setRenamingId(null);
    setRenameValue("");
  };

  const openTabContextMenu = (e: React.MouseEvent, tab: TabEntry) => {
    e.preventDefault();
    e.stopPropagation();
    const menuWidth = 180;
    const menuHeight = 160;
    const x = Math.max(8, Math.min(e.clientX, window.innerWidth - menuWidth - 8));
    const y = Math.max(8, Math.min(e.clientY, window.innerHeight - menuHeight - 8));
    setTabCtxMenu({ x, y, tab });
  };

  const handleCloseOtherTabs = (keepId: number) => {
    if (onCloseOtherTabs) {
      onCloseOtherTabs(keepId);
      return;
    }
    if (currentId !== keepId) {
      onNavigate(`/pedigrees/${keepId}`);
    }
    for (const t of tabs) {
      if (t.id !== keepId) onCloseTab(t.id);
    }
  };

  const focusTabByIndex = (nextIdx: number) => {
    const target = tabs[nextIdx];
    if (!target) return;
    tabRefs.current.get(target.id)?.focus();
  };

  return (
    <div className="tabs-bar relative flex items-center gap-2 h-10 mb-1.5 flex-shrink-0">
      {/* Content-hugging tab rail + adjacent action buttons */}
      <div className="flex items-center gap-1.5 min-w-0 max-w-[calc(100%-96px)]">
        <div className="relative flex items-center h-9 px-1 rounded-full border border-border bg-muted min-w-0">
          {canScrollLeft && (
            <div
              aria-hidden="true"
              className="absolute left-0.5 top-1 bottom-1 w-5 z-10 pointer-events-none rounded-l-full bg-gradient-to-r from-muted/95 to-transparent"
            />
          )}

          <div
            ref={scrollContainerRef}
            className="flex items-center h-full overflow-x-auto overflow-y-hidden gap-1 py-1 no-scrollbar"
            role="tablist"
            aria-label="Open pedigrees"
          >
            {tabs.map((tab, idx) => {
              const isActive = tab.id === currentId;
              const isDropTarget = dropIndex !== null && idx === dropIndex && draggingId !== tab.id;
              const isRenaming = renamingId === tab.id;
              return (
                <div
                  key={tab.id}
                  role="presentation"
                  draggable={!!onReorderTab && !isRenaming}
                  onDragStart={(e) => {
                    dragIndexRef.current = idx;
                    setDraggingId(tab.id);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", String(idx));
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    setDropIndex(idx);
                  }}
                  onDragLeave={(e) => {
                    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                    setDropIndex(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const fromIdx = dragIndexRef.current;
                    if (fromIdx !== null && fromIdx !== idx && onReorderTab) {
                      onReorderTab(fromIdx, idx);
                    }
                    dragIndexRef.current = null;
                    setDropIndex(null);
                    setDraggingId(null);
                  }}
                  onDragEnd={() => {
                    dragIndexRef.current = null;
                    setDropIndex(null);
                    setDraggingId(null);
                  }}
                  onMouseDown={(e) => {
                    if (e.button === 1 && !isRenaming) {
                      e.preventDefault();
                    }
                  }}
                  onAuxClick={(e) => {
                    if (e.button === 1 && !isRenaming) {
                      e.preventDefault();
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }
                  }}
                  onContextMenu={(e) => openTabContextMenu(e, tab)}
                  className={`group relative flex items-center h-7 gap-1 pl-3 pr-1.5 rounded-full border flex-shrink-0 select-none transition-[background-color,border-color,color,box-shadow,opacity] duration-150 ${
                    isActive
                      ? "bg-card text-foreground border-border surface-raised font-medium"
                      : "bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-card/60"
                  } ${isDropTarget ? "ring-2 ring-primary/60" : ""} ${draggingId === tab.id ? "opacity-40" : ""}`}
                >
                  {isRenaming ? (
                    <div className="flex items-center gap-1.5">
                      <Dna
                        className={`w-3.5 h-3.5 flex-shrink-0 transition-colors duration-150 ${
                          isActive ? "text-primary" : "text-muted-foreground/60 group-hover:text-muted-foreground"
                        }`}
                        aria-hidden="true"
                      />
                      <input
                        ref={renameInputRef}
                        type="text"
                        value={renameValue}
                        aria-label="Rename pedigree tab"
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Enter") commitRename();
                          if (e.key === "Escape") cancelRename();
                        }}
                        onBlur={commitRename}
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs leading-5 bg-background border border-primary/60 rounded px-1.5 py-0 outline-none text-foreground w-[124px]"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      ref={(el) => {
                        if (el) tabRefs.current.set(tab.id, el);
                        else tabRefs.current.delete(tab.id);
                      }}
                      role="tab"
                      aria-selected={isActive}
                      tabIndex={isActive ? 0 : -1}
                      title={`${tab.title} — double-click to rename`}
                      onClick={() => {
                        if (!isActive) onNavigate(`/pedigrees/${tab.id}`);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        startRename(tab);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowRight") {
                          e.preventDefault();
                          e.stopPropagation();
                          focusTabByIndex((idx + 1) % tabs.length);
                          return;
                        }
                        if (e.key === "ArrowLeft") {
                          e.preventDefault();
                          e.stopPropagation();
                          focusTabByIndex((idx - 1 + tabs.length) % tabs.length);
                          return;
                        }
                        if (e.key === "Home") {
                          e.preventDefault();
                          e.stopPropagation();
                          focusTabByIndex(0);
                          return;
                        }
                        if (e.key === "End") {
                          e.preventDefault();
                          e.stopPropagation();
                          focusTabByIndex(tabs.length - 1);
                          return;
                        }
                        if (e.key === "F2") {
                          e.preventDefault();
                          e.stopPropagation();
                          startRename(tab);
                          return;
                        }
                        if (e.key.toLowerCase() === "w" && (e.metaKey || e.ctrlKey)) {
                          e.preventDefault();
                          e.stopPropagation();
                          onCloseTab(tab.id);
                        }
                      }}
                      className="flex items-center gap-1.5 min-w-0 h-full cursor-pointer outline-none rounded focus-visible:ring-1 focus-visible:ring-ring"
                    >
                      <Dna
                        className={`w-3.5 h-3.5 flex-shrink-0 transition-colors duration-150 ${
                          isActive ? "text-primary" : "text-muted-foreground/60 group-hover:text-muted-foreground"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-xs leading-5 truncate max-w-[148px]">{tab.title}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className={`flex-shrink-0 w-5 h-5 flex items-center justify-center rounded-full transition-[opacity,background-color,color,transform] duration-150 active:scale-[0.92] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer ${
                      isActive
                        ? "text-muted-foreground hover:text-foreground hover:bg-muted/80"
                        : "opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground hover:bg-muted/80"
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                    title="Close tab (middle-click)"
                    aria-label={`Close ${tab.title}`}
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>

          {canScrollRight && (
            <div
              aria-hidden="true"
              className="absolute right-0.5 top-1 bottom-1 w-5 z-10 pointer-events-none rounded-r-full bg-gradient-to-l from-muted/95 to-transparent"
            />
          )}
        </div>

        {/* Distinct bordered action buttons directly beside the tab dock */}
        <button
          type="button"
          onClick={onCreatePedigree || onToggleTabPicker}
          title="New pedigree"
          aria-label="Create new pedigree"
          className="h-9 w-9 flex-shrink-0 flex items-center justify-center rounded-full border border-border/80 bg-card text-muted-foreground hover:text-foreground hover:bg-accent/60 hover:border-border shadow-xs transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>

        {tabs.length > 0 && (
          <button
            type="button"
            data-tab-picker-trigger
            aria-expanded={showTabPicker}
            onClick={onToggleTabPicker}
            title="Switch pedigree"
            aria-label="Switch pedigree"
            className={`h-9 w-9 flex-shrink-0 flex items-center justify-center rounded-full border shadow-xs transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer ${
              showTabPicker
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border/80 bg-card text-muted-foreground hover:text-foreground hover:bg-accent/60 hover:border-border"
            }`}
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-150 ${showTabPicker ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {/* Right: Save Status Pill */}
      <div className="ml-auto flex items-center flex-shrink-0">
        {saveStatus === "saving" && (
          <div className="inline-flex items-center gap-1.5 bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 px-2.5 py-1 rounded-full font-medium text-xs select-none">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
            <span>Saving</span>
          </div>
        )}
        {saveStatus === "saved" && (
          <div className="inline-flex items-center gap-1.5 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded-full font-medium text-xs select-none">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>Saved</span>
          </div>
        )}
      </div>

      {showTabPicker && (
        <TabPickerPopover
          currentId={currentId}
          openTabIds={new Set(tabs.map((t) => t.id))}
          onClose={onCloseTabPicker}
          onOpen={(pid, title) => {
            onOpenTab(pid, title);
          }}
        />
      )}

      {tabCtxMenu && (
        <>
          <div
            className="fixed inset-0 z-40"
            role="presentation"
            onClick={() => setTabCtxMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setTabCtxMenu(null);
            }}
          />
          <div
            ref={tabCtxMenuRef}
            role="menu"
            aria-label="Tab actions"
            className="fixed z-50 min-w-[172px] p-1 rounded-xl border border-border/80 bg-popover text-popover-foreground shadow-xl space-y-0.5"
            style={{ left: tabCtxMenu.x, top: tabCtxMenu.y }}
          >
            <button
              type="button"
              role="menuitem"
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-accent transition-colors duration-150 flex items-center gap-2 cursor-pointer"
              onClick={() => {
                startRename(tabCtxMenu.tab);
                setTabCtxMenu(null);
              }}
            >
              <Pencil className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
              Rename
            </button>
            <button
              type="button"
              role="menuitem"
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-accent transition-colors duration-150 flex items-center gap-2 cursor-pointer"
              onClick={() => {
                onCloseTab(tabCtxMenu.tab.id);
                setTabCtxMenu(null);
              }}
            >
              <X className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
              Close Tab
            </button>
            {tabs.length > 1 && (
              <button
                type="button"
                role="menuitem"
                className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-accent transition-colors duration-150 flex items-center gap-2 cursor-pointer"
                onClick={() => {
                  handleCloseOtherTabs(tabCtxMenu.tab.id);
                  setTabCtxMenu(null);
                }}
              >
                <XCircle className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
                Close Other Tabs
              </button>
            )}
            <div className="border-t border-border/60 my-1" />
            <button
              type="button"
              role="menuitem"
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-destructive hover:bg-destructive/10 transition-colors duration-150 flex items-center gap-2 cursor-pointer"
              onClick={() => {
                onDeletePedigree(tabCtxMenu.tab.id, tabCtxMenu.tab.title);
                setTabCtxMenu(null);
              }}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Delete Pedigree
            </button>
          </div>
        </>
      )}
    </div>
  );
}
