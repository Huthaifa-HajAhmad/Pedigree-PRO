#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const WORKSPACE_ALIASES = new Map([
  ["@workspace/crypto", path.join(repoRoot, "lib/crypto/src/index.ts")],
  ["@workspace/browser-backend", path.join(repoRoot, "lib/browser-backend/src/index.ts")],
  ["@workspace/api-client-react", path.join(repoRoot, "lib/api-client-react/src/index.ts")],
]);

const SRC_AT_ROOT = path.join(repoRoot, "artifacts/ppro/src");

function walkTsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "dist" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(path.normalize(full));
    }
  }
  return results;
}

function resolveCandidateFile(basePath) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    path.join(basePath, "index.ts"),
    path.join(basePath, "index.tsx"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) {
      return path.normalize(c);
    }
  }
  return null;
}

function resolveImport(fromFile, specifier) {
  if (WORKSPACE_ALIASES.has(specifier)) {
    return path.normalize(WORKSPACE_ALIASES.get(specifier));
  }
  if (specifier.startsWith("@/")) {
    return resolveCandidateFile(path.join(SRC_AT_ROOT, specifier.slice(2)));
  }
  if (specifier.startsWith("./") || specifier.startsWith("../")) {
    return resolveCandidateFile(path.resolve(path.dirname(fromFile), specifier));
  }
  return null;
}

function extractSpecifiers(filePath) {
  const sourceText = fs.readFileSync(filePath, "utf8");
  const scriptKind = filePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, true, scriptKind);
  const specifiers = [];

  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      specifiers.push(node.moduleSpecifier.text);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length >= 1 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      specifiers.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
  return specifiers;
}

const sourceDirs = [
  path.join(repoRoot, "artifacts/ppro/src"),
  path.join(repoRoot, "lib/api-client-react/src"),
  path.join(repoRoot, "lib/browser-backend/src"),
  path.join(repoRoot, "lib/crypto/src"),
  path.join(repoRoot, "services/relay/src"),
];

const allFiles = sourceDirs.flatMap(walkTsFiles);
const uiPrimitivesDir = path.normalize(path.join(repoRoot, "artifacts/ppro/src/components/ui")) + path.sep;
const entrypoints = new Set([
  path.normalize(path.join(repoRoot, "artifacts/ppro/src/main.tsx")),
  path.normalize(path.join(repoRoot, "lib/api-client-react/src/index.ts")),
  path.normalize(path.join(repoRoot, "lib/browser-backend/src/index.ts")),
  path.normalize(path.join(repoRoot, "lib/crypto/src/index.ts")),
  path.normalize(path.join(repoRoot, "services/relay/src/index.ts")),
  ...walkTsFiles(path.join(repoRoot, "artifacts/ppro/src/test")),
  ...walkTsFiles(path.join(repoRoot, "artifacts/ppro/test")),
  ...allFiles.filter((f) => f.endsWith(".d.ts")),
  ...allFiles.filter((f) => f.startsWith(uiPrimitivesDir) && !f.endsWith("dynamic-import-spinner.tsx")),
]);

const reachable = new Set();
const queue = [...entrypoints].filter((f) => fs.existsSync(f));

for (let i = 0; i < queue.length; i++) {
  const file = queue[i];
  if (reachable.has(file)) continue;
  reachable.add(file);

  for (const spec of extractSpecifiers(file)) {
    const resolved = resolveImport(file, spec);
    if (resolved && !reachable.has(resolved)) {
      queue.push(resolved);
    }
  }
}

const orphans = allFiles.filter((f) => !reachable.has(f)).sort();

if (orphans.length > 0) {
  console.error(`Found ${orphans.length} unreferenced source module(s):`);
  for (const orphan of orphans) {
    console.error(`  - ${path.relative(repoRoot, orphan)}`);
  }
  process.exit(1);
}

console.log(`Dead-code check passed: all ${allFiles.length} TypeScript modules are reachable.`);
