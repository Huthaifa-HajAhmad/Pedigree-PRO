// Typing for the Cloudflare KV binding that services/relay/src/index.ts uses.
// Only the three methods the relay calls are declared. The full type lives in
// @cloudflare/workers-types, which is not installed in this pnpm workspace.
// This file is included only by tsconfig.test.json, so the app never sees it.
interface KVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}
