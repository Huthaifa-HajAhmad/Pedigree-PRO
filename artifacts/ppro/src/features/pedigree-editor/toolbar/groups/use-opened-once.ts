import { useState } from "react";

/**
 * Returns true from the first render where `open` is true, and stays true after the dialog closes.
 * A lazily loaded dialog stays in the page this way, so its close animation can still finish.
 */
export function useOpenedOnce(open: boolean): boolean {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return opened || open;
}
