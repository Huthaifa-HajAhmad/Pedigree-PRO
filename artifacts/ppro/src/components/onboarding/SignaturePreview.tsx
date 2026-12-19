import { Check, KeyRound } from "lucide-react";
import type { CSSProperties } from "react";
import { formatKeyFingerprint } from "@/lib/dashboard-utils";

interface SignaturePreviewProps {
  name: string;
  role: string;
  publicKey: string | null;
}

const delay = (ms: number) => ({ "--ppro-delay": `${ms}ms` }) as CSSProperties;

// Strokes are <path>s because `pathLength` is only reliable on paths in every engine.
const square = (x: number, y: number) => `M${x} ${y}h28v28h-28Z`;
const circle = (cx: number, cy: number) => `M${cx} ${cy - 14}a14 14 0 1 1 0 28a14 14 0 1 1 0 -28`;
const line = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1}L${x2} ${y2}`;

/** [path, draw delay in ms], in standard pedigree notation. */
const STROKES: ReadonlyArray<readonly [string, number]> = [
  // Generation I: deceased grandfather and grandmother
  [square(46, 26), 0],
  [line(40, 60, 80, 20), 250],
  [circle(130, 40), 80],
  [line(74, 40, 116, 40), 180],
  [line(95, 40, 95, 78), 320],
  [line(60, 78, 130, 78), 420],
  [line(60, 78, 60, 100), 480],
  [line(130, 78, 130, 100), 480],
  // Generation II: affected sister, proband and partner
  [circle(60, 114), 540],
  [square(116, 100), 560],
  [circle(210, 114), 660],
  [line(144, 114, 196, 114), 760],
  [line(170, 114, 170, 152), 860],
  // Generation III
  [square(156, 152), 940],
];

/**
 * A three-generation pedigree drawn once in standard notation, signed with the
 * clinician's name as they type. It shows what a profile is for: every save is
 * attributed and signed. Decorative geometry is aria-hidden; the signature is real text.
 */
export function SignaturePreview({ name, role, publicKey }: SignaturePreviewProps) {
  const trimmedName = name.trim();
  return (
    <figure className="w-full max-w-[28rem]">
      <div
        data-testid="signature-preview"
        className="rounded-xl border border-border bg-card p-7 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)]"
      >
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-medium text-foreground">Family pedigree</span>
          <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">Draft</span>
        </div>

        <svg
          viewBox="0 10 262 186"
          className="mt-5 w-full text-foreground"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          aria-hidden="true"
        >
          <g className="fill-muted-foreground stroke-none text-[10px]" style={{ fontFamily: "inherit" }}>
            <text x="6" y="44" className="ppro-ink" style={delay(0)}>
              I
            </text>
            <text x="6" y="118" className="ppro-ink" style={delay(500)}>
              II
            </text>
            <text x="6" y="170" className="ppro-ink" style={delay(900)}>
              III
            </text>
          </g>
          <g transform="translate(16 0)">
            {STROKES.map(([d, ms]) => (
              <path key={d} d={d} pathLength={1} className="ppro-draw" style={delay(ms)} />
            ))}
            <circle cx="60" cy="114" r="14" className="ppro-ink fill-current stroke-none" style={delay(900)} />

            {/* Proband arrow */}
            <g className="text-primary">
              <path d={line(92, 146, 111, 131)} pathLength={1} className="ppro-draw" style={delay(1080)} />
              <path
                d="M114 128 L104 130 L110 137 Z"
                className="ppro-ink fill-current stroke-none"
                style={delay(1240)}
              />
            </g>
          </g>
        </svg>

        <div className="mt-6 flex items-end justify-between gap-4 border-t border-border pt-4">
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">Signed by</div>
            <div
              className={`mt-0.5 truncate text-lg font-semibold tracking-tight ${
                trimmedName ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {trimmedName || "Your name"}
            </div>
            <div className="truncate text-sm text-muted-foreground">{role.trim() || "Your role"}</div>
          </div>
          <div className="shrink-0 text-right text-xs">
            {publicKey ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-mono">{formatKeyFingerprint(publicKey)}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                Key created on this device
              </span>
            )}
          </div>
        </div>
      </div>
      <figcaption className="mt-4 max-w-[26rem] text-sm leading-relaxed text-muted-foreground">
        Every pedigree you save is attributed to you and signed with a key created on this device.
      </figcaption>
    </figure>
  );
}
