# AME Mentor — EASA B1/B2 Quiz Builder

Interactive quiz workbench that ingests your EASA B1/B2 question bank from a published Google Sheets CSV (or any CSV endpoint) and serves two study modes:

- **Learning mode** – one question at a time with instant feedback, explanations, and lightweight spaced review vibes.
- **Timed mode** – full‑set exam simulation against a countdown clock with answer reveal + analysis at the end.

At the end of every run you get a module‑level breakdown that highlights strengths and where to focus next.

## Quick start

```bash
npm install
npm run dev
```

You can test the experience immediately with the bundled sample data (`Use bundled sample` in the UI or `public/sample-question-bank.csv`).

Prefer a preview first? The latest build lives on GitHub Pages: https://gideonamani.github.io/EASA-B1B2-Quizzes/ — open it in any modern browser to try the configurator, learning mode, timed mode, and summaries without installing anything.

## CSV contract

The loader expects the following header names:

| Column       | Purpose                                               |
| ------------ | ----------------------------------------------------- |
| `module`     | High-level ATA area (e.g., Airframe)                  |
| `submodule`  | Sub-topic (Hydraulics, Lightning, etc.)               |
| `section`    | Specific section (optional, e.g., 29.1)               |
| `question`   | Prompt text                                           |
| `option_a`–`option_d` | Answer choices (leave blank if unused)      |
| `correct`    | Letter (`a`–`d`) of the correct option                |
| `explanation`| Optional rationale shown during review               |
| `difficulty` | Any label (`easy`, `B2`, etc.)                        |
| `tags`       | Comma/semicolon list used for analytics (`hydraulics`)|

Any blank rows are ignored. You can include more than four options by duplicating columns (`e`, `f`, …) once you add them both in the CSV and in `OPTION_KEYS` inside `src/utils/csv.ts`.

### Publishing from Google Sheets

1. `File → Share → Publish to web`
2. Choose the sheet that contains the bank, format **CSV**.
3. Hit **Publish** and copy the link – it will look like `https://docs.google.com/spreadsheets/d/{spreadsheetId}/pub?...`.
4. Paste that URL in the app. The loader automatically converts it to the CSV export endpoint.

### Review vs. Highlight sheets

- Each worksheet inside the published workbook is treated as a standalone question set. Use clear names such as `M06_Review` or `M06_Highlights`.
- If you publish a single sheet (the URL contains `gid=`), AME Mentor loads it immediately.
- If you publish the entire spreadsheet, the app inspects the workbook, lists every sheet it finds, and lets the user pull *all*, *Review only*, *Highlights only*, or any custom combination—no extra configuration required.
- This makes it easy to keep Review traps and Book Highlight callouts in the same Google Sheet while still giving students a focused experience.

### How tabs are grouped (Quick start)

The Quick start list groups sets by Part-66 module family. The module number is read from the tab name
(`Mod15_Highlights`, `Module08_Review`, …) and falls back to the `module` column (`15 Turbine Engine`, `11`).

| Group                                | Modules        |
| ------------------------------------ | -------------- |
| Science & electrical fundamentals    | 1–5            |
| Practices, human factors & law       | 6, 7, 9, 10    |
| Aerodynamics, structures & systems   | 8, 11, 12, 13  |
| Propulsion & powerplant              | 14, 15, 16, 17 |
| Other question sets                  | anything else  |

To add a new module, add a tab such as `Mod14_Practice` (Propulsion) or `Mod16_Review` (Piston Engine) to the
published workbook and a matching row in `_config` — it appears in the right group automatically. A tab name ending in
`Highlights`, `Review` or `Practice` gets the matching label chip on its card. The module titles and groups live in
`src/utils/modules.ts`.

Draft Module 14 (Propulsion) and Module 16 (Piston Engine) question banks are in [`question-banks/`](question-banks/) —
ready-to-import CSVs plus import steps. They are AI-drafted and need review against your course material before use.

### Optional `_config` metadata sheet

Want richer previews for every set? Add a worksheet literally named `_config` alongside your question sheets. Publish it with the rest of the workbook and include at least these columns:

| Column      | Purpose                                                                 |
| ----------- | ----------------------------------------------------------------------- |
| `SheetName` | The tab name of the question sheet this row describes (`Mod06_Review`)  |
| `Module`    | Display label for the module/category (e.g., `Materials and Hardware`)  |
| `SetSummary`| Short blurb surfaced in the UI (e.g., “Questions based on class review”)|

`SheetName` values must match the sheet tabs exactly (case-insensitive). `SetSummary` and `Module` are optional, and you can also use `Summary` instead of `SetSummary` if you prefer. When the `_config` sheet is present, the configurator automatically:

- Enriches the Quick Start cards with the module + summary text so users know what they’re about to load.
- Shows the same context inside the sheet selector when a workbook contains multiple sets.

If no `_config` sheet exists, the UI gracefully falls back to the previous generic copy, so it’s safe to introduce this metadata incrementally.

## Keyboard shortcuts (single-card learning mode)

| Key              | Action                         |
| ---------------- | ------------------------------ |
| `A`–`D` / `1`–`4` | Answer                         |
| `Enter` / `→`    | Next question (after answering) |
| `←`              | Previous question              |

## Gh-Pages deployment

The repo ships with `gh-pages` so you can host the quiz as a static site:

```bash
npm run build                   # local build (base is set to './' for GH Pages)
npm run deploy                  # pushes dist/ to the gh-pages branch
```

The Vite config uses a relative base, so it will work under `https://{user}.github.io/{repo}` without extra tweaks.

## Project structure

```
src/
 ├─ components/            # Configurator, learning mode, exam mode, summary
 ├─ utils/                 # CSV ingestion + analytics helper
 ├─ types.ts               # Shared quiz types
 └─ App.tsx                # High-level state orchestration
public/sample-question-bank.csv  # Ready-to-use example data
```

## Ideas & next steps

- Add spaced repetition scoring so difficult prompts surface more often.
- ~~Persist recent sessions locally so progress survives refreshes.~~ (saved progress panel, `ame-progress-v1` in localStorage)
- Let's not forget to nudge the user to create their own question bank based on our schema (builds ownership)
- Support inline editing / manual question entry for last-minute drills.
- All quiz caching for offline experience
- ~~UI to show different list of quizzes available based on default Google SpreadSheet database~~
- ~~Since quiz exam prep is by module then understanding analysis should be based on Sub Modules with in that module~~
- Adaptive practice: weight question selection by past accuracy/difficulty, ~~add "review the ones I missed" decks~~ (missed-only toggle in the session preview), and introduce lightweight spaced repetition.
- Exam realism: mirror ATA weightings, ~~add "mark for review"/"skip and come back"~~ (Flag button in timed mode), ~~exam-sized papers with the 75% pass mark~~ (Exam simulation preset, sizes in `EXAM_SPECS`), and offer a strict mode with no corrections until the end.
- Session persistence: auto-save runs to local storage, allow resuming timed sessions, and list recent sessions with modules covered.
- Progress analytics: trendlines by module/submodule, accuracy by difficulty, time-per-question pacing, and suggestions like "do 10 hydraulics in timed mode."
- Curated paths: presets such as "Weak areas only," "50 hardest," "Ramp inspection quick drill," and "B1 vs B2 delta" for targeted launches.
- Content enrichment: support inline figures/audio, show ATA references or Part-66 citations beside explanations, and let tags double as filters.
- Authoring quality checks: flag missing correct keys, duplicate prompts, or unbalanced options with a pre-run lint report.
- Review workflow: export mistakes to a mini deck, allow printing/PDF of weak topics, and add an "explain again" toggle in review mode.
- Collaboration: shareable links to configured sessions (CSV + settings + selected sheets) and import/export of small JSON decks.
- Offline and installable: ship as a PWA with caching of recent banks and assets for offline drilling.
- Mobile polish: larger tap targets, thumb-friendly navigation, and a condensed list or text-only mode for low bandwidth.
- Accessibility and input: full keyboard shortcuts, screen-reader cues for correct/incorrect states, and an optional shortcuts overlay.

Contributions welcome—open an issue with the scenario you have in mind. ✈️
