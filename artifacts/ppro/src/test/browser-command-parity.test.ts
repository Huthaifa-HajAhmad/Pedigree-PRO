import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { IPC_COMMAND_NAMES } from "@workspace/api-client-react";
import * as browserBackend from "@workspace/browser-backend";
import { describe, it, expect } from "vitest";

function readTauriHandlerCommands(): string[] {
  const libRsPath = resolve(__dirname, "../../src-tauri/src/lib.rs");
  const source = readFileSync(libRsPath, "utf8");
  const match = source.match(/\.invoke_handler\(tauri::generate_handler!\[([\s\S]*?)\]\)/);
  if (!match) {
    throw new Error("Could not locate tauri::generate_handler![] in src-tauri/src/lib.rs");
  }

  const withoutComments = match[1]!
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");

  const names = new Set<string>();
  for (const m of withoutComments.matchAll(/[a-z_]+::([a-z0-9_]+)/g)) {
    names.add(m[1]!);
  }
  return [...names].sort();
}

describe("3-Way IPC Contract Parity (IpcContract === Browser Backend === Tauri Rust)", () => {
  it("exports a callable implementation in @workspace/browser-backend for every IpcContract command", () => {
    const exported = new Set(
      Object.entries(browserBackend)
        .filter(([, value]) => typeof value === "function")
        .map(([key]) => key),
    );
    const missing = IPC_COMMAND_NAMES.filter((name) => !exported.has(name));

    expect(missing).toEqual([]);
  });

  it("matches the exact command set registered in src-tauri/src/lib.rs with zero exemptions", () => {
    const contractCommands = [...IPC_COMMAND_NAMES].sort();
    const tauriCommands = readTauriHandlerCommands();

    expect(contractCommands).toEqual(tauriCommands);
    expect(contractCommands.length).toBe(50);
  });

  it("exports the sharing and key commands directly from @workspace/browser-backend", () => {
    for (const name of [
      "relay_share",
      "relay_receive",
      "relay_revoke",
      "relay_reply",
      "relay_read_reply",
      "store_profile_key",
      "get_profile_key",
      "delete_profile_key",
      "list_profile_keys",
      "import_pedigree_from_json",
      "wipe_all_data",
      "disable_zoom",
    ] as const) {
      expect(typeof (browserBackend as Record<string, unknown>)[name]).toBe("function");
    }
    expect(typeof browserBackend.update_profile).toBe("function");
  });
});
