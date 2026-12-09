import type { CanvasData } from "../canvas/types";
import { DEFAULT_CANVAS_CONFIG, type CanvasConfig } from "../canvas/config";
import { parseRiskSettings } from "@/lib/risk-settings-canvas";
import { optionalString } from "./canvas-parse-scalars";

// String settings that only accept a fixed set of values. Any other saved value is dropped.
const ALLOWED_CONFIG_VALUES: Record<string, readonly unknown[]> = {
  gridStyle: ["lines", "dots", "crosses"],
  annDefaultPos: ["above", "below", "left", "right"],
};

function isSavedConfigValue(key: string, defaultValue: unknown, value: unknown): boolean {
  if (typeof value !== typeof defaultValue) return false;
  if (typeof value === "number" && !Number.isFinite(value)) return false;
  const allowed = ALLOWED_CONFIG_VALUES[key];
  return allowed === undefined || allowed.includes(value);
}

// Keeps the saved document size only when both sides are finite numbers.
function parseDocumentBounds(raw: unknown): { maxX: number; maxY: number } | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const { maxX, maxY } = raw as Record<string, unknown>;
  if (typeof maxX === "number" && typeof maxY === "number" && Number.isFinite(maxX) && Number.isFinite(maxY)) {
    return { maxX, maxY };
  }
  return undefined;
}

function parseSavedConfig(raw: unknown): Partial<CanvasConfig> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const saved = raw as Record<string, unknown>;
  const fields: [string, unknown][] = Object.entries(DEFAULT_CANVAS_CONFIG)
    .filter(([key, defaultValue]) => isSavedConfigValue(key, defaultValue, saved[key]))
    .map(([key]): [string, unknown] => [key, saved[key]]);
  const bounds = parseDocumentBounds(saved.documentBounds);
  if (bounds) fields.push(["documentBounds", bounds]);
  return Object.fromEntries(fields) as Partial<CanvasConfig>;
}

export function parseSettings(raw: any): NonNullable<CanvasData["settings"]> | undefined {
  if (!raw) return undefined;
  const risk = parseRiskSettings(raw.risk);
  return {
    themeId: optionalString(raw.themeId) as NonNullable<CanvasData["settings"]>["themeId"],
    config: parseSavedConfig(raw.config),
    ...(risk ? { risk } : {}),
  };
}
