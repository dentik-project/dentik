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
- Form head (RTL): right → share, بیشتر; center → title; left → close (leftmost) with ثبت to its right. Pages (desktop): title right-aligned with the date filter at the far left of the title row; tabs right-aligned below with the «+ ثبت» button at the far left of the tab row.
- Change-history summary lives under the form (`sf-histbar`, centered, minimal), not as a header icon.
- **Fields use the inline-label style**: every single-line field (label + input/select/date/static text) renders as ONE gray `--field-bg` box, 44px high, with the label inside it (color `--inl-label` #4d4d4d, weight 500) and the value after it (color `--inl-value` #8c8c8c), same 13.5px font and same baseline. It is automatic for `.tf-clean .field` (CSS block "استایل استاندارد فیلد" in dentik.css); multi-line fields (textarea/editor/table) keep the label above. Date fields must use `calendarPopupHtml` (wrapper `.cal-wrap`). Invoice heads add `ip-inl` to `.ip-head3`. On/off switches (`.inv-tog`) are just the switch — no field background. Never hand-style a new field differently.
- Time pickers are the iPhone-style wheel in `scTimeRowHtml` — no native `<select>` popups, no number grids.
- Schedule fields ("زمان" and "تکرار") come from `app/00c_schedule_parts.js` — reuse, don't re-implement.

## Performance (weak PCs)
- No `.find`/`.filter` per row on big arrays inside render loops — use Map indexes. No backdrop blur in lite mode.
- Heavy dashboard widgets are memoized (`dashMemo`); don't recompute on every render.

## Repo / process
- Migrations are additive only (see `tools/test/run.sh` lint). Never commit `config.php`, secrets, or customer data.
- After each batch: build (`tools/build_app.sh`), run `tools/test/run.sh`, sweep tabs, commit, push, send the zip.
