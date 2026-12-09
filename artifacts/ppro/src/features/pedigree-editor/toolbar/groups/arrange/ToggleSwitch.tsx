/** The on/off track and knob used by the switches in the arrange menus. */
export function ToggleSwitch({ on }: { on: boolean }) {
  return (
    <div
      className={`w-9 h-5 rounded-full border transition-all relative flex-shrink-0 ${
        on ? "border-primary bg-primary" : "border-border bg-muted"
      }`}
    >
      <span
        className={`absolute top-[1px] left-[1px] w-4 h-4 rounded-full shadow-sm transition-transform bg-card ${
          on ? "translate-x-[16px]" : "translate-x-0"
        }`}
      />
    </div>
  );
}
