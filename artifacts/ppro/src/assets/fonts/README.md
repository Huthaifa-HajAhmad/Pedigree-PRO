# Report fonts

`Cairo-Regular.ttf` and `Cairo-Bold.ttf` are used by the PDF exports. Licence: `Cairo-OFL.txt`.

They are built from the variable font `ofl/cairo/Cairo[slnt,wght].ttf` in
[google/fonts](https://github.com/google/fonts) with `scripts/build-report-fonts.py`
(needs `fonttools`):

    python scripts/build-report-fonts.py Cairo.ttf artifacts/ppro/src/assets/fonts

The script makes static weights (the PDF library can't read variable fonts) and
gives the standalone Arabic letter shapes the character codes the library asks for.
