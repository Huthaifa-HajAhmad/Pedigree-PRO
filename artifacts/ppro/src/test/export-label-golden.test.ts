import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { exportPED, exportHaploPainterCSV } from "@/lib/export-formats";
import { computeAutoLabels, romanToInt, toRoman } from "@/lib/pedigree-labels";
import { generateThumbnail } from "@/lib/generate-thumbnail";
import type { ExportCanvas, ExportInfo } from "@/lib/export-pedigree";

const node = (id: string, type: ExportCanvas["nodes"][number]["type"], over: Partial<ExportCanvas["nodes"][number]> = {}) => ({
  id, type, affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", x: 0, y: 0, ...over,
});
const link = (id: string, type: ExportCanvas["edges"][number]["type"], sourceId: string, targetId: string) => ({ id, type, sourceId, targetId });

const info: ExportInfo = { title: "Family 1/A" };

// A family with a couple, two children, a twin pair, a consanguineous union, and awkward labels.
const family: ExportCanvas = {
  nodes: [
    node("g1", "male", { label: "Pat. GF", x: 0, y: 0, affected: true }),
    node("g2", "female", { label: "Mary", x: 200, y: 0 }),
    node("c1", "male", { label: "", x: 100, y: 120, proband: true, age: "34", condition: "asthma" }),
    node("c2", "female", { label: "Mary", x: 240, y: 120, deceased: true, affectedLevel: 3, affected: true }),
    node("c3", "female", { label: "Tw", x: 280, y: 120, adopted: true, stillbirth: true }),
    node("u1", "unknown", { label: "U 1", x: 400, y: 0 }),
    node("u2", "unknown", { label: "U 2", x: 500, y: 0 }),
    node("k1", "sab", { label: "", x: 600, y: 120 }),
  ],
  edges: [
    link("e1", "couple", "g1", "g2"),
    link("e2", "parent-child", "g1", "c1"),
    link("e3", "parent-child", "g2", "c1"),
    link("e4", "parent-child", "g2", "c2"),
    link("e5", "parent-child", "g1", "c2"),
    link("e6", "parent-child", "g1", "c3"),
    link("e7", "parent-child", "g2", "c3"),
    link("e8", "consanguinity", "u1", "u2"),
    link("e9", "parent-child", "u2", "k1"),
    link("e10", "parent-child", "u1", "k1"),
  ],
};
// Add the twin and consanguinity metadata the CSV reads from edges.
Object.assign(family.edges[6]!, { twinGroup: "T1", twinType: "m" });

describe("exportPED golden output", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-02T03:04:05.000Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("writes one tab-separated row per person with unique, whitespace-free ids", () => {
    expect(exportPED(info, family)).toMatchSnapshot();
  });

  it("uses FAM001 only for an empty title; punctuation becomes underscores", () => {
    const blank = exportPED({ title: "" }, { nodes: [node("a", "male")], edges: [] });
    expect(blank.split("\n")[2]!.split("\t")[0]).toBe("FAM001");
    const symbols = exportPED({ title: "!!!" }, { nodes: [node("a", "male")], edges: [] });
    expect(symbols.split("\n")[2]!.split("\t")[0]).toBe("___");
  });

  it("fills father then mother from unsexed parents, in the order their edges are listed", () => {
    const row = exportPED(info, family).split("\n").find((l) => l.split("\t")[1] === "IND8");
    expect(row).toBe(["Family_1_A", "IND8", "U_2", "U_1", "0", "1"].join("\t"));
  });
});

describe("exportHaploPainterCSV golden output", () => {
  it("writes the header and one row per person, with twins, consanguinity and text columns", () => {
    expect(exportHaploPainterCSV(info, family)).toMatchSnapshot();
  });

  it("uses FAM001 and the IND label when the title and label are empty", () => {
    const csv = exportHaploPainterCSV({ title: "" }, { nodes: [node("a", "female")], edges: [] });
    const row = csv.split("\n")[1]!.split("\t");
    expect(row[0]).toBe("FAM001");
    expect(row[1]).toBe("IND1");
    expect(row[4]).toBe("2");
  });
});

describe("toRoman and romanToInt", () => {
  it.each([
    [1, "I"], [2, "II"], [4, "IV"], [9, "IX"], [14, "XIV"], [40, "XL"], [90, "XC"], [400, "CD"], [1994, "MCMXCIV"],
  ])("converts %i to %s", (n, roman) => {
    expect(toRoman(n)).toBe(roman);
    expect(romanToInt(roman)).toBe(n);
  });

  it.each([[0, "0"], [-3, "-3"], [Number.NaN, "NaN"], [Number.POSITIVE_INFINITY, "Infinity"]])(
    "returns %s as text for %s",
    (n, text) => {
      expect(toRoman(n)).toBe(text);
    },
  );

  it("reads a non-canonical sequence by the subtraction rule", () => {
    expect(romanToInt("IIII")).toBe(4);
    expect(romanToInt("")).toBe(0);
  });
});

describe("computeAutoLabels", () => {
  it("returns an empty map for no people", () => {
    expect(computeAutoLabels([], []).size).toBe(0);
  });

  it("labels generations by Roman numeral and people left to right within a generation", () => {
    const nodes = [
      { id: "gf", x: 0, y: 0 }, { id: "gm", x: 200, y: 4 },
      { id: "b", x: 300, y: 120 }, { id: "a", x: 100, y: 118 },
      { id: "z", x: 100, y: 260 },
    ];
    const edges = [
      { type: "couple", sourceId: "gf", targetId: "gm" },
      { type: "parent-child", sourceId: "gf", targetId: "a" },
      { type: "parent-child", sourceId: "gm", targetId: "b" },
      { type: "parent-child", sourceId: "a", targetId: "z" },
    ];
    const labels = computeAutoLabels(nodes, edges);
    expect(labels.get("gf")).toBe("I:1");
    expect(labels.get("gm")).toBe("I:2");
    expect(labels.get("a")).toBe("II:1");
    expect(labels.get("b")).toBe("II:2");
    expect(labels.get("z")).toBe("III:1");
  });

  it("orders disconnected families by their leftmost person", () => {
    const nodes = [{ id: "right", x: 500, y: 0 }, { id: "left", x: 10, y: 0 }];
    const labels = computeAutoLabels(nodes, []);
    expect(labels.get("left")).toBe("I:1");
    expect(labels.get("right")).toBe("I:1");
  });

  it("ignores edges that point at people who are not on the canvas", () => {
    const labels = computeAutoLabels([{ id: "solo", x: 0, y: 0 }], [{ type: "couple", sourceId: "solo", targetId: "ghost" }]);
    expect(labels.get("solo")).toBe("I:1");
    expect(labels.has("ghost")).toBe(false);
  });
});

describe("generateThumbnail", () => {
  const decode = (url: string) => decodeURIComponent(url.slice(url.indexOf(",") + 1));

  it("draws a placeholder for an empty pedigree", () => {
    const url = generateThumbnail({ nodes: [], edges: [] });
    expect(url.startsWith("data:image/svg+xml;base64,")).toBe(true);
    expect(atob(url.split(",")[1]!)).toContain(">empty<");
  });

  it("draws every symbol, edge and mark style", () => {
    const canvas = {
      nodes: [
        ...family.nodes.map((n) => ({ ...n, carrier: n.id === "g2", stillbirth: n.id === "c3" || n.stillbirth })),
        node("p1", "pregnancy", { x: 40, y: 240, deceased: true }),
      ],
      edges: [...family.edges, link("d1", "divorced", "g1", "g2"), link("s1", "separated", "u1", "u2")],
    };
    expect(decode(generateThumbnail(canvas))).toMatchSnapshot();
  });

  it("draws a single person at the centre of the placeholder frame", () => {
    expect(decode(generateThumbnail({ nodes: [node("x", "male", { x: 7, y: 7, proband: true })], edges: [] }))).toMatchSnapshot();
  });
});
