import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COLOR_PALETTES } from "@/lib/theme";

const css = (name: string) => readFileSync(resolve(__dirname, `../themes/${name}.css`), "utf8");
const base = css("base");
const colors = css("colors");

type Rgb = [number, number, number];

/** Reads a colour such as "221 83% 49%" from the first rule that starts with `selector`. */
function token(source: string, selector: string, name: string): Rgb {
  const rule = source.slice(source.indexOf(`\n${selector} {`)).split("}")[0]!;
  const match = new RegExp(`--${name}: ([\\d.]+) ([\\d.]+)% ([\\d.]+)%`).exec(rule);
  if (!match) throw new Error(`--${name} is missing from ${selector}`);
  const [h, s, l] = [Number(match[1]), Number(match[2]) / 100, Number(match[3]) / 100];
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [channel(0), channel(8), channel(4)];
}

const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (light + 0.05) / (dark + 0.05);
};
/** The colour at 10% strength on top of another, as used behind small labels. */
const tint = (over: Rgb, under: Rgb) => over.map((c, i) => c * 0.1 + under[i]! * 0.9) as Rgb;

const modes = [
  { mode: "light", root: ":root", accent: (id: string) => `[data-color="${id}"]` },
  { mode: "dark", root: ".dark", accent: (id: string) => `.dark[data-color="${id}"]` },
];

/** 4.5:1 is the WCAG AA minimum for small text. */
describe.each(modes)("text contrast in $mode mode", ({ root, accent }) => {
  const card = token(`\n${base}`, root, "card");
  const expectReadable = (colour: Rgb, textOnTop: Rgb) => {
    expect(contrast(colour, card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colour, tint(colour, card))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(textOnTop, colour)).toBeGreaterThanOrEqual(4.5);
  };

  it.each(COLOR_PALETTES.map((p) => p.id))("%s accent", (id) => {
    expectReadable(token(colors, accent(id), "primary"), token(base, root, "primary-foreground"));
  });

  it("delete and error red", () => {
    expectReadable(token(base, root, "destructive"), token(base, root, "destructive-foreground"));
  });
});
