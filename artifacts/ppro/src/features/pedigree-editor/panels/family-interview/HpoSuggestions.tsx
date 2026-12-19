import { useEffect, useRef, useState, useMemo, type KeyboardEvent } from "react";
import { getHpoMetadata, loadHpoTerms, searchHpoTerms, type HpoSearchResult } from "@/lib/hpo-search";

const DEFAULT_VERSION = "2026-12-09";
const DEFAULT_LICENSE_URL = "https://hpo.jax.org/app/license";

interface UseHpoAutocompleteArgs {
  draft: string;
  onCommit: (text: string, hpoId?: string) => void;
}

export function useHpoAutocomplete({ draft, onCommit }: UseHpoAutocompleteArgs) {
  const [ready, setReady] = useState(() => getHpoMetadata() !== null);
  const [dismissed, setDismissed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const ensureLoaded = () => {
    if (ready) return;
    void loadHpoTerms().then(() => {
      if (mountedRef.current) setReady(true);
    });
  };

  const suggestions = useMemo(
    () => (ready && !dismissed && draft.trim() ? searchHpoTerms(draft) : []),
    [ready, dismissed, draft],
  );
  const isOpen = suggestions.length > 0 && !dismissed;
  const meta = getHpoMetadata();

  const onInputFocus = () => {
    setDismissed(false);
    ensureLoaded();
  };

  const onInputChange = (nextValue: string) => {
    setDismissed(false);
    setActiveIndex(-1);
    if (nextValue.trim()) ensureLoaded();
  };

  const selectSuggestion = (item: HpoSearchResult) => {
    setActiveIndex(-1);
    setDismissed(true);
    onCommit(item.text, item.hpoId);
  };

  const close = () => {
    setDismissed(true);
    setActiveIndex(-1);
  };

  const stepDown = (prev: number, len: number) => (prev < len - 1 ? prev + 1 : 0);
  const stepUp = (prev: number, len: number) => {
    if (prev <= 0) return prev === 0 ? -1 : len - 1;
    return prev - 1;
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && suggestions.length > 0) {
      e.preventDefault();
      setDismissed(false);
      setActiveIndex((prev) => stepDown(prev, suggestions.length));
      return;
    }
    if (e.key === "ArrowUp" && isOpen && suggestions.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => stepUp(prev, suggestions.length));
      return;
    }
    if (e.key === "Escape" && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== "Enter") return;
    e.preventDefault();
    const highlighted = isOpen && activeIndex >= 0 ? suggestions[activeIndex] : undefined;
    if (highlighted) selectSuggestion(highlighted);
    else {
      setActiveIndex(-1);
      onCommit(draft);
    }
  };

  return {
    isOpen,
    suggestions,
    activeIndex,
    version: meta?.version ?? DEFAULT_VERSION,
    licenseUrl: meta?.license ?? DEFAULT_LICENSE_URL,
    onInputFocus,
    onInputChange,
    selectSuggestion,
    close,
    handleKeyDown,
  };
}

interface HpoSuggestionsDropdownProps {
  listboxId: string;
  suggestions: HpoSearchResult[];
  activeIndex: number;
  version: string;
  licenseUrl: string;
  onSelect: (item: HpoSearchResult) => void;
}

export function HpoSuggestionsDropdown({
  listboxId,
  suggestions,
  activeIndex,
  version,
  licenseUrl,
  onSelect,
}: HpoSuggestionsDropdownProps) {
  return (
    <div className="absolute left-0 right-0 top-full mt-1 z-40 rounded-md border border-border bg-popover text-popover-foreground shadow-md overflow-hidden">
      <div
        id={listboxId}
        role="listbox"
        aria-label="HPO term suggestions"
        className="max-h-60 overflow-y-auto divide-y divide-border/50"
      >
        {suggestions.map((item, idx) => {
          const isSelected = idx === activeIndex;
          return (
            <button
              key={item.hpoId}
              id={`${listboxId}-opt-${idx}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={isSelected}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onSelect(item)}
              className={`min-h-[44px] w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                isSelected ? "bg-accent text-accent-foreground" : "hover:bg-accent/60"
              }`}
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium truncate">{item.text}</span>
                {item.matchedSynonym && (
                  <span className="block text-[10px] text-muted-foreground truncate">
                    Synonym: {item.matchedSynonym}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-mono text-muted-foreground shrink-0">{item.hpoId}</span>
            </button>
          );
        })}
      </div>
      <div className="border-t border-border bg-muted/40 px-3 py-1.5 text-[10px] text-muted-foreground flex items-center justify-between gap-2">
        <span>Suggestions: Human Phenotype Ontology ({version})</span>
        <a
          href={licenseUrl}
          target="_blank"
          rel="noopener noreferrer"
          onMouseDown={(e) => e.preventDefault()}
          className="underline hover:text-foreground shrink-0"
        >
          Licence
        </a>
      </div>
    </div>
  );
}
