const KEY_ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"] as const;

const ADD_KEYS = [
  { key: "M", label: "male" },
  { key: "F", label: "female" },
  { key: "U", label: "unknown" },
] as const;

const RELATIVE_KEYS = [
  { key: "R", label: "partner" },
  { key: "B", label: "sibling" },
  { key: "C", label: "child" },
] as const;

// Keys that add a person are dark. Keys that need somebody selected first are blue.
const ADD_STYLE = "border-action bg-action text-action-foreground";
const RELATIVE_STYLE = "border-primary/40 bg-primary/10 text-primary";
const PLAIN_STYLE = "border-border bg-card text-muted-foreground/60";

function styleOf(letter: string): string {
  if (ADD_KEYS.some(({ key }) => key === letter)) return `${ADD_STYLE} font-semibold`;
  if (RELATIVE_KEYS.some(({ key }) => key === letter)) return `${RELATIVE_STYLE} font-semibold`;
  return PLAIN_STYLE;
}

function KeyList({
  title,
  keys,
  keyStyle,
}: {
  title: string;
  keys: ReadonlyArray<{ key: string; label: string }>;
  keyStyle: string;
}) {
  return (
    <div>
      <dt className="text-xs font-medium text-foreground">{title}</dt>
      <dd className="mt-1 flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-muted-foreground">
        {keys.map(({ key, label }) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <kbd
              className={`inline-flex h-5 min-w-5 items-center justify-center rounded border font-sans text-[11px] font-semibold ${keyStyle}`}
            >
              {key}
            </kbd>
            {label}
          </span>
        ))}
      </dd>
    </div>
  );
}

/** A small keyboard with the drawing keys lit up, and what each of them does. */
export function KeyboardGuide() {
  return (
    <div>
      <div
        aria-hidden="true"
        data-testid="keyboard-drawing"
        className="launchpad-drawing w-fit rounded-xl border border-border bg-muted/60 p-2"
      >
        {KEY_ROWS.map((row, i) => (
          <div key={row} className="mb-1 flex gap-1 last:mb-0" style={{ paddingLeft: `${i * 10}px` }}>
            {[...row].map((letter) => (
              <span
                key={letter}
                className={`flex h-6 w-6 items-center justify-center rounded-md border text-[11px] shadow-[0_1px_0_rgba(15,23,42,0.12)] ${styleOf(letter)}`}
              >
                {letter}
              </span>
            ))}
          </div>
        ))}
      </div>
      <dl data-testid="launchpad-keys" className="mt-3 space-y-2.5">
        <KeyList title="Add a person" keys={ADD_KEYS} keyStyle={ADD_STYLE} />
        <KeyList title="With one person selected" keys={RELATIVE_KEYS} keyStyle={RELATIVE_STYLE} />
      </dl>
    </div>
  );
}
