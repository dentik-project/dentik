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

## UI design log (add every new visual decision here — reuse it in all later designs)
- Pages (desktop): title right; below it one row: tabs right-aligned, and at the far left of that row the date filter (right) + «+ ثبت» button (left of it). Mobile keeps the old layout.
- Tables: title centered in the toolbar row with the row count beside it; all other icons stay in place.
- Form head (RTL): share + بیشتر on the right, title centered, close (leftmost) + ثبت to its right. Registrar name + date/time sits at the bottom of the form, right-aligned, tiny and gray. «ثبت» on the opportunity form uses the send-arrow icon.
- Task form head: done-tick immediately right of the title, protocol icon immediately left of it.
- Fields: label inside the gray box (see Inline-label rule above); multi-line fields (توضیحات…) keep the label inside the box above the text; attachments/combos/attendees/product pickers follow the same box. Use «توضیحات» (not «شرح») everywhere.
- Sale: receipt tab starts empty with a black «+ دریافت» button; each click adds a row and the button moves below it.
- ⋯ (بیشتر) menus open fully (no inner scroll) unless taller than the viewport. Accounting-document view of a finance record lives in that menu, not at the bottom of the form.
- Sidebar business / fiscal-year selectors are right-aligned with the menu items.
- Field font: inline fields use `--inl-fs` (12.5px) for label and value everywhere (sale/purchase heads and item tables included).
- Add-row actions (+ افزودن ردیف / + افزودن دریافت / + افزودن پرداخت) are minimal text links (`.inv-add`), never buttons. Receipt/payment lists start empty.
- Party pickers: no profile icon; the selected name itself is clickable and opens the profile (`.cc-profile` overlay). Finance forms have no status dropdown.
- Table toolbar ⋯ (bulk) appears only when rows are selected. Dashboard punch slider sits at the far left of the tab row. Sidebar business/year selects show a small chevron.
- **Table notes/guides always go BELOW the table** (never above), on every page/report — this includes the auto-accounting-document explanation. Warnings that must stay on top use `.tf-keep`.
- «+ فاکتور خرید» opens the purchase form directly (returns have their own tab/page). Product form title follows its type (کالا/خدمات); no main-supplier field.
- Multi-line fields: the label disappears once text is typed (`.fi-filled`, set by `fiMark`). Person forms have two separate inline fields side by side: «نام» and «نام‌خانوادگی», each with its own label inside the box.
- Process form: واحد / مسئول / نوع are three equal fields; «زمان انجام» is ONE row — label + two options (درخواست کاربر / زمان مشخص) + the date control in the same row (never wraps below). Single-step processes show no «N مرحله» badge or step counter.
- Sidebar must fit any viewport height without scrolling: nav-item padding scales with viewport height (`clamp(... vh)`), the bottom group (تیکت/گزارش/تنظیمات) is sticky at the bottom. Check new menu items at 768 and 650px height. (dentik-glass.css forces `.nav-item` padding with !important — override with `html .sidebar .nav-item`.)
