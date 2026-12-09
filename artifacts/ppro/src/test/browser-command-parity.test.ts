import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as browserBackend from "@workspace/browser-backend";

/**
 * Commands that only exist in the Tauri backend and are never dispatched to the
 * browser backend. They appear in `BrowserCommandName` only because the adapter
 * cannot narrow the mode at the type level; every call site guards on
 * `detectApiMode() === "tauri"` before reaching `apiCall`.
 */
const TAURI_ONLY_COMMANDS = new Set([
  "delete_profile_key",
]);

function readBrowserCommandNames(): string[] {
  const adapterPath = resolve(__dirname, "../../../../lib/api-client-react/src/adapter.ts");
  const source = readFileSync(adapterPath, "utf8");
  const match = source.match(/type BrowserCommandName =([\s\S]*?);/);
  if (!match) throw new Error("Could not locate BrowserCommandName in adapter.ts");

  const names = new Set<string>();
  for (const m of match[1]!.matchAll(/"([a-z0-9_]+)"/g)) names.add(m[1]!);
  return [...names];
}

describe("Browser backend command parity (A8)", () => {
  it("exports a callable implementation for every browser command", () => {
    const exported = new Set(Object.keys(browserBackend));
    const missing = readBrowserCommandNames().filter(
      (name) => !TAURI_ONLY_COMMANDS.has(name) && !exported.has(name)
    );

    expect(missing).toEqual([]);
  });

  it("exports the sharing commands used by the relay UI", () => {
    for (const name of ["relay_share", "relay_revoke"]) {
      expect(typeof (browserBackend as Record<string, unknown>)[name]).toBe("function");
    }
    expect(typeof browserBackend.update_profile).toBe("function");
  });

  it("does not expose relay_receive, since nothing calls it as a command", () => {
    expect(readBrowserCommandNames()).not.toContain("relay_receive");
    expect(Object.keys(browserBackend)).not.toContain("relay_receive");
  });
});
