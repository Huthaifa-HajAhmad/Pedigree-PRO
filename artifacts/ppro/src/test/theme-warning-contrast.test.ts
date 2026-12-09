import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const baseCss = readFileSync(resolve(__dirname, "../themes/base.css"), "utf8");
const indexCss = readFileSync(resolve(__dirname, "../index.css"), "utf8");

/** The body text of one CSS rule, e.g. the `.dark { ... }` block. */
function ruleBody(selector: string): string {
  const start = baseCss.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`rule ${selector} not found`);
  return baseCss.slice(start, baseCss.indexOf("}", start));
}

/** Reads a token such as `--warning` from a rule. Accepts `hsl(...)` or a bare "H S% L%" triple. */
function token(body: string, name: string): string {
  const match = body.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`--${name} is not defined`);
  return match[1]!.trim();
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (h % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
}

/** Parses "H S% L%" (or hsl(H S% L%)) into an sRGB triple with channels from 0 to 1. */
function parseColor(value: string): [number, number, number] {
  const numbers = value.replace(/hsl\(|\)/g, "").trim().split(/\s+/).map((part) => parseFloat(part));
  const [h, s, l] = numbers as [number, number, number];
  return hslToRgb(h, s / 100, l / 100);
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4),
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(parseColor(a));
  const lb = relativeLuminance(parseColor(b));
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// Each theme block is one place where the app sets its colours.
const THEMES = {
  light: ":root",
  dark: ".dark",
  "light canvas": ".theme-light-canvas",
} as const;

describe("warning colour token", () => {
  it("is mapped to Tailwind colour utilities", () => {
    expect(indexCss).toMatch(/--color-warning:\s*hsl\(var\(--warning\)\);/);
    expect(indexCss).toMatch(/--color-warning-foreground:\s*hsl\(var\(--warning-foreground\)\);/);
  });

  for (const [name, selector] of Object.entries(THEMES)) {
    describe(`${name} theme`, () => {
      const body = ruleBody(selector);
      const warning = token(body, "warning");
      const warningForeground = token(body, "warning-foreground");

      it("keeps warning text readable (WCAG AA, 4.5:1) on every surface it appears on", () => {
        for (const surface of ["background", "card", "muted"]) {
          expect(contrastRatio(warning, token(body, surface)), `warning on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      });

      it("keeps text readable on a solid warning fill (WCAG AA, 4.5:1)", () => {
        expect(contrastRatio(warningForeground, warning)).toBeGreaterThanOrEqual(4.5);
      });
    });
  }
});

/** The source files at `path`: the file itself, or every .ts/.tsx file inside a folder. */
function sourceFiles(path: string): string[] {
  const full = resolve(__dirname, "..", path);
  if (!statSync(full).isDirectory()) return [full];
  return readdirSync(full, { recursive: true, encoding: "utf8" })
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => join(full, name));
}

// Warning notices that used to hard-code amber. Each place now uses the warning token only,
// so the text stays readable on light themes. A folder entry covers every file inside it.
describe("warning notices use the warning token instead of raw amber", () => {
  const NOTICE_FILES = [
    "pages/settings.tsx",
    "pages/settings",
    "components/Layout.tsx",
    "components/ShareModal.tsx",
    "components/share",
    "components/steps/PreviewStep.tsx",
    "components/steps/SummaryStep.tsx",
    "features/pedigree-editor/overlay/DraftBanner.tsx",
    "features/pedigree-editor/toolbar/groups/ClinicalGroup.tsx",
    "features/pedigree-editor/toolbar/groups/clinical",
    "features/pedigree-editor/toolbar/groups/wizard/WizardPlacementConfirm.tsx",
    "features/pedigree-editor/toolbar/groups/wizard/steps",
    "features/pedigree-editor/toolbar/groups/wizard/WizardBody.tsx",
    "features/pedigree-editor/toolbar/groups/wizard/WizardDialogHeader.tsx",
    "features/pedigree-editor/toolbar/groups/wizard/WizardFooter.tsx",
    "features/pedigree-editor/toolbar/groups/wizard/WizardPreviewPane.tsx",
    "features/pedigree-editor/toolbar/groups/wizard/WizardProgress.tsx",
    "features/pedigree-editor/toolbar/groups/wizard/generate-into-canvas.ts",
    "features/pedigree-editor/toolbar/groups/wizard/use-wizard-fields.ts",
    "features/pedigree-editor/toolbar/groups/wizard/use-wizard-form.ts",
    "features/pedigree-editor/panels/RiskCalculatorPanel.tsx",
    "features/pedigree-editor/panels/RiskResultSections.tsx",
    "features/pedigree-editor/panels/RiskPanelIndividual.tsx",
    "features/pedigree-editor/panels/RiskPanelSections.tsx",
    "features/pedigree-editor/panels/RiskPanelInbreeding.tsx",
  ];

  for (const file of NOTICE_FILES) {
    it(`${file} has no amber colour classes`, () => {
      const files = sourceFiles(file);
      expect(files.length).toBeGreaterThan(0);
      for (const source of files) {
        expect(readFileSync(source, "utf8"), source).not.toMatch(/\bamber-\d/);
      }
    });
  }
});
