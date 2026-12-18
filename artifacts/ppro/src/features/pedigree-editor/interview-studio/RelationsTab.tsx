import { ChevronRight, HeartHandshake, Languages, Route } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PedigreeSymbolGlyph } from "../panels/family-interview/PedigreeSymbolGlyph";
import { ConnectionExplorer } from "./ConnectionExplorer";
import type { InterviewFlightDeckProps } from "./InterviewFlightDeck";
import { PairRelationSummary } from "./PairRelationSummary";
import { familyRelations } from "./family-relations";
import { getInterviewClinicalStatus } from "./interview-status";
import { usePairDescription } from "./usePairDescription";

const NO_ROWS: ReturnType<typeof familyRelations> = new Map();

export function RelationsTab({
  canvas,
  selectedNode,
  selectedPair = null,
  autoLabels,
  onSelectNode,
  onSelectPair,
  onOpenPairActions,
  arabic,
  onTrace,
  toggle,
}: Pick<
  InterviewFlightDeckProps,
  "canvas" | "selectedNode" | "selectedPair" | "autoLabels" | "onSelectNode" | "onTrace"
> & {
  arabic: boolean;
  toggle: () => void;
  /** Selects the pair so its actions (link, twins, children) are one tab away; keyboard-reachable via Paths. */
  onSelectPair?: (aId: string, bId: string) => void;
  onOpenPairActions?: () => void;
}) {
  const source = selectedPair?.[0] ?? selectedNode ?? canvas.nodes.find((n) => n.proband) ?? canvas.nodes[0];
  const pairDescription = usePairDescription(canvas, selectedPair?.[0].id ?? null, selectedPair?.[1].id ?? null);
  // Pair mode never shows the single-person list, so skip building its relation table.
  const rows = useMemo(
    () => (selectedPair ? NO_ROWS : familyRelations(canvas, source?.id ?? "")),
    [canvas, source?.id, selectedPair],
  );
  const pointerRow = useRef<string | null>(null);
  const [query, setQuery] = useState("");
  useEffect(() => () => onTrace?.([]), [source?.id, onTrace, query]);
  const [pair, setPair] = useState<{ from: string; to: string } | null>(null);
  if (!source) {
    return (
      <p role="status" className="py-4 text-center text-xs text-muted-foreground">
        Add a person to the pedigree to explore family relationships.
      </p>
    );
  }
  const target = pair?.from === source.id ? canvas.nodes.find((n) => n.id === pair.to) : undefined;
  if (selectedPair && pairDescription)
    return (
      <section className="space-y-3">
        <PairRelationSummary pair={selectedPair} description={pairDescription} autoLabels={autoLabels} />
        {onOpenPairActions && (
          <button
            type="button"
            data-testid="button-pair-actions"
            onClick={onOpenPairActions}
            className="flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-medium hover:bg-accent"
          >
            <HeartHandshake className="h-4 w-4" aria-hidden="true" />
            Link, twins or children
          </button>
        )}
        <ConnectionExplorer
          source={selectedPair[0]}
          target={selectedPair[1]}
          canvas={canvas}
          autoLabels={autoLabels}
          arabic
          onTrace={onTrace}
          onBack={() => onSelectNode(selectedPair[0].id)}
        />
      </section>
    );
  if (target)
    return (
      <ConnectionExplorer
        source={source}
        target={target}
        canvas={canvas}
        autoLabels={autoLabels}
        arabic={arabic}
        onTrace={onTrace}
        onBack={() => setPair(null)}
      />
    );
  const others = canvas.nodes
    .filter((n) => n.id !== source.id)
    .sort((a, b) => (rows.get(a.id)?.path.length ?? Infinity) - (rows.get(b.id)?.path.length ?? Infinity));
  const needle = query.trim().toLowerCase();
  const filtered = others.filter((n) => {
    const row = rows.get(n.id);
    const en = row?.en ?? "No recorded path";
    const ar = row?.ar ?? "لا يوجد مسار مسجّل";
    return [n.label, autoLabels.get(n.id), en, arabic ? ar : "", arabic ? row?.also?.ar : "", row?.also?.en]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2 rounded-xl bg-teal-50 dark:bg-teal-950 px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Relationships to</p>
          <h3 className="truncate text-lg font-semibold">
            {source.label || "Unnamed"}{" "}
            <span className="font-mono text-sm text-teal-700 dark:text-teal-300">{autoLabels.get(source.id)}</span>
          </h3>
        </div>
        <button
          type="button"
          lang="ar"
          aria-pressed={arabic}
          onClick={toggle}
          className="flex min-h-11 items-center gap-2 rounded-full border px-3 font-semibold aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary"
        >
          <Languages size={18} />
          العربية
        </button>
      </div>
      <p className="text-xs text-muted-foreground">
        Select a person to switch focus, or choose Paths to explore every connection.
      </p>
      <input
        type="search"
        aria-label="Filter relatives"
        placeholder="Find a name, number or relationship"
        className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="divide-y divide-border">
        {filtered.length === 0 ? (
          <p role="status" className="py-4 text-center text-xs text-muted-foreground">
            No relatives found
          </p>
        ) : (
          filtered.map((n) => {
            const row = rows.get(n.id);
            const en = row?.en ?? "No recorded path";
            const ar = row?.ar ?? "لا يوجد مسار مسجّل";
            const personDisplay = [n.label?.trim() || "Unnamed", autoLabels.get(n.id)].filter(Boolean).join(" ");
            return (
              <div key={n.id} className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid={"relation-" + n.id}
                  onMouseMove={(e) => {
                    if (pointerRow.current === n.id || (!e.movementX && !e.movementY)) return;
                    pointerRow.current = n.id;
                    onTrace?.(row ? [source, ...row.path] : []);
                  }}
                  onMouseLeave={() => {
                    if (pointerRow.current === n.id) {
                      pointerRow.current = null;
                      onTrace?.([]);
                    }
                  }}
                  onFocus={() => {
                    pointerRow.current = null;
                    onTrace?.(row ? [source, ...row.path] : []);
                  }}
                  onBlur={() => onTrace?.([])}
                  onClick={() => {
                    setQuery("");
                    onSelectNode(n.id);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-1 py-3 text-left hover:bg-teal-50 dark:hover:bg-teal-950 focus-visible:bg-accent"
                >
                  <PedigreeSymbolGlyph
                    type={n.type}
                    status={getInterviewClinicalStatus(n)}
                    deceased={n.deceased}
                    size={24}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {n.label || "Unnamed"}{" "}
                      <span className="font-mono text-xs font-normal text-muted-foreground">
                        {autoLabels.get(n.id)}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm font-medium text-primary">
                      <span>
                        {en}
                        {row?.also && " · " + row.also.en}
                      </span>
                      {arabic && (
                        <bdi lang="ar" dir="rtl" className="text-base font-semibold text-teal-800 dark:text-teal-200">
                          {ar}
                          {row?.also && " · " + row.also.ar}
                        </bdi>
                      )}
                    </span>
                    {row && row.path.length > 1 && (
                      <span className="block text-xs text-muted-foreground">
                        Via{" "}
                        {row.path
                          .slice(0, -1)
                          .map((p) => [p.label?.trim() || "Unnamed", autoLabels.get(p.id)].filter(Boolean).join(" "))
                          .join(" → ")}
                      </span>
                    )}
                  </span>
                  <ChevronRight size={15} className="text-muted-foreground" />
                </button>
                {row && (
                  <button
                    type="button"
                    data-testid={"paths-" + n.id}
                    aria-label={"Paths to " + personDisplay}
                    className="flex min-h-11 min-w-12 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium text-teal-700 hover:bg-teal-500/10 dark:text-teal-300"
                    onClick={() => {
                      onTrace?.([]);
                      if (onSelectPair) onSelectPair(source.id, n.id);
                      else setPair({ from: source.id, to: n.id });
                    }}
                  >
                    <Route size={16} />
                    Paths
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
