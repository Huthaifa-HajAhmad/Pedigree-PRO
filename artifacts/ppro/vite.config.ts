import crypto from "crypto";
import fs from "fs";
import { createRequire } from "module";
import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { visualizer } from "rollup-plugin-visualizer";
import { defineConfig, loadEnv, searchForWorkspaceRoot } from "vite";
import pkg from "./package.json";

const rawPort = process.env.PORT ?? "4173";
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? "/";

function resolveSqljsWasmPath(): string {
  try {
    const require = createRequire(
      path.join(import.meta.dirname, "..", "..", "lib", "browser-backend", "src", "index.ts"),
    );
    const sqljsDir = path.dirname(require.resolve("sql.js"));
    return path.join(sqljsDir, "sql-wasm-browser.wasm");
  } catch {
    const wasmRel = path.join("..", "..", "node_modules", "sql.js", "dist", "sql-wasm-browser.wasm");
    return path.join(import.meta.dirname, wasmRel);
  }
}

function computeSqljsWasmVersion(wasmPath: string): string {
  try {
    if (fs.existsSync(wasmPath)) {
      return crypto.createHash("sha256").update(fs.readFileSync(wasmPath)).digest("hex").slice(0, 12);
    }
  } catch {
    // Fall back when WASM binary is unreadable during config loading.
  }
  return "1.17.0";
}

function sqljsWasmPlugin(wasmPath: string) {
  return {
    name: "sqljs-wasm",
    configureServer(server: any) {
      server.middlewares.use("/sql-wasm-browser.wasm", (req: any, res: any, _next: any) => {
        if (fs.existsSync(wasmPath)) {
          const stat = fs.statSync(wasmPath);
          const reqUrl = String(req.originalUrl ?? req.url ?? "");
          const hasVersionQuery = /[?&]v=[A-Za-z0-9._-]+/.test(reqUrl);
          res.setHeader("Content-Type", "application/wasm");
          res.setHeader("Content-Length", String(stat.size));
          res.setHeader("Access-Control-Allow-Origin", "*");
          res.setHeader("Cache-Control", hasVersionQuery ? "public, max-age=31536000, immutable" : "no-cache");
          fs.createReadStream(wasmPath).pipe(res);
        } else {
          res.statusCode = 404;
          res.end("WASM file not found: " + wasmPath);
        }
      });
    },
    writeBundle() {
      if (!fs.existsSync(wasmPath)) {
        throw new Error("sql.js WASM not found: " + wasmPath);
      }
      const outDir = path.join(import.meta.dirname, "dist", "public");
      fs.mkdirSync(outDir, { recursive: true });
      fs.copyFileSync(wasmPath, path.join(outDir, "sql-wasm-browser.wasm"));
    },
  };
}

const STATIC_EXT_RE = /\.(js|css|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|eot|wasm|map|html|json|txt)$/i;

function spaFallbackPlugin() {
  const rewrite = (req: any, res: any, next: any) => {
    const pathname = req.url ? req.url.split("?")[0] : "";
    if (req.method === "GET" && pathname && !STATIC_EXT_RE.test(pathname) && !pathname.startsWith("/@")) {
      req.url = "/index.html";
    }
    next();
  };
  return {
    name: "spa-fallback",
    // NOTE: configureServer intentionally omitted. Vite's dev server already
    // handles SPA fallback natively for unmatched routes. Adding our own
    // rewrite causes vite:import-analysis to try parsing index.html as JS.
    configurePreviewServer(server: any) {
      server.middlewares.use(rewrite);
    },
  };
}

function relayHeadersPlugin(relayUrl?: string) {
  return {
    name: "relay-headers-csp",
    closeBundle() {
      if (!relayUrl) return;
      let origin: string;
      try {
        const parsed = new URL(relayUrl);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return;
        origin = parsed.origin;
      } catch {
        return;
      }

      const headersPath = path.join(import.meta.dirname, "dist", "public", "_headers");
      if (!fs.existsSync(headersPath)) return;

      const current = fs.readFileSync(headersPath, "utf8");
      const updated = current.replace(/(connect-src\s+[^;\r\n]*)/, (directive) => {
        if (directive.includes(origin)) return directive;
        return `${directive} ${origin}`;
      });
      if (updated !== current) {
        fs.writeFileSync(headersPath, updated, "utf8");
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(import.meta.dirname), "");
  const relayUrl = process.env.VITE_RELAY_URL ?? env.VITE_RELAY_URL;
  const wasmPath = resolveSqljsWasmPath();
  const sqljsWasmVersion = computeSqljsWasmVersion(wasmPath);
  return {
    base: basePath,
    define: {
      __APP_VERSION__: JSON.stringify(`v${pkg.version}`),
      __SQLJS_WASM_VERSION__: JSON.stringify(sqljsWasmVersion),
    },
    plugins: [
      react(),
      tailwindcss(),
      visualizer({
        filename: "dist/stats.html",
        open: false,
        gzipSize: true,
      }),
      sqljsWasmPlugin(wasmPath),
      spaFallbackPlugin(),
      relayHeadersPlugin(relayUrl),
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "src"),
        "@workspace/crypto": path.resolve(import.meta.dirname, "..", "..", "lib", "crypto", "src", "index.ts"),
        "@workspace/browser-backend": path.resolve(
          import.meta.dirname,
          "..",
          "..",
          "lib",
          "browser-backend",
          "src",
          "index.ts",
        ),
      },
      dedupe: ["react", "react-dom"],
    },
    root: path.resolve(import.meta.dirname),
    build: {
      outDir: path.resolve(import.meta.dirname, "dist/public"),
      emptyOutDir: true,
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            "vendor-react": ["react", "react-dom"],
            "vendor-query": ["@tanstack/react-query"],
            "vendor-radix": [
              "@radix-ui/react-dialog",
              "@radix-ui/react-label",
              "@radix-ui/react-select",
              "@radix-ui/react-separator",
              "@radix-ui/react-slot",
              "@radix-ui/react-toast",
              "@radix-ui/react-tooltip",
            ],
            "vendor-ui": ["lucide-react", "class-variance-authority", "clsx", "tailwind-merge"],
            "vendor-form": ["react-hook-form", "@hookform/resolvers", "zod"],
            "vendor-api": ["@workspace/api-client-react", "@workspace/crypto"],
          },
        },
      },
    },
    server: {
      port,
      strictPort: true,
      host: "127.0.0.1",
      fs: {
        strict: true,
        allow: [searchForWorkspaceRoot(import.meta.dirname)],
      },
    },
    preview: {
      port,
      host: "127.0.0.1",
    },
  };
});
