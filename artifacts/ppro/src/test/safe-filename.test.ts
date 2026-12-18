import { describe, expect, it } from "vitest";
import { safeFilename } from "@/lib/exporters/utils";

describe("Export file names", () => {
  it("keeps letters and digits of any language", () => {
    expect(safeFilename("عائلة الحاج 2")).toBe("عائلة_الحاج_2");
    expect(safeFilename("Famille Lévêque")).toBe("Famille_Lévêque");
    // Vowel marks are part of the word.
    expect(safeFilename("دالّة")).toBe("دالّة");
  });

  it("still replaces characters that are not safe in a file name", () => {
    expect(safeFilename('a/b\\c:d*e?f"g<h>i|j')).toBe("a_b_c_d_e_f_g_h_i_j");
  });
});
