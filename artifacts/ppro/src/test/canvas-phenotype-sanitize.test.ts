import { describe, expect, it } from "vitest";
import { sanitizeCanvasData } from "../../../../lib/browser-backend/src/commands/canvas-sanitize";

// Imported canvases are cleaned field by field. The recorded phenotype must survive, and only the three real values are kept.
describe("sanitizeCanvasData keeps the recorded phenotype status", () => {
  const sanitized = sanitizeCanvasData({
    nodes: [
      { id: "a", type: "male", affected: false, phenotypeStatus: "unknown" },
      { id: "b", type: "female", affected: true, phenotypeStatus: "affected" },
      { id: "c", type: "male", affected: false, phenotypeStatus: "maybe" },
      { id: "d", type: "male", affected: false },
    ],
    edges: [],
  });
  const byId = (id: string) => sanitized.nodes.find((n: { id: string }) => n.id === id);

  it("keeps unknown and affected", () => {
    expect(byId("a")?.phenotypeStatus).toBe("unknown");
    expect(byId("b")?.phenotypeStatus).toBe("affected");
  });

  it("drops a value that is not one of the three statuses", () => {
    expect(byId("c")).toBeDefined();
    expect("phenotypeStatus" in (byId("c") ?? {})).toBe(false);
  });

  it("leaves the field out when the node never had one, so older canvases are unchanged", () => {
    expect("phenotypeStatus" in (byId("d") ?? {})).toBe(false);
  });
});
