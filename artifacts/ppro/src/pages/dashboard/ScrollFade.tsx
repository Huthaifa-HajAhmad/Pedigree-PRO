import type { ReactNode } from "react";

/** A scrollable list area with a soft fade at the bottom edge. */
export function ScrollFade({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex-1 min-h-0">
      <div className="absolute inset-0 overflow-y-auto divide-y divide-border">
        {children}
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-10 pointer-events-none rounded-b-xl bg-gradient-to-b from-transparent to-card" />
    </div>
  );
}
