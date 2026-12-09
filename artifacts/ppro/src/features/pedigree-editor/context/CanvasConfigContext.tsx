import { createContext, useContext, useEffect, useState, createElement, useRef, useMemo } from "react";
import { DEFAULT_CANVAS_CONFIG, type CanvasConfig } from "../canvas/config";
export { DEFAULT_CANVAS_CONFIG, type CanvasConfig } from "../canvas/config";

const STORAGE_KEY = "ppro_canvas_config";

/** Cleans up a saved config: numeric settings become numbers, and bad numbers are dropped. */
function normalizeStoredConfig(parsed: Record<string, unknown>): Partial<CanvasConfig> {
  for (const key of Object.keys(parsed)) {
    const val = parsed[key];
    const defaultVal = DEFAULT_CANVAS_CONFIG[key as keyof CanvasConfig];
    if (typeof defaultVal === "number") {
      const num = Number(val);
      if (!isFinite(num) || val === null || val === undefined) {
        delete parsed[key];
      } else {
        parsed[key] = num;
      }
    }
  }
  // Limits saved by earlier versions also hold a left edge. The layout now uses the grid for that edge.
  if (parsed.documentBounds && typeof parsed.documentBounds === "object") {
    const { maxX, maxY } = parsed.documentBounds as { maxX: unknown; maxY: unknown };
    parsed.documentBounds = { maxX, maxY };
  }
  return parsed as Partial<CanvasConfig>;
}

export function getStoredConfig(): Partial<CanvasConfig> {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v) {
      const parsed = JSON.parse(v);
      if (parsed && typeof parsed === "object") return normalizeStoredConfig(parsed);
    }
  } catch {}
  return {};
}

export function saveConfig(cfg: CanvasConfig) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)); } catch {}
}

let _moduleConfig: CanvasConfig = { ...DEFAULT_CANVAS_CONFIG, ...getStoredConfig() };

export function getModuleCanvasConfig(): CanvasConfig {
  return _moduleConfig;
}

export interface CanvasConfigContextValue {
  config: CanvasConfig;
  updateConfig: (patch: Partial<CanvasConfig>) => void;
}

export const CanvasConfigContext = createContext<CanvasConfigContextValue>({
  config: DEFAULT_CANVAS_CONFIG,
  updateConfig: () => {},
});

export function CanvasConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<CanvasConfig>(() => {
    const stored = getStoredConfig();
    return { ...DEFAULT_CANVAS_CONFIG, ...stored };
  });

  const configRef = useRef(config);
  configRef.current = config;

  useEffect(() => {
    _moduleConfig = config;
  }, [config]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) {
        const next = { ...DEFAULT_CANVAS_CONFIG, ...detail };
        setConfig(next);
      }
    };
    window.addEventListener("canvas-config-change", handler);
    return () => window.removeEventListener("canvas-config-change", handler);
  }, []);

  const updateConfig = (patch: Partial<CanvasConfig>) => {
    const next = { ...config, ...patch };
    setConfig(next);
    saveConfig(next);
    _moduleConfig = next;
  };

  return createElement(
    CanvasConfigContext.Provider,
    { value: { config, updateConfig } },
    children,
  );
}

export function useCanvasConfig() {
  return useContext(CanvasConfigContext);
}

export function CanvasConfigOverrideProvider({
  localConfig,
  onUpdateConfig,
  children,
}: {
  localConfig: Partial<CanvasConfig>;
  onUpdateConfig: (patch: Partial<CanvasConfig>) => void;
  children: React.ReactNode;
}) {
  const parentCtx = useContext(CanvasConfigContext);

  const mergedConfig = useMemo(() => {
    const merged = { ...parentCtx.config };
    for (const key of Object.keys(localConfig)) {
      const val = localConfig[key as keyof CanvasConfig];
      if (val !== undefined && val !== null && (typeof val !== "number" || isFinite(val))) {
        (merged as any)[key] = val;
      }
    }
    return merged;
  }, [parentCtx.config, localConfig]);

  useEffect(() => {
    _moduleConfig = mergedConfig;
    return () => {
      _moduleConfig = parentCtx.config;
    };
  }, [mergedConfig, parentCtx.config]);

  const value = useMemo(() => ({
    config: mergedConfig,
    updateConfig: onUpdateConfig,
  }), [mergedConfig, onUpdateConfig]);

  return createElement(
    CanvasConfigContext.Provider,
    { value },
    children,
  );
}
