import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { migrateLegacyKeys } from "./lib/safe-local-storage";
import * as api from "@workspace/api-client-react";
import { isTauriRuntime } from "@workspace/api-client-react";

migrateLegacyKeys();

if (typeof window !== "undefined" && (import.meta.env.DEV || import.meta.env.VITE_E2E === "1")) {
  (window as unknown as { apiClient?: typeof api }).apiClient = api;
}

if (typeof window !== "undefined" && isTauriRuntime()) {
  api.disableZoom().catch(() => {});
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
