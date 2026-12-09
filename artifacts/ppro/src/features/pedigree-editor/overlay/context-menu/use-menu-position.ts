import { useEffect, useState } from "react";
import type { MenuRefs } from "./types";

/** Keeps the menu inside the window: it opens to the left or moves up when it would overflow. */
export function useMenuPosition(position: { x: number; y: number }, { menuRef, contentRef }: MenuRefs) {
  const [pos, setPos] = useState({ x: position.x, y: position.y });

  useEffect(() => {
    const menu = menuRef.current;
    const content = contentRef.current;
    if (!menu || !content) return;

    const ro = new ResizeObserver(() => {
      const mh = menu.offsetHeight;
      const mw = 220;
      let x = position.x;
      let y = position.y;
      if (x + mw > window.innerWidth) x = Math.max(8, position.x - mw);
      if (y + mh > window.innerHeight - 16) y = Math.max(8, window.innerHeight - mh - 16);
      setPos({ x, y });
    });
    ro.observe(content);
    return () => ro.disconnect();
  }, [position, menuRef, contentRef]);

  return pos;
}
