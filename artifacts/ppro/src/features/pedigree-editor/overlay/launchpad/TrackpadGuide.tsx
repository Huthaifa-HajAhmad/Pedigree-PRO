import { useEffect, useState, type CSSProperties } from "react";
import { useMediaQuery } from "@/hooks/use-media-query";

/** How long one gesture is shown. Matches the length of the .gesture-anim animations. */
export const GESTURE_MS = 2600;

// Only gestures the canvas really supports (see handleWheel and handleSVGMouseDown).
const GESTURES = [
  { id: "pan", gesture: "Slide two fingers", result: "move around" },
  { id: "zoom", gesture: "Pinch", result: "zoom" },
  { id: "select", gesture: "Click and drag", result: "select people" },
  { id: "menu", gesture: "Two-finger click", result: "person menu" },
] as const;

type GestureId = (typeof GESTURES)[number]["id"];

function Finger({ x, y, motion, style }: { x: number; y: number; motion: string; style?: CSSProperties }) {
  return (
    <circle
      cx={x}
      cy={y}
      r={9}
      className="gesture-anim fill-primary/25 stroke-primary"
      strokeWidth={1.5}
      style={{ animationName: motion, ...style }}
    />
  );
}

const spread = (x: number, y: number) => ({ "--spread-x": `${x}px`, "--spread-y": `${y}px` }) as CSSProperties;

/** What the fingers do. The thin lines stay visible, so the drawing also makes sense without motion. */
const DRAWINGS: Record<GestureId, React.ReactNode> = {
  pan: (
    <>
      <path d="M38 48H18m6-6-6 6 6 6M142 48h20m-6-6 6 6-6 6" className="stroke-muted-foreground" />
      <Finger x={78} y={50} motion="gesture-pan" />
      <Finger x={102} y={46} motion="gesture-pan" />
    </>
  ),
  zoom: (
    <>
      <path d="M44 72 32 80m1-8-1 8 8 0M136 24l12-8m-1 8 1-8-8 0" className="stroke-muted-foreground" />
      <Finger x={78} y={54} motion="gesture-spread" style={spread(-20, 12)} />
      <Finger x={102} y={42} motion="gesture-spread" style={spread(20, -12)} />
    </>
  ),
  select: (
    <>
      <rect
        x={58}
        y={28}
        width={64}
        height={40}
        rx={2}
        className="gesture-anim fill-primary/10 stroke-primary"
        strokeDasharray="4 3"
        style={{ animationName: "gesture-marquee", transformOrigin: "0 0" }}
      />
      <Finger x={122} y={68} motion="gesture-drag" />
    </>
  ),
  menu: (
    <>
      <Finger x={62} y={50} motion="gesture-tap" />
      <Finger x={86} y={46} motion="gesture-tap" />
      <g className="gesture-anim" style={{ animationName: "gesture-appear" }}>
        <rect x={106} y={26} width={44} height={40} rx={5} className="fill-card stroke-border" />
        <path d="M113 36h26M113 46h30M113 56h20" className="stroke-muted-foreground" />
      </g>
    </>
  ),
};

/** A trackpad that plays each gesture in turn. Picking one in the list keeps that one on show. */
export function TrackpadGuide() {
  const [active, setActive] = useState<GestureId>("pan");
  const [picked, setPicked] = useState(false);
  const prefersLessMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const isCycling = !picked && !prefersLessMotion;

  useEffect(() => {
    if (!isCycling) return;
    const timer = setInterval(() => {
      setActive((id) => GESTURES[(GESTURES.findIndex((g) => g.id === id) + 1) % GESTURES.length]!.id);
    }, GESTURE_MS);
    return () => clearInterval(timer);
  }, [isCycling]);

  return (
    <div className="launchpad-trackpad pointer-coarse:hidden">
      <svg
        aria-hidden="true"
        data-testid="trackpad-drawing"
        data-gesture={active}
        viewBox="0 0 180 96"
        fill="none"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="launchpad-drawing h-24 w-full rounded-xl border border-border bg-muted/60"
      >
        <g key={active}>{DRAWINGS[active]}</g>
      </svg>
      <div role="group" aria-label="Trackpad gestures" className="-mx-1.5 mt-2">
        {GESTURES.map(({ id, gesture, result }) => {
          const isPicked = picked && active === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={isPicked}
              onClick={() => {
                setPicked(!isPicked);
                setActive(id);
              }}
              className={`launchpad-gesture flex min-h-6 w-full items-center gap-1.5 rounded-md px-1.5 text-left text-xs transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active === id ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              <span className="font-medium">{gesture}</span>
              <span>{result}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
