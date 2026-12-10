import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import importPlugin from "eslint-plugin-import";
import jsxA11y from "eslint-plugin-jsx-a11y";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "**/src-tauri/**", "**/coverage/**"] },
  {
    files: ["**/*.{ts,tsx}"],
    plugins: {
      "@typescript-eslint": tseslint.plugin,
      "react-hooks": reactHooks,
      import: importPlugin,
      "jsx-a11y": jsxA11y,
    },
    languageOptions: {
      parser: tseslint.parser,
    },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "no-constant-binary-expression": "error",
      "no-self-compare": "error",
      eqeqeq: ["error", "smart"],
      "jsx-a11y/alt-text": "warn",
      "jsx-a11y/anchor-has-content": "warn",
      "jsx-a11y/aria-props": "warn",
      "jsx-a11y/aria-role": "warn",
      "jsx-a11y/aria-unsupported-elements": "warn",
      "jsx-a11y/heading-has-content": "warn",
      "jsx-a11y/html-has-lang": "warn",
      "jsx-a11y/iframe-has-title": "warn",
      "jsx-a11y/img-redundant-alt": "warn",
      "jsx-a11y/label-has-associated-control": "warn",
      "jsx-a11y/media-has-caption": "warn",
      "jsx-a11y/mouse-events-have-key-events": "warn",
      "jsx-a11y/no-access-key": "warn",
      "jsx-a11y/no-autofocus": "warn",
      "jsx-a11y/no-distracting-elements": "warn",
      "jsx-a11y/no-redundant-roles": "warn",
      "jsx-a11y/role-has-required-aria-props": "warn",
      "jsx-a11y/role-supports-aria-props": "warn",
      "jsx-a11y/scope": "warn",
      "jsx-a11y/tabindex-no-positive": "warn",
      "import/order": [
        "warn",
        {
          groups: ["builtin", "external", "internal", "parent", "sibling", "index"],
          "newlines-between": "never",
          alphabetize: { order: "asc" },
        },
      ],
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    files: [
      "artifacts/ppro/src/**/*.{ts,tsx}",
      "artifacts/ppro/test/**/*.ts",
      "lib/*/src/**/*.{ts,tsx}",
      "services/relay/src/**/*.ts",
    ],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: [
          "./artifacts/ppro/tsconfig.json",
          "./artifacts/ppro/tsconfig.test.json",
          "./lib/crypto/tsconfig.json",
          "./lib/browser-backend/tsconfig.json",
          "./lib/api-client-react/tsconfig.json",
          "./services/relay/tsconfig.json",
        ],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/no-floating-promises": "warn",
    },
  },
  {
    files: ["artifacts/ppro/src/**/*.{ts,tsx}"],
    ignores: ["artifacts/ppro/src/test/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@tauri-apps/api/core",
              message: "Route IPC calls through @workspace/api-client-react (IpcContract).",
            },
            {
              name: "@workspace/browser-backend",
              message: "Route backend calls through @workspace/api-client-react.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["artifacts/ppro/src/**/*.{ts,tsx}"],
    ignores: ["artifacts/ppro/src/test/**", "artifacts/ppro/src/lib/safe-local-storage.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        {
          name: "localStorage",
          message: "Use helpers from @/lib/safe-local-storage instead of raw localStorage.",
        },
      ],
    },
  },
);
