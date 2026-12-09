import assert from "node:assert/strict";
import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build, loadConfigFromFile, preview } from "vite";
import { chromium } from "@playwright/test";
import { dense } from "./fixtures.mjs";
import { counterPlugin, counters } from "./counters.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const out = await mkdtemp(path.join(tmpdir(), "ppro-drag-"));
const env = { command: "build", mode: "production" };
const { config } = await loadConfigFromFile(env, path.join(root, "vite.config.ts"));
const counted = process.argv.includes("--counts");
const plugins = config.plugins.flat(Infinity).filter(p => !["visualizer", "sqljs-wasm"].includes(p.name));
if (counted) plugins.unshift(counterPlugin());
let browser, server;
try {
  await build({ ...config, configFile: false, logLevel: "error", plugins, build: { ...config.build, outDir: out } });
  await copyFile(path.resolve(root, "../../lib/browser-backend/node_modules/sql.js/dist/sql-wasm-browser.wasm"), path.join(out, "sql-wasm-browser.wasm"));
  server = await preview({ root, configFile: false, build: { outDir: out }, preview: { host: "127.0.0.1", port: 0 } });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(async () => {
    try { return Array.isArray(await window.apiClient.listProfiles()); }
    catch { return false; }
  });
  const size = Number(process.env.DRAG_PEOPLE ?? 200);
  assert(size >= 20 && size % 10 === 0);
  const fixture = dense(size);
  const byId = new Map(fixture.nodes.map(n => [n.id, n]));
  const couples = fixture.edges.filter(e => e.type === "couple");
  for (const [index, pair] of couples.entries()) {
    const x = 160 + index % (size / 10) * 210;
    byId.get(pair.sourceId).x = x;
    byId.get(pair.targetId).x = x + 96.8;
  }
  const id = await page.evaluate(async fixture => {
    const api = window.apiClient;
    await api.listProfiles();
    const profile = await api.createProfile({ display_name: "Benchmark", role_label: "Research" });
    localStorage.setItem("ppro_feature_tour_seen", "true");
    return (await api.createPedigree({ title: "Drag benchmark", creator_key: profile.public_key,
      canvas_data: JSON.stringify(fixture) })).id;
  }, fixture);
  await page.goto(new URL("/pedigrees/" + id, page.url()).href);
  const people = page.locator('svg[data-pedigree-canvas] g[role="img"]');
  await people.first().waitFor({ timeout: 120000 });
  assert.equal(await people.count(), size);
  console.error("Mounted", size, "people");
  const frames = Number(process.env.DRAG_FRAMES ?? 32);
  assert(Number.isInteger(frames) && frames >= 8);
  const measurement = await people.first().evaluate(async (person, { counts, frames }) => {
    const svg = person.closest("svg");
    const frame = () => new Promise(requestAnimationFrame);
    await frame();
    await frame();
    const rect = person.getBoundingClientRect();
    const mouse = (el, type, dx, buttons) => el.dispatchEvent(new MouseEvent(type, {
      bubbles: true, button: 0, buttons, clientX: rect.x + rect.width / 2 + dx, clientY: rect.y + rect.height / 2,
    }));
    mouse(person, "mousedown", 0, 1);
    mouse(svg, "mousemove", 8, 1);
    await frame();
    const before = person.getAttribute("transform");
    globalThis.layoutCounts = counts;
    const samples = [];
    const positions = new Set();
    let last = await frame();
    for (let i = 0; i < frames; i++) {
      mouse(svg, "mousemove", 8 + i * 4, 1);
      const now = await frame();
      samples.push(now - last);
      last = now;
      positions.add(person.getAttribute("transform"));
    }
    await frame();
    mouse(svg, "mouseup", 132, 0);
    return { samples, distinctPositions: positions.size, before, after: person.getAttribute("transform"), counts };
  }, { counts: counted ? counters() : null, frames });
  console.log(JSON.stringify({ chromium: browser.version(), ...measurement }));
  assert(measurement.distinctPositions > 2, "Mouse events must move the rendered person");
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => server.httpServer.close(resolve));
  await rm(out, { recursive: true, force: true });
}
