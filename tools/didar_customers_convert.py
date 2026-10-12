#!/usr/bin/env python3
"""Didar customers (Excel export of «مشتری» profiles) -> JSON for Settings › Database › «تکمیل اطلاعات مشتریان از دیدار».

usage: python3 -I tools/didar_customers_convert.py <customers.xlsx> <folder with the invoice and receipt *.xlsx> <out folder>
Writes meta.json and customers.json; the out folder is public_html/database/import/didar_customers/ on the server.

Each customer: Didar customer number («شماره مشتری», e.g. 100-12597), name, mobile, birth date, national id (also «کدملی: …» in the
description), address, city / province, postal code, phone, «نحوه آشنایی», gender, company, email, «تاریخ مشتری شدن», sales owner and notes.
links: Didar invoice / receipt number -> [customer number, the person's name on the document] (from «(مشتری) - 100-xxxxx» in the document title), so that the server can put
each imported Didar document on exactly that customer instead of a namesake.
"""
import sys, os, glob, json, re, collections
import openpyxl

MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']
FA_DIGITS = str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789')


def s(v):
    return re.sub(r'\s+', ' ', str(v if v is not None else '')).strip()


def digits(v):
    return re.sub(r'\D', '', s(v).translate(FA_DIGITS))


def mobile(v):
    d = digits(v)
    if d.startswith('98') and len(d) == 12: d = '0' + d[2:]
    if len(d) == 10 and d.startswith('9'): d = '0' + d
    return d if 10 <= len(d) <= 15 else ''


def jdate(v):
    m = re.match(r'(\d{4})/(\d{1,2})/(\d{1,2})', s(v).translate(FA_DIGITS))
    if not m: return None
    y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
    if not (1300 <= y <= 1450 and 1 <= mo <= 12 and 1 <= d <= 31): return None
    return {'y': str(y), 'm': MONTHS[mo - 1], 'd': str(d)}


def rows(f):
    R = list(openpyxl.load_workbook(f, read_only=True).worksheets[0].iter_rows(values_only=True))
    H = [s(h) for h in R[0]]
    return [dict(zip(H, r)) for r in R[1:]], H


def main(cust_file, docs_folder, dst):
    C, H = rows(cust_file)
    if 'شماره مشتری' not in H: sys.exit('فایل مشتریان دیدار نیست (ستون «شماره مشتری» ندارد)')
    out, counts = [], collections.Counter()
    for r in C:
        code = s(r.get('شماره مشتری'))
        name = s(r.get('عنوان')) or s(r.get('شهرت'))
        desc = s(r.get('توضیحات'))
        nid = digits(r.get('کد ملی'))
        if not nid:
            m = re.search(r'کد\s*ملی\s*[:：]?\s*([0-9۰-۹]{8,10})', desc)
            if m: nid = digits(m.group(1))
        mob = mobile(r.get('موبایل پیش فرض')) or mobile(r.get('موبایل ها(شماره تلفن)'))
        phone = mobile(r.get('تلفن پیش فرض'))
        birth = jdate(r.get('تاریخ تولد/ثبت'))
        extra = [x for x in (('تلفن: ' + phone) if phone and phone != mob else '',
                             ('کد پستی: ' + digits(r.get('کدپستی پیش فرض'))) if digits(r.get('کدپستی پیش فرض')) else '',
                             ('ایمیل: ' + s(r.get('ایمیل پیش فرض'))) if s(r.get('ایمیل پیش فرض')) else '',
                             ('جنسیت: ' + s(r.get('جنسیت'))) if s(r.get('جنسیت')) else '',
                             ('توضیح موبایل: ' + s(r.get('موبایل ها(توضیحات)'))) if s(r.get('موبایل ها(توضیحات)')) else '',
                             desc) if x]
        out.append({'code': code, 'name': name[:150], 'mobile': mob, 'national_id': nid[:20], 'birth': birth,
                    'address': s(r.get('آدرس کامل پیش فرض')) or s(r.get('آدرس پیش فرض')),
                    'city': s(r.get('شهر پیش فرض')) or s(r.get('استان پیش فرض')), 'channel': s(r.get('نحوه آشنایی')),
                    'company': s(r.get('شرکت')), 'since': jdate(r.get('تاریخ مشتری شدن')), 'owner': s(r.get('مسئول فروش')),
                    'note': '\n'.join(extra)})
        for k, v in (('birth', birth), ('national_id', nid), ('mobile', mob), ('address', out[-1]['address']), ('channel', out[-1]['channel'])):
            if v: counts[k] += 1
    links = {'sales': {}, 'receipts': {}}
    for f in sorted(glob.glob(os.path.join(docs_folder, '*.xlsx'))):
        if os.path.basename(f).startswith('._'): continue
        R, H = rows(f)
        kind = 'sales' if 'جدول اقلام فاکتور(نام محصول)' in H else 'receipts' if 'مبلغ بستانکاری' in H else None
        if not kind: continue
        for r in R:
            for col in ('عنوان', 'موجودیت پدر'):
                m = re.search(r'\(مشتری\) - (\d+-\d+)', s(r.get(col)))
                if m and s(r.get('شماره')): links[kind][s(r.get('شماره'))] = [m.group(1), s(r.get('پروفایل مرتبط'))]; break
    os.makedirs(dst, exist_ok=True)
    meta = {'customers': len(out), 'filled': dict(counts), 'links': {k: len(v) for k, v in links.items()}}
    with open(os.path.join(dst, 'customers.json'), 'w', encoding='utf-8') as f: json.dump({'customers': out, 'links': links}, f, ensure_ascii=False)
    with open(os.path.join(dst, 'meta.json'), 'w', encoding='utf-8') as f: json.dump(meta, f, ensure_ascii=False)
    print(json.dumps(meta, ensure_ascii=False))


if __name__ == '__main__':
    if len(sys.argv) != 4: sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2], sys.argv[3])
