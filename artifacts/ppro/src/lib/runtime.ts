import { isTauriRuntime } from "@workspace/api-client-react";

/** Where this session's data lives, for UI that must describe storage accurately. */
export type AppRuntime = "desktop" | "browser";

export function detectRuntime(): AppRuntime {
  return isTauriRuntime() ? "desktop" : "browser";
}
