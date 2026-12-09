import { describe, expect, it } from "vitest";
import { describeOfflineShare, describeShareError } from "@/lib/share-error-message";

describe("describeOfflineShare", () => {
  it("gives the reason the relay was not used and says the link carries the pedigree", () => {
    const notice = describeOfflineShare("Failed to fetch");

    expect(notice.reason).toBe("Could not reach the sharing relay.");
    expect(notice.advice).toMatch(/inside this link/);
    expect(notice.advice).toMatch(/channel you trust/);
  });

  it("reads the desktop relay's own wording as the same reasons", () => {
    expect(describeOfflineShare("Unable to connect to sharing relay service. Please check your network connection.").reason)
      .toBe("Could not reach the sharing relay.");
    expect(describeOfflineShare("Relay service error: Server error").reason)
      .toBe("The sharing relay returned an error.");
  });

  it("says the reason is unknown when the relay error was not kept", () => {
    expect(describeOfflineShare(undefined).reason).toMatch(/reason was not saved/i);
  });
});

// These messages are the ones lib/browser-backend/src/commands/sharing/ throws.
describe("describeShareError", () => {
  it("says the relay could not be reached on timeouts and connection failures", () => {
    const timeout = describeShareError(
      new Error("Relay request timed out — please check your connection and try again"),
      false,
    );
    expect(timeout.reason).toMatch(/could not reach the sharing relay/i);

    const offline = describeShareError(
      new Error("Unable to connect to the sharing relay service. Please check your network connection."),
      false,
    );
    expect(offline.reason).toMatch(/could not reach the sharing relay/i);
  });

  it("says the relay returned an error for relay error responses", () => {
    const result = describeShareError(new Error("Relay error: Server error"), false);
    expect(result.reason).toMatch(/relay returned an error/i);
    expect(result.hint).not.toMatch(/key/i);
  });

  it("says the share link has expired or was not found, and asks for a new link", () => {
    const result = describeShareError(new Error("Share token expired or not found"), false);
    expect(result.reason).toBe("This share link has expired or was not found.");
    expect(result.hint).toBe("Ask the sender for a new link.");
  });

  it("says the link was already opened and cannot be used again", () => {
    const result = describeShareError(new Error("Share token already consumed"), false);
    expect(result.reason).toBe("This share link has already been opened and can't be used again.");
    expect(result.hint).toBe("Ask the sender for a new link.");
  });

  it("says the link is damaged or incomplete, and asks for a new link", () => {
    const result = describeShareError(
      new Error("This share link is damaged or incomplete. Ask the sender for a new link."),
      false,
    );
    expect(result.reason).toBe("This share link is damaged or incomplete.");
    expect(result.hint).toBe("Ask the sender for a new link.");
  });

  it("says the link is invalid or already used for unknown short codes", () => {
    expect(describeShareError(new Error("Invalid share link: short code not found"), false).reason)
      .toMatch(/invalid, expired, or already used/i);
  });

  it("names a wrong or missing key only with the backend's key message", () => {
    const result = describeShareError(
      new Error("Could not decrypt this share: the key is wrong or missing."),
      true,
    );
    expect(result.reason).toMatch(/key is wrong or missing/i);
  });

  it("blames the recipient key for an unknown failure only when a key was entered", () => {
    const withKey = describeShareError(new Error("Invalid public key length"), true);
    expect(withKey.reason).toContain("Invalid public key length");
    expect(withKey.hint).toMatch(/recipient public key/i);

    const withoutKey = describeShareError(new Error("Database is full"), false);
    expect(withoutKey.reason).toContain("Database is full");
    expect(withoutKey.hint).not.toMatch(/key/i);
  });

  it("handles values that are not Error objects", () => {
    expect(describeShareError("disk unavailable", false).reason).toContain("disk unavailable");
  });
});
