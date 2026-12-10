# Draft question banks

Practice questions for the two Part-66 powerplant modules that were missing from the
**EASA Question Banks** workbook. They sit outside `public/`, so they are **not deployed** and never
shown to students until you import them into the published Google Sheet.

| File                    | Module                     | Questions | Syllabus coverage                                                        |
| ----------------------- | -------------------------- | --------- | ------------------------------------------------------------------------ |
| `Mod14_Practice.csv`    | 14 Propulsion (B2)         | 53        | 14.1 Turbine engines · 14.2 Engine indicating · 14.3 Starting & ignition |
| `Mod16_Practice.csv`    | 16 Piston Engine           | 120       | 16.1 – 16.13 (fundamentals through storage and preservation)             |
| `_config_rows.csv`      | `_config` tab rows          | 2 rows    | Preview text shown on the two set cards                                  |

## ⚠️ Review before students use them

These were **drafted from the general Part-66 syllabus (Appendix I), not from your course notes or a
licensed question bank**. Treat them as a starting point:

- Check every answer and explanation against your approved course material.
- They deliberately avoid engine-type-specific figures (limits, pressures, clearances) — add those from your
  manuals if you want type-specific questions.
- They are practice questions, not real EASA exam questions.

## Import into the Google Sheet

1. Open the **EASA Question Banks** workbook.
2. **File → Import → Upload**, choose `Mod14_Practice.csv`, then **Import location → Insert new sheet(s)**
   and **Separator type → Comma**. Repeat for `Mod16_Practice.csv`.
3. Make sure each new tab is named exactly `Mod14_Practice` / `Mod16_Practice` (the module number in the
   name decides where the set appears in the Quick start list).
4. Open the `_config` tab and append the two rows from `_config_rows.csv` (columns `SheetName`, `Module`,
   `SetSummary`).
5. The workbook is already published to the web, so the new tabs show up automatically. If you republish,
   keep **Entire document** selected.
6. Redeploy the site (`npm run deploy`) only if you also want the new **Practice** chip label — the tabs
   themselves work without a redeploy, they just show no chip.

Column layout matches the existing tabs: `module, submodule, section, question, option_a … option_d,
correct, explanation, difficulty, tags`. `correct` is a lowercase letter; answer positions are balanced
across a/b/c/d (the app also shuffles options each time a quiz starts).
