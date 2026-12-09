/**
 * Why the database did not open at startup. Only the desktop app fills this in. The browser
 * reports a failed database start through the error that initDb throws instead.
 */
export interface StartupError {
  kind: "quarantined" | "open_failed";
  message: string;
  quarantine_dir?: string | null;
}

/** The browser has no startup error of its own to report, so this always returns null. */
export function get_startup_error(): StartupError | null {
  return null;
}
