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
- **Fields: the label sits ABOVE the field** (standard, readable). The «label inside the field» experiment was tried and reverted by the user — do NOT use it again. Font for fields/labels is `--inl-fs` (12.5px) / 13px; date fields use `calendarPopupHtml`; on/off switches are just the switch.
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
- Sale: receipt tab starts empty with a black «+ دریافت» button; each click adds a row and the button moves below it.
- ⋯ (بیشتر) menus open fully (no inner scroll) unless taller than the viewport. Accounting-document view of a finance record lives in that menu, not at the bottom of the form.
- Sidebar business / fiscal-year selectors are right-aligned with the menu items.
- Add-row actions (+ افزودن ردیف / + افزودن دریافت / + افزودن پرداخت) are minimal text links (`.inv-add`), never buttons. Receipt/payment lists start empty.
- Party pickers: no profile icon; the selected name itself is clickable and opens the profile (`.cc-profile` overlay). Finance forms have no status dropdown.
- Table toolbar ⋯ (bulk) appears only when rows are selected. Dashboard punch slider sits at the far left of the tab row. Sidebar business/year selects show a small chevron.
- **Table notes/guides always go BELOW the table** (never above), on every page/report — this includes the auto-accounting-document explanation. Warnings that must stay on top use `.tf-keep`.
- «+ فاکتور خرید» opens the purchase form directly (returns have their own tab/page). Product form title follows its type (کالا/خدمات); no main-supplier field.
- Process form: واحد / مسئول / نوع are three equal fields; «زمان انجام» is ONE row — label + two options (درخواست کاربر / زمان مشخص) + the date control in the same row (never wraps below). Single-step processes show no «N مرحله» badge or step counter.
- Sidebar must fit any viewport height without scrolling: nav-item padding scales with viewport height (`clamp(... vh)`), the bottom group (تیکت/گزارش/تنظیمات) is sticky at the bottom. Check new menu items at 768 and 650px height. (dentik-glass.css forces `.nav-item` padding with !important — override with `html .sidebar .nav-item`.)

- Person forms (customer/lead/employee/resume) use two separate fields «نام» and «نام‌خانوادگی». Sidebar is collapsible (icon-only mode, tooltip = menu name; state in localStorage `dentik.sbcol`); logo stays large. Finance page: title + tabs in ONE row (right), «+ ثبت» and date at the left. Accounts table has a status filter defaulting to active (`DT_DEFAULT_FILTERS`).- **Forms have a standard minimum size**: width ≥ 560px (94vw max) and height ≥ 440px (86vh max), body ≥ 240px — so tabbed or short forms never open at random sizes. Use `.modal.tf-clean.sf` chrome and only set a bigger `width` when the content needs it.
- Pages: no breadcrumb next to the title on desktop (the tabs show where you are); the back button sits right after the tabs (left of them). Sub-tabs align with the main tabs' right edge. Table filters/sort/date ranges are remembered per user on the server (`users.ui_filters`, migration 0110) and locally.
- One-off data fixes are done with a guarded migration (`-- @allow-update`), never with a UI tool.

- Batch 80 decisions: finance forms' free-text field is «شرح» (single-line input) — category (معین) names never show their parenthesised description (`catShort`). Notifications: per-row checkbox + «انتخاب همه», then «خوانده‌شده / خوانده‌نشده» (opening the panel no longer marks everything read). «تأیید حسابداری» is its own column for ALL documents (independent of invoice/receipt approval); the approval and lock status pills in «تأیید اسناد» are themselves the toggle buttons (no separate row buttons). Table toolbar order from the far left: columns settings, share, filter, search; title + row count at the right. Reports keep the old two-row tab layout (main tabs under the title, sub-tabs below). Ad payments: account is chosen by the user (never auto-picked); the one-time backfill asks for the account. HR menu's last tab is «قطع همکاری» (runs of the «پایان همکاری» process).
- Form head (supersedes the earlier head order): title (+ protocol icon) at the RIGHT; icons at the LEFT, from the left: close, ثبت, خروجی, بیشتر — all 30px with 16px glyphs. ثبت is DISABLED until the user changes anything (`sfSyncSave`). The خروجی/بیشتر menus open downward with their left edge on the form's left edge (`data-align-form="left"`). Tooltips are faint and appear after ~0.8s.
- Learning system («آموزش», own menu right after منابع انسانی, `app/12ze_learn.js` + `api/learn.php`, migrations 0116/0117): path → module → lessons; every module has stations learn → practice → reflect → exam → (practical) → coaching (GROW 4 questions); modules in a path open in order; free (self) learning allows ONE active item at a time; spaced recall at 3 and 30 days; growth profile = 8 axes × scores 1–5 from 3 sources (self/supervisor/manager). Module kinds: knowledge / skill / protocol (skills are reusable across paths). The process «آموزش و رشد همکار» lives in BPM_SEED (`app/09d_bpm_seed_training.js`). Sample sales content is generated by `tools/seed/learning_sales.py`.
- Batch 86 decisions: sidebar search field opens right under the icon row, minimal (no border). Page/sub tabs and segmented buttons use font-size 12px, weight 500 (active 600) — never bold-heavy. A hub with a single visible tab still shows that tab's name. A reports main tab shows only if at least one report inside is visible (no empty tabs). Payroll («حقوق») is its own menu module after حسابداری (tabs: حقوق ماهانه / اطلاعات پرداخت / فیش حقوقی من); salary/bank/insurance no longer live in HR forms/tables. «قطع همکاری» was renamed «پایان همکاری». Print: menu/labels say «پرینت»; a print header (app name + date/time) is a per-print setting, default ON, default OFF for sale invoice/proforma; the page footer is always clean (@page margin 0). Person pickers show the phone number small beside the name and the selected person is clickable (profile). A person can hold several types at once (person_type = primary, person_roles = all; checkboxes in the person form; use `personHasRole`). Tables with a date column open newest-first unless the user sorted (`dtAutoDesc`, normalises Persian/Latin dates).
- Payroll («حقوق») currently lives as a tab inside مالی, right before بودجه (sub-tabs: حقوق ماهانه / اطلاعات پرداخت / فیش حقوقی من) — it is no longer a separate sidebar item. The service-form field «تعمیرکار / کارشناس فنی» is a picker over registered persons only (employees + suppliers, entity `techPersons`, with «افزودن»), never free text.
- Batch 87 decisions: row-number column «ردیف» is the 2nd column (after checkbox) of every table (`rnOn`). Ticket attachments (`feedback.files`, 0122). Product units (`product_units`, 0123). Save button has a double-click lock (`SF_LAST_SAVE`). Daily recurrence can pick weekdays (stored comma-separated in `activities.weekday`; empty = all days). Stocktake system qty ignores invoices with stock_move=0 (same as the stock report). Warranty terms print one per line. Segmentation page: top button «+ گروه»; clicking a group name adds a segment to it. Finance receipt/payment keeps «بابت (سرفصل)» always visible (disabled text when an invoice is linked); only cost-center was removed. SMS audience can filter by lost reason.
