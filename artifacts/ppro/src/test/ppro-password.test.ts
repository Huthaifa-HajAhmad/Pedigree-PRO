import { describe, expect, it } from "vitest";
import { isProtectedPpro, protectPpro, unlockPpro } from "@/lib/ppro-password";

const content = JSON.stringify({ format: "ppro-v1", pedigree: { title: "Haddad family", notes: "سلمى" } });
const password = "four quiet green rivers";

const protect = async () => JSON.parse(await protectPpro(content, password));

describe("password-protected .ppro files", () => {
  it("opens with the password and returns the file byte for byte", async () => {
    const file = await protect();
    expect(isProtectedPpro(file)).toBe(true);
    expect(await unlockPpro(file, password)).toBe(content);
  });

  it("holds nothing readable, and never repeats the same encryption", async () => {
    const [first, second] = [await protect(), await protect()];
    expect(JSON.stringify(first)).not.toMatch(/Haddad|سلمى|title|rivers/);
    expect(first.salt).not.toBe(second.salt);
    expect(first.ciphertext).not.toBe(second.ciphertext);
  });

  it("refuses a wrong password and a changed file", async () => {
    const file = await protect();
    await expect(unlockPpro(file, "four quiet green river")).rejects.toThrow(/password does not open this file/);
    const changed = { ...file, ciphertext: (file.ciphertext[0] === "A" ? "B" : "A") + file.ciphertext.slice(1) };
    await expect(unlockPpro(changed, password)).rejects.toThrow(/password does not open this file/);
  });

  it("accepts the same password typed on another system, or pasted with a space at the end", async () => {
    // "é" can be stored as one character or as "e" plus an accent.
    const file = JSON.parse(await protectPpro(content, "caf\u00e9 au lait chaud"));
    expect(await unlockPpro(file, "cafe\u0301 au lait chaud ")).toBe(content);
  });

  it("does not treat other files as protected, and refuses settings it did not write", async () => {
    expect(isProtectedPpro(JSON.parse(content))).toBe(false);
    expect(isProtectedPpro(null)).toBe(false);
    // A huge count would freeze the app, and a small one would mean weak protection.
    await expect(unlockPpro({ ...(await protect()), iterations: 4_000_000_000 }, password)).rejects.toThrow(
      /newer version|damaged/,
    );
  });
});
