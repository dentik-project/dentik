# DENTIK — conventions to follow on every change

(User-stated standing rules. Read before touching UI.)

## UI
- **Popups/dropdowns/pickers opened from inside a form must never be clipped by the form.** Render them as body-level
  `row-menu-panel` panels (`data-btn-id="<id of the button>"`; `positionRowMenuPanels()` moves them to `<body>` and positions
  them) — never `position:absolute` inside `.sf-body`/`.modal` (those scroll/clip). Check this for every new popup: open it in a
  short viewport (768px) and confirm the whole list is visible.
- Every open field/popup closes on a click anywhere else; that click must not close the form itself.
- Forms opened later stack above earlier ones (`modalStackAfterRender`); toasts are above all forms.
- Forms use the standard chrome: `modal tf-clean` + `sf-head` / `sf-body` / `sf-foot`, white body, `--field-bg` gray fields, 16px row spacing.
- Change-history summary lives under the form (`sf-histbar`), not as a header icon.
- Time pickers are the iPhone-style wheel in `scTimeRowHtml` — no native `<select>` popups, no number grids.
- Schedule fields ("زمان" and "تکرار") come from `app/00c_schedule_parts.js` — reuse, don't re-implement.

## Performance (weak PCs)
- No `.find`/`.filter` per row on big arrays inside render loops — use Map indexes. No backdrop blur in lite mode.
- Heavy dashboard widgets are memoized (`dashMemo`); don't recompute on every render.

## Repo / process
- Migrations are additive only (see `tools/test/run.sh` lint). Never commit `config.php`, secrets, or customer data.
- After each batch: build (`tools/build_app.sh`), run `tools/test/run.sh`, sweep tabs, commit, push, send the zip.
