#!/usr/bin/env python3
"""Didar CRM invoices and receipts (Excel export) -> JSON for Settings › Database › «ورود فاکتورها و دریافت‌های دیدار».

usage: python3 -I tools/didar_sales_convert.py <folder with the two *.xlsx files> <out folder>
Writes meta.json, sales.json and receipts.json; the out folder is public_html/database/import/didar_sales/ on the server.

The files are found by their columns (invoice: «جدول اقلام فاکتور(نام محصول)»; receipt: «مبلغ بستانکاری»). Decisions:
  - Didar amounts are in rial; DENTIK is in toman (÷10). Checked against the invoices of 1403/12–1404/03 that are in both
    (230 of 289 match to the toman after ÷10).
  - every row of one Didar document (same «شناسه») is one invoice / receipt; only «تایید و شماره گذاری شده» documents are taken.
  - invoice date = «تاریخ صدور» (else «تاریخ ایجاد»); receipt date = «تاریخ انجام» (else «تاریخ ایجاد»).
  - an item named «سایر» takes the text of «(محصول)»; the line discount is kept; an invoice-level discount beyond the lines
    (4 invoices) is spread over the lines by amount.
  - receipt method: چکی → cheque (with due date); کارتخوان / پرداخت حضوری → card; واریز / کارت به کارت / آنلاین → transfer; else cash.
    The Didar account and the «not done» flag go into the note (the receipts are history: they do not touch DENTIK's accounts).
  - nothing is matched here: the server matches persons (by name) and products (by name) and skips what DENTIK already has.
"""
import sys, os, glob, json, re, collections
import openpyxl

MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']
FA_DIGITS = str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789')
Q = 'جدول اقلام فاکتور'


def s(v):
    return re.sub(r'\s+', ' ', str(v if v is not None else '')).strip()


def num(v):
    t = s(v).translate(FA_DIGITS).replace(',', '')
    try: return float(t) if t else 0.0
    except ValueError: return 0.0


def jdate(v):
    m = re.match(r'(\d{4})/(\d{1,2})/(\d{1,2})', s(v).translate(FA_DIGITS))
    if not m: return None
    y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
    if not (1 <= mo <= 12 and 1 <= d <= 31): return None
    return {'y': str(y), 'm': MONTHS[mo - 1], 'd': str(d), 'key': y * 10000 + mo * 100 + d}


def toman(v):
    return int(round(num(v) / 10))


def load(folder):
    out = {}
    for f in sorted(glob.glob(os.path.join(folder, '*.xlsx'))):
        if os.path.basename(f).startswith('._'): continue
        ws = openpyxl.load_workbook(f, read_only=True).worksheets[0]
        rows = list(ws.iter_rows(values_only=True))
        if not rows: continue
        H = [s(h) for h in rows[0]]
        recs = [dict(zip(H, r)) for r in rows[1:]]
        if Q + '(نام محصول)' in H: out['sales'] = recs
        elif 'مبلغ بستانکاری' in H: out['receipts'] = recs
    if 'sales' not in out or 'receipts' not in out: sys.exit('فایل فاکتورها یا دریافت‌ها پیدا نشد')
    return out


def group(recs):
    g = collections.OrderedDict()
    for r in recs: g.setdefault(s(r.get('شناسه')), []).append(r)
    return g


def main(src, dst):
    S = load(src)
    warnings, years = [], collections.defaultdict(lambda: collections.Counter())
    sales = []
    for gid, L in group(S['sales']).items():
        r = L[0]
        if s(r.get('وضعیت موجودیت مالی')) != 'تایید و شماره گذاری شده': continue
        dt = jdate(r.get('تاریخ صدور')) or jdate(r.get('تاریخ ایجاد'))
        if not dt: warnings.append('فاکتور بدون تاریخ: ' + s(r.get('شماره'))); continue
        items = []
        for x in L:
            name = s(x.get(Q + '(نام محصول)'))
            if name in ('', 'سایر'): name = s(x.get(Q + '(محصول)')) or name or 'سایر'
            qty = num(x.get(Q + '(مقدار)')) or 1
            price = num(x.get(Q + '(قیمت واحد)'))
            items.append({'name': name[:200], 'code': s(x.get(Q + '(کد محصول)')), 'qty': round(qty, 3),
                          'price': int(round(price / 10)), 'discount': int(round(num(x.get(Q + '(تخفیف)')) / 10))})
        final = toman(r.get('مبلغ نهایی'))
        lines = sum(i['price'] * i['qty'] - i['discount'] for i in items)
        extra = int(round(lines - final))
        if extra > 0 and lines > 0:   # invoice-level discount beyond the lines: spread by amount
            left = extra
            for n, i in enumerate(items):
                part = left if n == len(items) - 1 else int(round(extra * (i['price'] * i['qty'] - i['discount']) / lines))
                part = min(part, int(i['price'] * i['qty'] - i['discount'])); i['discount'] += part; left -= part
        elif extra < 0: warnings.append(f"فاکتور {s(r.get('شماره'))}: جمع ردیف‌ها از مبلغ نهایی کمتر است")
        sales.append({'ref': s(r.get('شماره')), 'gid': gid, 'date': dt, 'person': s(r.get('پروفایل مرتبط')),
                      'owner': s(r.get('مسئول')) or s(r.get('ایجاد توسط')), 'note': s(r.get('توضیحات')), 'total': final, 'items': items})
        years[dt['y']]['sales'] += 1; years[dt['y']]['sales_amount'] += final

    receipts = []
    for gid, L in group(S['receipts']).items():
        r = L[0]
        if s(r.get('وضعیت موجودیت مالی')) != 'تایید و شماره گذاری شده': continue
        dt = jdate(r.get('تاریخ انجام')) or jdate(r.get('تاریخ ایجاد'))
        if not dt: warnings.append('دریافت بدون تاریخ: ' + s(r.get('شماره'))); continue
        kind, how, acc = s(r.get('نوع')), s(r.get('نحوه انجام')), s(r.get('حساب عامل'))
        method = 'cheque' if kind == 'چکی' else 'card' if ('کارتخوان' in acc or how == 'پرداخت حضوری') else \
            'transfer' if how in ('واریز به حساب بانکی', 'کارت به کارت', 'پرداخت آنلاین', 'لینک پیام گستر پرداخت') or 'درگاه' in acc else 'cash'
        note = [x for x in (s(r.get('توضیحات')), s(r.get('توضیحات دریافت')), ('حساب در دیدار: ' + acc) if acc else '',
                            ('بانک: ' + s(r.get('نوع بانک'))) if s(r.get('نوع بانک')) else '', 'در دیدار انجام‌نشده' if s(r.get('انجام شده')) == 'False' else '',
                            'اعتباری' if kind == 'اعتباری' else '') if x]
        due = jdate(r.get('تاریخ سررسید')) if method == 'cheque' else None
        amount = toman(r.get('مبلغ نهایی')) or toman(r.get('مبلغ بستانکاری'))
        receipts.append({'ref': s(r.get('شماره')), 'gid': gid, 'date': dt, 'person': s(r.get('پروفایل مرتبط')), 'amount': amount,
                         'method': method, 'cheque_no': s(r.get('شماره چک'))[:40], 'due': due,
                         'ref_no': (s(r.get('کد رهگیری')) or s(r.get('شماره پیگیری')))[:60], 'note': '\n'.join(note)})
        years[dt['y']]['receipts'] += 1; years[dt['y']]['receipts_amount'] += amount

    os.makedirs(dst, exist_ok=True)
    meta = {'source': 'didar', 'years': {y: dict(c) for y, c in sorted(years.items())}, 'warnings': warnings,
            'counts': {'sales': len(sales), 'receipts': len(receipts)}}
    for k, v in (('meta', meta), ('sales', sales), ('receipts', receipts)):
        with open(os.path.join(dst, k + '.json'), 'w', encoding='utf-8') as f: json.dump(v, f, ensure_ascii=False)
    print(json.dumps(meta, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
