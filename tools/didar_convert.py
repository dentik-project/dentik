#!/usr/bin/env python3
"""Didar CRM (Excel export) -> one JSON file for Settings › Database › «ورود فرصت‌ها از دیدار».

usage: python3 -I tools/didar_convert.py <folder with the *.xlsx export> <out folder>
Writes meta.json, persons.json, deals.json, activities.json and notes.json (the server reads one at a time, to keep memory low);
the out folder is public_html/database/import/didar/ on the server.

Sheets are found by their columns (Contact, Deal, Activity, Note); a second identical Activity file is ignored.
Every contact, deal, activity and note is written; nothing is summarised. The decisions taken with the user:
  - stages: در انتظار مشاوره → مشاوره; پیگیری اول/دوم/پیگیری/بلندمدت → پیگیری (counter 1/2/3, «بلندمدت» flag);
    an open deal at «هپی کال» was bought: it is won;
    در انتظار مراجعه حضوری, ورودی شوروم → مراجعه; هپی کال → هپی‌کال. Status: جاری = open, موفق = won, ناموفق = lost.
  - the «کاریز خدمات» pipeline is not sales: its deals (and their activities and notes) are not imported.
  - an open deal of a former staff member is closed (lost) under that person's name; an open deal created in 1402/1403 is lost
    with «بدون پیگیری طولانی».
  - an open activity of a closed deal, and every open activity of an open deal but its last one, is closed (marked as not done
    in Didar in its text); the last one stays as the deal's next action (for a won deal: its last planned happy call).
  - an activity or note without a deal goes to the person's newest deal; a person without any deal gets it as a person note.
  - HTML (activity results, notes) becomes plain text; a contact without a real name is «<placeholder> <mobile>».
"""
import sys, os, glob, json, re, html, collections, datetime
import openpyxl

MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']
FA_DIGITS = str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789')

# Didar user -> DENTIK username (current staff); everyone else is a former staff member, kept by name
USERS = {'ابراهیمی': 'admin', 'خانم سعادت': 'saadat', 'حسین قاسمی': 'ghasemi'}
STAFF_NAME = {'شریفی شریفی': 'شریفی', 'کارشناس ۳۱ (آذر)': 'آذر', 'کارشناس ۳۲ (مقدس)': 'مقدس', 'اقای پارسا': 'آقای پارسا', 'maryam tadayon': 'مریم تدین'}
STAGE = {'در انتظار مشاوره': ('consult', 0, 0), 'پیگیری اول': ('follow', 1, 0), 'پیگیری دوم': ('follow', 2, 0), 'پیگیری': ('follow', 3, 0),
         'پیگیری بلندمدت': ('follow', 3, 1), 'در انتظار مراجعه حضوری': ('visit', 0, 0), 'ورودی شوروم': ('visit', 0, 0), 'هپی کال': ('happy', 0, 0)}
SKIP_PIPELINE = 'کاریز خدمات'
LOST_STAFF = 'پایان همکاری کارشناس'
LOST_OLD = 'بدون پیگیری طولانی'
# Didar lost reasons that already exist in DENTIK with another spelling
LOST_MAP = {'عدم پاسخگویی': 'عدم پاسخ‌گویی', 'خرید از رقبا': 'خرید از رقیب', 'عدم موجودی': 'موجود نبودن کالا'}
KIND = {'تماس خروجی': 'تماس', 'تماس ورودی': 'تماس', 'هپی کال': 'هپی کال', 'ارسال واتساپ': 'واتس‌آپ', 'ارسال پیام': 'پیام', 'جلسه': 'جلسه'}


def s(v):
    if v is None: return ''
    return re.sub(r'[ \t ]+', ' ', str(v)).strip()


def clean_name(v):
    v = s(v).replace('ي', 'ی').replace('ك', 'ک')
    return re.sub(r'\s+', ' ', v).strip()


def staff(v):
    v = clean_name(v)
    return STAFF_NAME.get(v, v)


def text_of_html(v):
    v = s(v)
    if not v: return ''
    v = re.sub(r'(?i)<br\s*/?>|</p>|</div>|</li>', '\n', v)
    v = re.sub(r'<[^>]+>', '', v)
    v = html.unescape(v).replace(' ', ' ')
    lines = [re.sub(r'[ \t]+', ' ', x).strip() for x in v.split('\n')]
    return '\n'.join(x for x in lines if x)


def phone(v):
    d = s(v).translate(FA_DIGITS)
    d = re.sub(r'\D', '', d)
    if d.startswith('0098'): d = '0' + d[4:]
    elif d.startswith('98') and len(d) == 12: d = '0' + d[2:]
    elif d.startswith('9') and len(d) == 10: d = '0' + d
    return d


def jdate(v):
    """'1404/03/20' -> (1404, 3, 20) or None"""
    m = re.match(r'^(\d{4})/(\d{1,2})/(\d{1,2})', s(v).translate(FA_DIGITS))
    return (int(m.group(1)), int(m.group(2)), int(m.group(3))) if m else None


def ymd(t):
    return [str(t[0]), MONTHS[t[1] - 1], str(t[2])] if t else None


def j2g(jy, jm, jd):
    jy += 1595
    days = -355668 + 365 * jy + (jy // 33) * 8 + ((jy % 33) + 3) // 4 + jd + ((jm - 1) * 31 if jm < 7 else (jm - 7) * 30 + 186)
    gy = 400 * (days // 146097); days %= 146097
    if days > 36524:
        days -= 1; gy += 100 * (days // 36524); days %= 36524
        if days >= 365: days += 1
    gy += 4 * (days // 1461); days %= 1461
    if days > 365: gy += (days - 1) // 365; days = (days - 1) % 365
    gd = days + 1
    ml = [0, 31, 29 if (gy % 4 == 0 and gy % 100 != 0) or gy % 400 == 0 else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    gm = 1
    while gm <= 12 and gd > ml[gm]: gd -= ml[gm]; gm += 1
    return gy, gm, gd


def iso(t, hm=''):
    if not t: return None
    gy, gm, gd = j2g(*t)
    m = re.match(r'^(\d{1,2}):(\d{2})', s(hm).translate(FA_DIGITS))
    h, mi = (int(m.group(1)), int(m.group(2))) if m else (12, 0)
    return '%04d-%02d-%02d %02d:%02d:00' % (gy, gm, gd, h, mi)


def hm(v):
    m = re.match(r'^(\d{1,2}):(\d{2})', s(v).translate(FA_DIGITS))
    return '%02d:%02d' % (int(m.group(1)), int(m.group(2))) if m else None


def key(t): return t[0] * 10000 + t[1] * 100 + t[2] if t else 0


def load(folder):
    sheets = {}
    for f in sorted(glob.glob(os.path.join(folder, '*.xlsx'))):
        wb = openpyxl.load_workbook(f, read_only=True, data_only=True)
        for ws in wb.worksheets:
            rows = [r for r in ws.iter_rows(values_only=True) if any(v not in (None, '') for v in r)]
            if not rows: continue
            hdr = [s(h) for h in rows[0]]
            kind = ('contacts' if 'کد دیدار مشتری' in hdr else 'deals' if 'کد دیدار معامله' in hdr else
                    'activities' if 'نوع فعالیت' in hdr else 'notes' if 'یادداشت' in hdr else None)
            if not kind or kind in sheets: continue      # the second (identical) Activity export
            sheets[kind] = [dict(zip(hdr, r)) for r in rows[1:]]
    for k in ('contacts', 'deals', 'activities', 'notes'):
        if k not in sheets: raise SystemExit('sheet missing: ' + k)
    return sheets


def source_of(v):
    v = s(v)
    if not v or v.startswith('00000000-'): return None, ''
    if v == 'اینستاگرام': return 'اینستاگرام', ''
    if v.startswith('سایت') or v.startswith('لندینگ') or v.startswith('فرم مشاوره'): return 'سایت', '' if v == 'سایت' else v
    if v in ('شوروم', 'مراجعه حضوری'): return 'شوروم', '' if v == 'شوروم' else v
    if v.startswith('معرف'): return 'ارجاع', v
    return 'سایر', '' if v == 'سایر' else v


def junk(name):
    n = name.strip()
    return not n or 'کاربر' in n or 'اینستاگرام' in n or not re.search(r'[A-Za-z؀-ۿ]', n)


def main(folder, out):
    S = load(folder)
    W = []
    # ---- deals (a deal with several products is several rows) ----
    deals = collections.OrderedDict()
    for r in S['deals']:
        ref = s(r['کد دیدار معامله'])
        prod = s(r.get('عنوان محصول'))
        if ref in deals:
            if prod and prod not in deals[ref]['_prods']: deals[ref]['_prods'].append(prod)
            continue
        r = dict(r); r['_prods'] = [prod] if prod else []
        deals[ref] = r
    skipped = {ref for ref, r in deals.items() if s(r['کاریز معامله']) == SKIP_PIPELINE}

    persons = {}
    for r in S['contacts']:
        ref = s(r['کد دیدار مشتری'])
        name = clean_name(' '.join(x for x in (s(r.get('نام مشتری')), s(r.get('نام خانوادگی مشتری'))) if x))
        mob = phone(r.get('تلفن همراه مشتری'))
        if junk(name):
            base = 'کاربر اینستاگرام' if 'اینستاگرام' in name else name if name and re.search(r'[؀-ۿ]', name) else 'بی‌نام'
            name = (base + ' ' + mob).strip() if mob else base
        extra = [x for x in (('تلفن ثابت: ' + s(r.get('تلفن ثابت مشتری'))) if s(r.get('تلفن ثابت مشتری')) else '',
                             ('تلفن‌های دیگر: ' + s(r.get('تلفن های دیگر مشتری'))) if s(r.get('تلفن های دیگر مشتری')) else '',
                             ('ایمیل: ' + s(r.get('ایمیل مشتری'))) if s(r.get('ایمیل مشتری')) else '',
                             ('گروه: ' + s(r.get('گروه بندی شخص'))) if s(r.get('گروه بندی شخص')) else '',
                             s(r.get('توضیحات شخص'))) if x]
        reg = jdate(r.get('تاریخ ثبت مشتری'))
        persons[ref] = {'ref': ref, 'name': name[:150], 'phone': mob if 7 <= len(mob) <= 15 else '',
                        'city': s(r.get('شهرستان')) or s(r.get('استان (فیلد پیش فرض)')), 'address': s(r.get('آدرس')),
                        'national_id': re.sub(r'\D', '', s(r.get('کد ملی مشتری')).translate(FA_DIGITS))[:20],
                        'birth': ymd(jdate(r.get('تاریخ تولد مشتری'))), 'acq': ymd(reg), 'created_at': iso(reg),
                        'note': '\n'.join(extra), 'owner': clean_name(r.get('مسئول مشتری')), 'channel': None, 'won': False}

    # ---- activities and notes, grouped by deal (and by person when there is no deal) ----
    acts = [r for r in S['activities']]
    notes = [r for r in S['notes']]
    by_deal_last = {}   # deal -> latest activity date key (for the close date of a deal closed here)
    for a in acts:
        d = s(a.get('کد معامله فعالیت'))
        t = jdate(a.get('تاریخ انجام شدن فعالیت')) or jdate(a.get('تاریخ برنامه ریزی شده اجرا فعالیت'))
        if d and t and key(t) > key(by_deal_last.get(d)): by_deal_last[d] = t

    # ---- deals -> opportunities ----
    out_deals = []
    person_deals = collections.defaultdict(list)
    counts = collections.Counter()
    for ref, r in deals.items():
        if ref in skipped: counts['deals_services_skipped'] += 1; continue
        pref = s(r['کد دیدار شخص معامله'])
        if pref not in persons:
            persons[pref] = {'ref': pref, 'name': clean_name(' '.join(x for x in (s(r.get('نام شخص معامله')), s(r.get('نام خانوادگی شخص معامله'))) if x)) or 'بی‌نام',
                             'phone': phone(r.get('موبایل شخص معامله')), 'city': '', 'address': '', 'national_id': '',
                             'birth': None, 'acq': None, 'created_at': None, 'note': '', 'owner': '', 'channel': None, 'won': False}
            W.append('شخص معامله %s در فهرست اشخاص نبود؛ از خود معامله ساخته شد' % ref)
        created = jdate(r['تاریخ ایجاد معامله'])
        done = jdate(r.get('تاریخ انجام معامله'))
        stg = STAGE.get(s(r['مرحله کاریز معامله']), ('consult', 0, 0))
        stage, follow_n, follow_long = stg
        st = s(r['وضعیت معامله'])
        owner = clean_name(r.get('مسئول معامله'))
        status = 'won' if st == 'موفق' else 'lost' if st == 'ناموفق' else 'open'
        reason = s(r.get('دلیل شکست معامله')) if status == 'lost' else ''
        reason = LOST_MAP.get(reason, reason)
        close = done if status != 'open' else None
        if status == 'open' and stage == 'happy':      # «هپی کال» is after the purchase: the deal was won
            status, close = 'won', done or by_deal_last.get(ref) or created; counts['open_happy_won'] += 1
        if status == 'open' and owner not in USERS:
            status, reason, close = 'lost', LOST_STAFF, by_deal_last.get(ref) or created; counts['open_closed_former_staff'] += 1
        elif status == 'open' and created and created[0] <= 1403:
            status, reason, close = 'lost', LOST_OLD, by_deal_last.get(ref) or created; counts['open_closed_old'] += 1
        if status == 'won':
            if stage not in ('happy',): stage = 'sale'
            close = close or by_deal_last.get(ref) or created
            persons[pref]['won'] = True
        if status != 'open' and not close: close = created
        ch, ch_detail = source_of(r.get('شیوه آشنایی معامله'))
        if ch and not persons[pref]['channel']: persons[pref]['channel'] = ch
        info = [x for x in (s(r.get('عنوان معامله')), s(r.get('توضیحات معامله')),
                            ('یادداشت شکست: ' + s(r.get('یادداشت شکست معامله'))) if s(r.get('یادداشت شکست معامله')) else '',
                            ('شیوهٔ آشنایی: ' + ch_detail) if ch_detail else '',
                            ('نحوهٔ آشنایی: ' + s(r.get('نحوه ی آشنایی'))) if s(r.get('نحوه ی آشنایی')) else '',
                            ('شیوهٔ آشنایی دلخواه: ' + s(r.get('شیوه آشنایی دلخواه'))) if s(r.get('شیوه آشنایی دلخواه')) else '',
                            ('معرف: ' + s(r.get('معرف معامله'))) if s(r.get('معرف معامله')) else '',
                            ('محصول: ' + '، '.join(r['_prods'])) if r['_prods'] else '',
                            ('ارزش معامله: ' + s(r.get('ارزش معامله'))) if s(r.get('ارزش معامله')) not in ('', '0', '0.0') else '',
                            ('شغل: ' + s(r.get('شغل'))) if s(r.get('شغل')) else '', ('سن: ' + s(r.get('سن'))) if s(r.get('سن')) else '',
                            ('رنج: ' + s(r.get('رنج'))) if s(r.get('رنج')) else '', ('لذت: ' + s(r.get('لذت'))) if s(r.get('لذت')) else '',
                            ('ویژگی محصول مورد نظر: ' + s(r.get('ویژگی محصول مورد نظر'))) if s(r.get('ویژگی محصول مورد نظر')) else '',
                            ('برچسب: ' + s(r.get('برچسب'))) if s(r.get('برچسب')) else '') if x]
        d = {'ref': ref, 'person': pref, 'date': ymd(created), 'created_at': iso(created), 'key': key(created),
             'owner_user': USERS.get(owner), 'owner_name': '' if owner in USERS else staff(owner),
             'stage': stage, 'status': status, 'follow_n': follow_n, 'follow_long': follow_long, 'lost_reason': reason[:150],
             'close': ymd(close), 'channel': ch, 'interest': s(r.get('کالای مورد نظر مشتری')).replace(',', '، ')[:150],
             'info': '\n'.join(info)}
        out_deals.append(d)
        person_deals[pref].append(d)
        counts['deals_' + status] += 1
    newest = {p: max(ds, key=lambda x: (x['key'], int(x['ref']) if x['ref'].isdigit() else 0))['ref'] for p, ds in person_deals.items()}
    open_deals = {d['ref'] for d in out_deals if d['status'] == 'open'}
    won_deals = {d['ref'] for d in out_deals if d['status'] == 'won'}
    deal_refs = {d['ref'] for d in out_deals}

    def target(deal_ref, person_ref):
        """(deal ref or None, person ref or None)"""
        if deal_ref in deal_refs: return deal_ref, None
        if deal_ref in skipped: return 'skip', None
        if person_ref in newest: return newest[person_ref], None
        if person_ref in persons: return None, person_ref
        return 'skip', None

    out_acts = []
    for i, a in enumerate(acts):
        dref, pref = target(s(a.get('کد معامله فعالیت')), s(a.get('کد اشخاص فعالیت')))
        if dref == 'skip': counts['activities_skipped'] += 1; continue
        typ = s(a.get('نوع فعالیت'))
        kind = KIND.get(typ, 'سایر')
        title = s(a.get('عنوان فعالیت'))
        parts = [x for x in ((typ if kind == 'سایر' else ''), ('' if title in (typ, '') else title), text_of_html(a.get('متن فعالیت')), text_of_html(a.get('نتیجه فعالیت'))) if x]
        plan = jdate(a.get('تاریخ برنامه ریزی شده اجرا فعالیت'))
        donet = jdate(a.get('تاریخ انجام شدن فعالیت'))
        is_done = s(a.get('وضعیت اجرای فعالیت')) == 'انجام شده'
        who = clean_name(a.get('مسئول اجرا فعالیت')) or clean_name(a.get('ثبت کننده فعالیت'))
        out_acts.append({'ref': 'A%d' % (i + 1), 'deal': dref, 'person': pref, 'kind': kind, 'text': '\n'.join(parts),
                         'due': ymd(plan), 'due_time': hm(a.get('زمان برنامه ریزی شده اجرا فعالیت')), 'done': is_done,
                         'done_at': iso(donet, a.get('زمان انجام شدن فعالیت')) if is_done else None,
                         'created_at': iso(plan or donet, a.get('زمان برنامه ریزی شده اجرا فعالیت')),
                         'user': USERS.get(who), 'user_name': '' if who in USERS else staff(who), '_k': key(plan) * 10000 + int((hm(a.get('زمان برنامه ریزی شده اجرا فعالیت')) or '00:00').replace(':', ''))})
    # open activities: only the last open one of an open deal stays open
    last_open = {}
    for x in out_acts:
        # a won deal keeps its planned happy call (the next one is set 6 months after it is done)
        live = x['deal'] in open_deals or (x['deal'] in won_deals and x['kind'] == 'هپی کال')
        if not x['done'] and live and (x['deal'] not in last_open or x['_k'] >= last_open[x['deal']]['_k']): last_open[x['deal']] = x
    keep = {id(x) for x in last_open.values()}
    for x in out_acts:
        if not x['done'] and id(x) not in keep:
            x['done'] = True; x['done_at'] = None; x['text'] = (x['text'] + '\n' if x['text'] else '') + '(در دیدار انجام‌نشده مانده بود)'
            counts['activities_open_closed'] += 1
        if not x['done']: counts['activities_open_kept'] += 1
        del x['_k']

    out_notes = []
    for i, n in enumerate(notes):
        dref, pref = target(s(n.get('کد معامله یادداشت')), s(n.get('کد اشخاص یادداشت')))
        if dref == 'skip': counts['notes_skipped'] += 1; continue
        txt = text_of_html(n.get('یادداشت'))
        if not txt: counts['notes_empty'] += 1; continue
        t = jdate(n.get('تاریخ برنامه ریزی یادداشت'))
        who = clean_name(n.get('ثبت کننده یادداشت'))
        out_notes.append({'ref': 'N%d' % (i + 1), 'deal': dref, 'person': pref, 'text': txt, 'created_at': iso(t, n.get('زمان برنامه ریزی یادداشت')),
                          'user': USERS.get(who), 'user_name': '' if who in USERS else staff(who)})

    for p in persons.values():
        p['owner_user'] = USERS.get(p['owner'])
        p['owner_name'] = '' if p['owner'] in USERS else staff(p['owner'])
        del p['owner']
    dup = collections.Counter(p['phone'] for p in persons.values() if p['phone'])
    for ph, c in dup.items():
        if c > 1: W.append('موبایل %s برای %d شخص دیدار ثبت شده؛ همه به یک شخص وصل می‌شوند' % (ph, c))
    lost = [x for x, _ in collections.Counter(d['lost_reason'] for d in out_deals if d['lost_reason']).most_common()]
    report = {'contacts': len(S['contacts']), 'deal_rows': len(S['deals']), 'deals': len(deals), 'activities': len(acts), 'notes': len(notes)}
    report.update(counts)
    files = {'meta': {'source': 'didar', 'export_date': datetime.date.today().isoformat(), 'report': report, 'warnings': W, 'lost_reasons': lost,
                      'counts': {'persons': len(persons), 'deals': len(out_deals), 'activities': len(out_acts), 'notes': len(out_notes)}},
             'persons': list(persons.values()), 'deals': out_deals, 'activities': out_acts, 'notes': out_notes}
    os.makedirs(out, exist_ok=True)
    for k, v in files.items():
        with open(os.path.join(out, k + '.json'), 'w', encoding='utf-8') as f: json.dump(v, f, ensure_ascii=False, separators=(',', ':'))
    print(json.dumps(report, ensure_ascii=False, indent=1))
    print(files['meta']['counts'], 'warnings', len(W))


if __name__ == '__main__':
    if len(sys.argv) != 3: raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2])
