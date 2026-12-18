"""Make static Regular and Bold Cairo files that jsPDF can use.

jsPDF picks Arabic letter shapes by their legacy "presentation form" codes and
cannot read variable fonts. Cairo has every joined shape but no code for the
standalone ("isolated") ones, so those codes are pointed at the base letter.
"""
import sys, unicodedata
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

source, outdir = sys.argv[1], sys.argv[2]
for style, weight in (("Regular", 400), ("Bold", 700)):
    font = instantiateVariableFont(TTFont(source), {"wght": weight, "slnt": 0})
    added = set()
    for table in font["cmap"].tables:
        if not table.isUnicode():
            continue
        for code in range(0xFB50, 0xFF00):
            parts = unicodedata.decomposition(chr(code)).split()
            if code in table.cmap or len(parts) != 2 or parts[0] != "<isolated>":
                continue
            base = table.cmap.get(int(parts[1], 16))
            if base:
                table.cmap[code] = base
                added.add(code)
    font.save(f"{outdir}/Cairo-{style}.ttf")
    print(style, "added", len(added))
