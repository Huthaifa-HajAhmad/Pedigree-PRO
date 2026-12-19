import { getShareFragment, parseShareLink, rememberShareFragment } from "@workspace/api-client-react";
import { afterEach, describe, expect, it } from "vitest";

const TOKEN = "AbCdEfGhIjKlMnOpQrStUv";
const KEY = "k".repeat(43);

describe("reading a pasted share link", () => {
  it("accepts an open link and a link sealed for one person", () => {
    expect(parseShareLink(`  https://pedigree-pro.pages.dev/share/${TOKEN}#key=${KEY}\n`)).toEqual({
      token: TOKEN,
      fragment: `key=${KEY}`,
    });
    expect(parseShareLink(`https://clinic.example/app/share/${TOKEN}`)).toEqual({ token: TOKEN, fragment: undefined });
  });

  it("accepts both older links that carry the whole pedigree", () => {
    const whole = "H4sI" + "Ab-_".repeat(50);
    expect(parseShareLink(`https://pedigree-pro.pages.dev/share/Ab3dEf7h#token=${whole}&key=${KEY}`)).toEqual({
      token: "Ab3dEf7h",
      fragment: `token=${whole}&key=${KEY}`,
    });
    expect(parseShareLink(`https://pedigree-pro.pages.dev/share/${whole}#key=${KEY}`)?.token).toBe(whole);
  });

  it("accepts a link whose # part was escaped by a mail program", () => {
    expect(parseShareLink(`https://pedigree-pro.pages.dev/share/${TOKEN}#key%3D${KEY}`)?.fragment).toBe(`key=${KEY}`);
  });

  it.each([
    "",
    "hello",
    TOKEN,
    `javascript:alert(1)/share/${TOKEN}`,
    `file:///share/${TOKEN}`,
    "https://pedigree-pro.pages.dev/pedigrees/4",
    "https://pedigree-pro.pages.dev/share/../../settings",
    "https://pedigree-pro.pages.dev/share/a%2Fb%3Cscript%3E",
    `https://pedigree-pro.pages.dev/share/${TOKEN}#key=short`,
    `https://pedigree-pro.pages.dev/share/${TOKEN}/extra`,
  ])("refuses %s", (input) => {
    expect(parseShareLink(input)).toBeNull();
  });

  it("keeps only the parts it knows from the # part", () => {
    expect(parseShareLink(`https://pedigree-pro.pages.dev/share/${TOKEN}#key=${KEY}&next=//evil`)?.fragment).toBe(
      `key=${KEY}`,
    );
  });
});

describe("the in-memory key of each opened link", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("does not reuse the first link's key for a second link", () => {
    rememberShareFragment("first", "key=one");
    rememberShareFragment("second", "key=two");
    expect(getShareFragment("first")).toBe("key=one");
    expect(getShareFragment("second")).toBe("key=two");
    expect(getShareFragment("third")).toBeUndefined();
  });

  it("keeps the key after it is removed from the address bar", () => {
    window.history.replaceState(null, "", `/share/fromurl#key=${KEY}`);
    expect(getShareFragment("fromurl")).toBe(`key=${KEY}`);
    window.history.replaceState(null, "", "/share/fromurl");
    expect(getShareFragment("fromurl")).toBe(`key=${KEY}`);
  });

  it("does not take the key of a link that is no longer on screen", () => {
    window.history.replaceState(null, "", `/share/shown#key=${KEY}`);
    expect(getShareFragment("another")).toBeUndefined();
  });
});
