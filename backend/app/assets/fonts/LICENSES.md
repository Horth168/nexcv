# Font licences

All fonts in this folder are distributed under the **SIL Open Font License 1.1** (https://openfontlicense.org),
which allows bundling them and embedding them in PDFs, including for commercial use. They were copied from the
official Fontsource packages by `web/scripts/copy-fonts.mjs`.

| Font | Used for | Copyright |
|---|---|---|
| Inter | English / Latin UI and PDFs | © The Inter Project Authors |
| Noto Sans Khmer | Khmer UI and PDFs | © Google LLC (Noto project) |
| Noto Sans SC | Simplified Chinese UI and PDFs | © Adobe / Google LLC (Noto CJK project) |
| Noto Serif | Serif templates (Latin text) | © Google LLC (Noto project) |

Khmer OS Siemreap was not used. Noto Sans Khmer is OFL-licensed, actively maintained, and shapes correctly in
Chromium (HarfBuzz), which the automated PDF tests in `backend/tests/test_pdf.py` check.
