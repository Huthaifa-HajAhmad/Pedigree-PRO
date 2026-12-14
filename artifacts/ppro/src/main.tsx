import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { migrateLegacyKeys } from "./lib/safe-local-storage";
import { getDiagnosticsReport } from "./lib/diagnostics";
import * as api from "@workspace/api-client-react";
import { isTauriRuntime } from "@workspace/api-client-react";

migrateLegacyKeys();

if (typeof window !== "undefined" && (import.meta.env.DEV || import.meta.env.VITE_E2E === "1")) {
  const debugWindow = window as unknown as {
    apiClient?: typeof api;
    getDiagnosticsReport?: typeof getDiagnosticsReport;
  };
  debugWindow.apiClient = api;
  debugWindow.getDiagnosticsReport = getDiagnosticsReport;
}

if (typeof window !== "undefined" && isTauriRuntime()) {
  api.disableZoom().catch(() => {});
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
