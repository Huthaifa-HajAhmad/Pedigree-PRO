import { ArrowLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CanvasData, PedigreeNode } from "../canvas/types";
import { connectionBatches, type Connection } from "./family-relations";

interface Props {
  canvas: CanvasData;
  source: PedigreeNode;
  target: PedigreeNode;
  autoLabels: Map<string, string>;
  arabic: boolean;
  onTrace?: (nodes: PedigreeNode[]) => void;
  onBack: () => void;
}

function formatPersonLabel(node: PedigreeNode, autoLabels: Map<string, string>) {
  return [node.label?.trim() || "Unnamed", autoLabels.get(node.id)].filter(Boolean).join(" ");
}

export function ConnectionExplorer({ canvas, source, target, autoLabels, arabic, onTrace, onBack }: Props) {
  const stream = useRef<ReturnType<typeof connectionBatches> | null>(null);
  const pending = useRef<Connection[] | null>(null);
  const [routes, setRoutes] = useState<Connection[]>([]);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => {
    const gen = connectionBatches(canvas, source.id, target.id);
    stream.current = gen;
    const first = gen.next();
    const initial = first.value ?? [];
    setRoutes(initial);
    setSelected(null);
    setPaused(false);
    if (first.done) {
      pending.current = null;
      setDone(true);
    } else {
      const lookahead = gen.next();
      pending.current = lookahead.done ? null : (lookahead.value ?? []);
      setPaused(pending.current?.length === 0);
      setDone(Boolean(lookahead.done));
    }
    return () => onTrace?.([]);
  }, [canvas, source.id, target.id, onTrace]);
  function more() {
    const batch = pending.current;
    if (!batch || !stream.current) return;
    if (batch.length) setRoutes((prev) => [...prev, ...batch]);
    const next = stream.current.next();
    pending.current = next.done ? null : (next.value ?? []);
    setPaused(pending.current?.length === 0);
    setDone(Boolean(next.done));
  }
  return (
    <section className="space-y-3">
      <button
        type="button"
        data-testid="back-relations"
        className="flex items-center gap-2 min-h-11 text-sm font-semibold text-primary"
        onClick={onBack}
      >
        <ArrowLeft size={15} />
        All relatives
      </button>
      <h3 className="text-base font-semibold">
        {formatPersonLabel(source, autoLabels)} → {formatPersonLabel(target, autoLabels)}
      </h3>
      <p className="text-xs text-muted-foreground">
        Select a route to trace it. These are recorded links, including partnerships and unconfirmed people. Each person
        appears once per route.
      </p>
      {routes.map((route, i) => (
        <button
          key={i}
          type="button"
          data-testid="connection-path"
          aria-pressed={selected === i}
          className="w-full rounded-xl border p-3 text-left hover:bg-accent aria-pressed:border-teal-600 aria-pressed:bg-teal-500/10"
          onClick={() => {
            setSelected(i);
            onTrace?.([source, ...route.path]);
          }}
        >
          <span className="flex items-center gap-2 text-sm font-semibold">
            <span className="text-teal-700 dark:text-teal-300">#{i + 1}</span>
            {route.label.en}
            {arabic && (
              <bdi dir="rtl" lang="ar" className="ml-auto">
                {route.label.ar}
              </bdi>
            )}
          </span>
          {route.path.map((node, j) => (
            <span key={node.id} className="mt-2 flex items-center gap-1 text-xs">
              <ChevronRight size={13} />
              <span className="font-medium">{formatPersonLabel(node, autoLabels)}</span>
              <span className="ml-auto text-muted-foreground">{route.steps[j]!.en}</span>
              {arabic && (
                <bdi lang="ar" dir="rtl">
                  {route.steps[j]!.ar}
                </bdi>
              )}
            </span>
          ))}
        </button>
      ))}
      {paused && !done && (
        <p role="status" className="text-center text-xs text-muted-foreground">
          Search paused. More routes may exist.
          {arabic && (
            <span className="block" lang="ar" dir="rtl">
              توقّف البحث مؤقتًا. قد توجد مسارات أخرى.
            </span>
          )}
        </p>
      )}
      {done ? (
        <p role="status" className="text-center text-xs text-muted-foreground">
          {routes.length} recorded {routes.length === 1 ? "route" : "routes"} · Search complete
          {arabic && (
            <span className="block" lang="ar" dir="rtl">
              اكتمل البحث. عدد المسارات المسجّلة: {routes.length}
            </span>
          )}
        </p>
      ) : (
        <button
          type="button"
          onClick={more}
          className="min-h-11 w-full rounded-full bg-action surface-action text-sm font-medium text-action-foreground hover:bg-action-hover"
        >
          {paused ? "Continue searching" : "Find more paths"}
          {arabic && (
            <bdi lang="ar" dir="rtl" className="ms-2">
              {paused ? "متابعة البحث" : "عرض المزيد من المسارات"}
            </bdi>
          )}
        </button>
      )}
    </section>
  );
}
