import { describe, it, expect } from "vitest";
import { buildErrorLog, shortenMessage, SHORT_MESSAGE_LENGTH } from "@/components/shared/error-dialog-log";

const STAMP = "2026-01-01T00:00:00.000Z";
const AGENT = "TestAgent";

describe("buildErrorLog", () => {
  it("lists title, unknown-error message, timestamp and user agent when nothing else is given", () => {
    expect(buildErrorLog({ title: "Oops" }, STAMP, AGENT)).toBe(
      `Title: Oops\n\nMessage: Unknown error\n\nTimestamp: ${STAMP}\n\nUser Agent: ${AGENT}`,
    );
  });

  it("adds the error message, stack and details when they are present", () => {
    const error = new Error("boom");
    error.stack = "Error: boom\n    at here";
    const log = buildErrorLog({ title: "Save failed", message: "Could not save", error, details: "row 4" }, STAMP, AGENT);
    expect(log).toContain("Message: Could not save");
    expect(log).toContain("Error: boom");
    expect(log).toContain("Stack:\nError: boom\n    at here");
    expect(log).toContain("Details:\nrow 4");
  });
});

describe("shortenMessage", () => {
  it("returns short text unchanged", () => {
    expect(shortenMessage("short")).toBe("short");
  });

  it("cuts text longer than the limit and adds an ellipsis", () => {
    const long = "x".repeat(SHORT_MESSAGE_LENGTH + 5);
    expect(shortenMessage(long)).toBe("x".repeat(SHORT_MESSAGE_LENGTH) + "…");
  });
});
