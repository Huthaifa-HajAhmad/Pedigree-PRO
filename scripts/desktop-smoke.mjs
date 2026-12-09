#!/usr/bin/env node
/**
 * Desktop UI smoke test runner using W3C WebDriver via `tauri-driver`.
 *
 * Drives the compiled Tauri binary on Linux (WebKitWebDriver under Xvfb) or
 * Windows (msedgedriver / WebView2) with zero extra npm dependencies.
 *
 * Safety guard: on Windows/macOS, Tauri resolves app_data_dir() via OS APIs
 * rather than XDG env vars, so running locally would touch the signed-in user's
 * app data folder. Local runs require `--allow-local` (CI runners set CI=true).
 */

import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ELEMENT_KEY = "element-6066-11e4-a52e-4f735466cecf";
const DEFAULT_PORT = 4444;

function parseArgs(argv) {
  let binary = null;
  let port = DEFAULT_PORT;
  let allowLocal = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--binary" && argv[i + 1]) binary = argv[++i];
    else if (arg === "--port" && argv[i + 1]) port = Number(argv[++i]);
    else if (arg === "--allow-local") allowLocal = true;
  }
  return { binary, port, allowLocal };
}

function resolveBinary(explicit) {
  if (explicit) return resolve(explicit);
  const ext = process.platform === "win32" ? ".exe" : "";
  const candidates = [
    `artifacts/ppro/src-tauri/target/debug/pedigree-pro${ext}`,
    `artifacts/ppro/src-tauri/target/release/pedigree-pro${ext}`,
  ];
  const found = candidates.map((p) => resolve(p)).find((p) => existsSync(p));
  if (!found) {
    throw new Error(
      `Compiled Tauri binary not found. Build it first with:\n` +
      `  pnpm --filter @workspace/ppro exec tauri build --debug --no-bundle`,
    );
  }
  return found;
}

async function sleep(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

async function wd(baseUrl, method, path, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errCode = json?.value?.error ?? `${res.status} ${res.statusText}`;
    const errMsg = json?.value?.message ?? "";
    throw new Error(`WebDriver ${method} ${path} failed (${errCode}): ${errMsg}`);
  }
  return json.value;
}

async function waitForDriver(baseUrl, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/status`);
      if (res.ok) return;
    } catch {
      // Driver still starting
    }
    await sleep(250);
  }
  throw new Error(`tauri-driver did not become ready at ${baseUrl} within ${timeoutMs}ms`);
}

async function waitForText(baseUrl, sessionId, expected, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  const needle = expected.toLowerCase();
  let lastText = "";
  while (Date.now() < deadline) {
    lastText = await wd(baseUrl, "POST", `/session/${sessionId}/execute/sync`, {
      script: "return document.body ? (document.body.textContent || '') : '';",
      args: [],
    });
    if (typeof lastText === "string" && lastText.toLowerCase().includes(needle)) return;
    await sleep(300);
  }
  throw new Error(`Timed out waiting for text "${expected}". Last visible text:\n${String(lastText).slice(0, 400)}`);
}

async function waitForElement(baseUrl, sessionId, using, value, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr;
  while (Date.now() < deadline) {
    try {
      const el = await wd(baseUrl, "POST", `/session/${sessionId}/element`, { using, value });
      const id = el?.[ELEMENT_KEY];
      if (id) return id;
    } catch (err) {
      lastErr = err;
    }
    await sleep(250);
  }
  throw lastErr ?? new Error(`Element not found (${using}: ${value})`);
}

function buildDriverArgs(port) {
  const args = ["--port", String(port)];
  if (process.env.PPRO_NATIVE_DRIVER && existsSync(process.env.PPRO_NATIVE_DRIVER)) {
    args.push("--native-driver", process.env.PPRO_NATIVE_DRIVER);
  }
  return args;
}

async function runSmokeChecks(baseUrl, sessionId) {
  const title = await wd(baseUrl, "GET", `/session/${sessionId}/title`);
  assert.equal(title, "Pedigree PRO", `Expected window title "Pedigree PRO", got "${title}"`);

  const inTauri = await wd(baseUrl, "POST", `/session/${sessionId}/execute/sync`, {
    script: "return Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__);",
    args: [],
  });
  assert.equal(inTauri, true, "Expected Tauri desktop runtime globals to be present");

  await waitForText(baseUrl, sessionId, "Welcome to Pedigree PRO");
  const setupBtn = await waitForElement(baseUrl, sessionId, "xpath", "//button[contains(normalize-space(.), 'Set Up Profile')]");
  await wd(baseUrl, "POST", `/session/${sessionId}/element/${setupBtn}/click`, {});

  const nameInput = await waitForElement(baseUrl, sessionId, "css selector", "#onboarding-display-name");
  await wd(baseUrl, "POST", `/session/${sessionId}/element/${nameInput}/value`, { text: "Dr. Desktop Smoke" });
  const createBtn = await waitForElement(baseUrl, sessionId, "xpath", "//button[contains(normalize-space(.), 'Create My Profile')]");
  await wd(baseUrl, "POST", `/session/${sessionId}/element/${createBtn}/click`, {});

  await waitForText(baseUrl, sessionId, "Dr. Desktop Smoke");
  const settingsLink = await waitForElement(baseUrl, sessionId, "css selector", '[data-testid="nav-settings"]');
  await wd(baseUrl, "POST", `/session/${sessionId}/element/${settingsLink}/click`, {});

  const securityTab = await waitForElement(baseUrl, sessionId, "css selector", "#settings-tab-security");
  await wd(baseUrl, "POST", `/session/${sessionId}/element/${securityTab}/click`, {});
  await waitForText(baseUrl, sessionId, "SQLCipher");
  await waitForText(baseUrl, sessionId, "Database Backup & Disaster Recovery");
}

async function main() {
  const { binary, port, allowLocal } = parseArgs(process.argv.slice(2));
  const isCI = process.env.CI === "true" || process.env.GITHUB_ACTIONS === "true";
  if (!isCI && !allowLocal && process.platform !== "linux") {
    throw new Error(
      "Refusing to run desktop smoke test outside CI on Windows/macOS without --allow-local " +
      "(Tauri uses the OS user data folder on this platform).",
    );
  }

  const appBinary = resolveBinary(binary);
  const isolatedRoot = mkdtempSync(join(tmpdir(), "ppro-desktop-smoke-"));
  const baseUrl = `http://127.0.0.1:${port}`;
  const driverEnv = { ...process.env };
  if (process.platform === "linux") {
    driverEnv.XDG_DATA_HOME = join(isolatedRoot, "data");
    driverEnv.XDG_CONFIG_HOME = join(isolatedRoot, "config");
  }
  const driver = spawn("tauri-driver", buildDriverArgs(port), {
    stdio: "inherit",
    env: driverEnv,
  });

  let sessionId = null;
  try {
    await waitForDriver(baseUrl);
    const session = await wd(baseUrl, "POST", "/session", {
      capabilities: {
        alwaysMatch: {
          browserName: "wry",
          "tauri:options": { application: appBinary },
        },
      },
    });
    sessionId = session.sessionId;
    assert.ok(sessionId, "tauri-driver did not return a sessionId");
    await runSmokeChecks(baseUrl, sessionId);
    console.log("Desktop UI smoke test passed.");
  } finally {
    if (sessionId) {
      await wd(baseUrl, "DELETE", `/session/${sessionId}`).catch(() => {});
    }
    driver.kill();
    rmSync(isolatedRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
