#!/usr/bin/env python3
"""Old accounting software (Excel export) -> one JSON file for Settings › Database › «ورود اطلاعات نرم‌افزار قبلی».

usage: python3 -I tools/legacy_convert.py <folder with the *.xlsx export> <out.json>

Nothing is summarised or merged: every voucher line, invoice, invoice line, person and product of the export is written as is.
Amounts: the old software is in rial, DENTIK in toman. A rial amount that is not a multiple of 10 cannot be stored in toman,
so voucher lines are rounded per account with carry (an account's balance at any date = its exact balance ÷ 10, rounded)
and each voucher stays balanced; the exact rial amount of every voucher line is kept next to it (debit_rial / credit_rial).
"""
import sys, os, glob, json, re, itertools, collections
import openpyxl

MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']
FA_DIGITS = str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789')


def load(folder):
    out = {}
    for f in sorted(glob.glob(os.path.join(folder, '*.xlsx'))):
        key = re.sub(r'_\d{4}_\d+_\d+', '', os.path.basename(f)).replace('.xlsx', '')
        wb = openpyxl.load_workbook(f, read_only=True, data_only=True)
        for ws in wb.worksheets:
            rows = [r for r in ws.iter_rows(values_only=True) if any(v not in (None, '') for v in r)]
            out[key + '/' + ws.title] = [list(r) for r in rows[1:]]
    return out


def s(v):
    """text cell: '-' means empty"""
    if v is None: return ''
    v = re.sub(r'\s+', ' ', str(v)).strip()
    return '' if v == '-' else v


def rial(v):
    v = s(v)
    if v == '': return 0
    x = float(v)
    if x != int(x): raise ValueError('rial amount with decimals: %r' % v)
    return int(x)


def qty(v):
    v = s(v)
    return float(v) if v else 0.0


def toman(r):
    """rial -> toman, half away from zero"""
    return (r + 5) // 10 if r >= 0 else -((-r + 5) // 10)


def ceil_toman(r):
    return -((-r) // 10)


def pdate(v):
    y, m, d = s(v).translate(FA_DIGITS).split('/')
    return {'y': str(int(y)), 'm': MONTHS[int(m) - 1], 'd': str(int(d)), 'key': int(y) * 10000 + int(m) * 100 + int(d)}


def mobile(*vals):
    for v in vals:
        x = re.sub(r'\D', '', s(v).translate(FA_DIGITS))
        if x.startswith('0098'): x = '0' + x[4:]
        elif x.startswith('98') and len(x) == 12: x = '0' + x[2:]
        elif x.startswith('9') and len(x) == 10: x = '0' + x
        if x: return x
    return ''


# ---------- chart of accounts: old account (as written on voucher lines) -> DENTIK account ----------
# sys = DENTIK's own system account (same meaning; DENTIK's naming is used so later entries land on the same account)
# otherwise a new معین (fin_categories row) with the old name, under the right حساب کل.
SYS = {
    'بانک': ('1110', 'موجودی نقد و بانک', 'fa'), 'صندوق': ('1110', 'موجودی نقد و بانک', 'fa'), 'تنخواه گردان': ('1110', 'موجودی نقد و بانک', 'fa'),
    'حساب های دریافتنی': ('1130', 'حساب‌های دریافتنی', 'person'),
    'حساب های پرداختنی': ('2110', 'حساب‌های پرداختنی', 'person'),
    'حقوق و دستمزد پرداختنی': ('2130', 'حقوق پرداختنی', 'person'),
    'مالیات بر ارزش افزوده فروش': ('2310', 'مالیات بر ارزش افزودهٔ فروش', None),
    'فروش کالا': ('4110', 'فروش', 'product'),
    'سایر درآمد ها': ('4900', 'سایر درآمدها', None),
}
# new معین accounts: old name -> (code, type, detail)
NEW = {
    'مغایرت بانکی': ('1115', 'balance', None),
    'اسناد دریافتنی': ('1120', 'balance', 'person'),
    'اثاثیه اداری': ('1210', 'balance', None), 'نرم افزارها': ('1220', 'balance', None), 'سپرده های بلندمدت': ('1230', 'balance', None),
    'اسناد پرداختنی': ('2120', 'balance', 'fa'),
    'جاری شرکا': ('2140', 'balance', 'person'), 'حق بیمه پرداختنی': ('2150', 'balance', None), 'اداره دارایی': ('2160', 'balance', None),
    'سایر پیش دریافت ها': ('2170', 'balance', None),
    'سود یا زیان انباشته (سنواتی)': ('3130', 'balance', None),
    'درآمد حاصل از فروش خدمات': ('4120', 'income', 'product'), 'درآمد اضافه کالا': ('4130', 'income', None), 'درآمد حمل کالا': ('4140', 'income', None),
    'درآمد سود سپرده ها': ('4920', 'income', None),
    'خرید کالا': ('5150', 'expense', 'product'), 'برگشت از خرید': ('5160', 'expense', 'product'),
    # هزینه‌های عملیاتی (old 7001 / 7003 / 7005 / 7006)
    'خرید خدمات': ('6113', 'expense', 'product'), 'برگشت از فروش خدمات': ('6114', 'expense', 'product'), 'هزینه حمل کالا': ('6115', 'expense', None),
    'تعمیر و نگهداری اموال و اثاثیه': ('6116', 'expense', None), 'هزینه اجاره محل': ('6117', 'expense', None), 'شارژ محل': ('6118', 'expense', None),
    'هزینه اجاره': ('6119', 'expense', None), 'هزینه ملزومات مصرفی': ('6121', 'expense', None), 'بیمه دارایی های ثابت': ('6122', 'expense', None),
    'هزینه آب و برق و گاز و تلفن': ('6123', 'expense', None), 'هزینه پذیرایی و آبدارخانه': ('6124', 'expense', None), 'هزینه کلی': ('6125', 'expense', None),
    'هزینه ضایعات': ('6126', 'expense', None), 'خرید قطعات': ('6127', 'expense', None), 'خرید خدمات فنی': ('6128', 'expense', None),
    'هزینه خیریه': ('6129', 'expense', None), 'هزینه تعمیر و نگهداری ساختمان': ('6131', 'expense', None),
    'هزینه آگهی و تبلیغات': ('6132', 'expense', None), 'هزینه بازاریابی و پورسانت': ('6133', 'expense', None),
    'سایر هزینه های توزیع و فروش': ('6134', 'expense', None), 'هزینه پاداش فروش': ('6135', 'expense', 'person'),
    'حقوق پایه': ('6136', 'expense', None), 'اضافه کار': ('6137', 'expense', None), 'فوق العاده مسکن و خاروبار': ('6138', 'expense', None),
    'عیدی و پاداش': ('6139', 'expense', None), 'بازخرید سنوات خدمت کارکنان': ('6141', 'expense', None), 'بیمه سهم کارفرما': ('6142', 'expense', None),
    'بیمه بیکاری': ('6143', 'expense', None), 'حقوق مزایای متفرقه': ('6144', 'expense', None), 'هزینه حقوق دورکاری': ('6145', 'expense', 'person'),
    'سفر و ماموریت': ('6146', 'expense', None), 'ایاب و ذهاب': ('6147', 'expense', None), 'سایر هزینه های کارکنان': ('6148', 'expense', None),
    'هزینه های آموزش': ('6149', 'expense', 'person'),
    # هزینه‌های استهلاک و غیرعملیاتی (old 7002 / 7004)
    'هزینه استهلاک ساختمان': ('6910', 'expense', None), 'هزینه استهلاک وسائط نقلیه': ('6911', 'expense', None), 'هزینه استهلاک اثاثیه': ('6912', 'expense', None),
    'هزینه مطالبات سوخت شده': ('6913', 'expense', None), 'سود و کارمزد وامها': ('6914', 'expense', None), 'کارمزد خدمات بانکی': ('6915', 'expense', None),
    'هزینه های حقوقی': ('6916', 'expense', None),
}
CASH = ('بانک', 'صندوق', 'تنخواه گردان')


def account_of(name):
    if name in SYS:
        c, n, det = SYS[name]; return {'code': c, 'name': n, 'det': det, 'sys': True}
    if name in NEW:
        c, t, det = NEW[name]; return {'code': c, 'name': name, 'det': det, 'sys': False, 'type': t}
    raise KeyError('account not mapped: ' + name)


def round_lines(journals):
    """rial -> whole toman for every voucher line so that every voucher keeps its own balance exactly and every account
    (account + person / bank) ends within one toman of its exact balance: each line is its amount ÷ 10 rounded down or up,
    chosen by a max-flow over vouchers × accounts (matrix rounding; such a choice always exists)."""
    lines = [(j, x) for j in journals for x in j['lines']]
    floor_of = lambda v: v // 10                       # v in rial, signed; floor in toman
    acc_exact, acc_floor, doc_floor = collections.defaultdict(int), collections.defaultdict(int), collections.defaultdict(int)
    frac = []                                          # lines whose amount is not a whole toman: may go up by one
    for j, x in lines:
        v = x['debit_rial'] - x['credit_rial']; f = floor_of(v)
        x['_v'] = f; acc_exact[x['_key']] += v; acc_floor[x['_key']] += f; doc_floor[j['code']] += f
        if v % 10: frac.append((j['code'], x))
    # ceils needed: per voucher exactly (its exact sum is a whole toman), per account between floor and ceil of its exact sum
    need_doc = {d: sum(x['debit_rial'] - x['credit_rial'] for x in j['lines']) // 10 - doc_floor[d] for j in journals for d in [j['code']]}
    lo = {k: acc_exact[k] // 10 - acc_floor[k] for k in acc_exact}
    hi = {k: -((-acc_exact[k]) // 10) - acc_floor[k] for k in acc_exact}
    # banks, cash and persons: their nearest toman exactly (the rest of the accounts take the other way when needed)
    for k in acc_exact:
        if k[1] is not None: lo[k] = hi[k] = toman(acc_exact[k]) - acc_floor[k]
    # circulation with lower bounds: s -> doc [need, need], doc -> acc [0, 1] per line, acc -> t [lo, hi], t -> s [0, inf]
    G = collections.defaultdict(dict); E = []
    def add(u, v, c):
        G[u][v] = G[u].get(v, 0) + c; G[v].setdefault(u, 0)
    excess = collections.defaultdict(int)
    def edge(u, v, l, c):
        if c - l: add(u, v, c - l)
        excess[v] += l; excess[u] -= l
    for d, n in need_doc.items():
        if n: edge('s', ('d', d), n, n)
    for d, x in frac: add(('d', d), ('a', x['_key']), 1); E.append((d, x))
    for k in acc_exact:
        if hi[k] > 0 or lo[k] > 0: edge(('a', k), 't', lo[k], hi[k])
    add('t', 's', 10 ** 9)
    for v, e in list(excess.items()):
        if e > 0: add('S', v, e)
        elif e < 0: add(v, 'T', -e)
    need = sum(e for e in excess.values() if e > 0)
    def augment():
        prev = {'S': None}; dq = collections.deque(['S'])
        while dq:
            u = dq.popleft()
            for v, c in G[u].items():
                if c > 0 and v not in prev: prev[v] = u; dq.append(v)
            if 'T' in prev: break
        if 'T' not in prev: return 0
        v = 'T'
        while prev[v] is not None: u = prev[v]; G[u][v] -= 1; G[v][u] += 1; v = u
        return 1
    flow = 0
    while flow < need and augment(): flow += 1
    if flow != need: raise ValueError('rounding: no solution (%s of %s)' % (flow, need))
    for d, x in E:
        if G[('a', x['_key'])].get(('d', d), 0) > 0 and G[('d', d)][('a', x['_key'])] == 0: x['_v'] += 1
    # two fractional lines of the same voucher on the same account share one edge of capacity 2: give the ups out by count
    pair = collections.Counter((d, x['_key']) for d, x in E)
    for (d, k), n in pair.items():
        if n > 1:
            ups = G[('a', k)].get(('d', d), 0)
            L = [x for dd, x in E if dd == d and x['_key'] == k]
            for x in L: x['_v'] = floor_of(x['debit_rial'] - x['credit_rial'])
            for x in L[:ups]: x['_v'] += 1
    for j, x in lines:
        v = x.pop('_v'); x.pop('_key'); x['debit'] = v if v > 0 else 0; x['credit'] = -v if v < 0 else 0


def main(folder, out_path):
    d = load(folder)
    warn = []

    # ---- treasury accounts ----
    fin_accounts = []
    for key, kind in [('financials/financial', 'bank'), ('financials (2)/financial', 'cash'), ('financials (1)/financial', 'petty')]:
        for r in d.get(key, []):
            fin_accounts.append({'code': s(r[0]), 'name': s(r[1]), 'kind': kind, 'account_no': s(r[3]), 'card': s(r[4]), 'sheba': s(r[5]),
                                 'balance_rial': rial(r[6]), 'note': s(r[7])})
    names = collections.Counter(a['name'] for a in fin_accounts)
    for a in fin_accounts:   # two accounts with the same title: the code tells them apart
        if names[a['name']] > 1: a['name'] = '%s (%s)' % (a['name'], a['code'])
    FA = {a['code']: a for a in fin_accounts}

    # ---- persons ----
    persons, pby_name = [], {}
    for key, ptype in [('customers/persons', None), ('providers/persons', 'supplier'), ('personnels/persons', 'employee')]:
        for r in d.get(key, []):
            name = s(r[3]) or (s(r[1]) + ' ' + s(r[2])).strip()
            note = ' · '.join('%s: %s' % (lbl, s(r[i])) for lbl, i in [('عنوان', 4), ('توضیحات', 7), ('شرکت', 8), ('کد اقتصادی', 10), ('شماره ثبت', 11),
                                                                         ('استان', 13), ('کد پستی', 16), ('تلفن', 17), ('ایمیل', 19), ('فکس', 20), ('اعتبار مالی', 21)] if s(r[i]))
            p = {'code': s(r[0]), 'name': name, 'type': ptype, 'phone': mobile(r[18], r[17]), 'city': s(r[14]), 'address': s(r[15]),
                 'national_id': s(r[9]).translate(FA_DIGITS), 'note': note, 'active': s(r[6]) != '-'}
            persons.append(p)
            if name in pby_name: warn.append('نام تکراری شخص: ' + name)
            pby_name[name] = p
    P = {p['code']: p for p in persons}

    # ---- products ----
    products, prby_name = [], {}
    for key in ['products/products', 'services/products']:
        for r in d.get(key, []):
            cat = s(r[16]); cat = cat.split('>')[-1] if cat else ''
            p = {'code': s(r[1]), 'name': s(r[2]), 'is_stock': s(r[3]) == 'کالا', 'category': cat or 'کالا', 'unit': s(r[6]),
                 'item_code': s(r[4]), 'barcode': s(r[5]), 'price': toman(rial(r[9])), 'buy_price_rial': rial(r[11]),
                 'min_stock': qty(r[18]) if s(r[18]) else None, 'lead_days': int(qty(r[19])) if s(r[19]) else None, 'min_order': qty(r[20]) if s(r[20]) else None,
                 'stock_acct': qty(r[21]), 'stock_wh': qty(r[22]), 'active': s(r[15]) != '-', 'note': s(r[17])}
            products.append(p); prby_name[p['name']] = p

    def prod_code(name):
        n = s(name)
        if n in prby_name: return prby_name[n]['code']
        m = re.match(r'^(.*)-(\d{4})$', n)          # «نام-کد» in warehouse notes
        if m and m.group(1) in prby_name: return prby_name[m.group(1)]['code']
        raise KeyError('product not found: ' + n)

    # ---- invoices (sales / purchases / purchase returns) ----
    def invoices(key, doc_type, is_sale):
        F, I = d.get(key + '/factors', []), d.get(key + '/factorItems', [])
        items = collections.defaultdict(list)
        for r in I: items[s(r[0])].append(r)
        by_code = collections.defaultdict(list)
        for r in F: by_code[s(r[0])].append(r)
        out = []
        for code, heads in by_code.items():
            lines = items.get(code, [])
            groups = [lines] if len(heads) == 1 else split_lines(heads, lines, code)
            for h, L in zip(heads, groups):
                out.append(invoice(h, L, doc_type, is_sale))
        return out

    def split_lines(heads, lines, code):
        """two invoices with the same number: share the lines so each invoice's lines add up to its own total"""
        tot = [rial(h[5]) for h in heads]
        n = len(lines)
        for mask in itertools.product(range(len(heads)), repeat=n):
            sums = [0] * len(heads)
            for i, g in enumerate(mask): sums[g] += rial(lines[i][8])
            if sums == tot:
                return [[lines[i] for i in range(n) if mask[i] == g] for g in range(len(heads))]
        raise ValueError('cannot split lines of invoice ' + code)

    rate_by_doc = {}

    def invoice(h, L, doc_type, is_sale):
        dt = pdate(h[1]); person = s(h[3])
        if person not in pby_name: raise KeyError('invoice person not found: ' + person)
        cur = s(h[6]); rate = 1
        if cur != 'ریال':
            rate = rate_by_doc.get(s(h[0]))
            if not rate: raise ValueError('no rial rate for invoice %s (%s)' % (s(h[0]), cur))
        lines = []
        for r in L:
            unit, disc, tax, total, q = rial(r[5]) * rate, rial(r[6]) * rate, rial(r[7]) * rate, rial(r[8]) * rate, qty(r[4])
            if q != int(q): raise ValueError('fractional qty')
            q = int(q)
            # unit price in whole toman (rounded up); the difference goes to the line discount so the line total stays the old one
            price = ceil_toman(unit)
            disc_t = (price * abs(q) * 10 - abs(q) * unit + disc) / 10.0
            lines.append({'product': prod_code(r[1]), 'name': s(r[1]), 'desc': s(r[2]), 'qty': q, 'price': price,
                          'discount': round(disc_t, 2), 'tax': round(tax / 10.0, 2), 'total_rial': total})
        items_rial = sum(x['total_rial'] for x in lines)
        if not s(h[0]).isdigit(): warn.append('فاکتور %s تاریخ %s (%s) در نرم‌افزار قبلی شمارهٔ معتبر ندارد؛ بدون شماره منتقل شد' % (s(h[0]), s(h[1]), person))
        return {'code': s(h[0]), 'no': int(s(h[0])) if s(h[0]).isdigit() else None, 'date': dt, 'person': pby_name[person]['code'], 'mobile': mobile(h[4]), 'doc_type': doc_type,
                'total_rial': rial(h[5]) * rate, 'paid_rial': rial(h[7]),   # «دریافت شده» is in rial even on a foreign-currency invoice
                'due': pdate(h[9]) if s(h[9]) else None, 'status': s(h[10]),
                'wh_status': s(h[11]), 'seller': s(h[14]), 'currency': cur, 'currency_total': rial(h[5]) if rate != 1 else None,
                'extra_rial': rial(h[5]) * rate - items_rial, 'lines': lines}

    # ---- vouchers ----
    A = d['accountings/accountings']; I = d['accountings/accountingItems']
    lines_of = collections.defaultdict(list)
    for r in I: lines_of[r[0]].append(r)
    # rial rate of a foreign-currency purchase = its voucher's rial / currency amount
    for r in d.get('buys/factors', []):
        if s(r[6]) != 'ریال':
            code = s(r[0]); doc = next(a for a in A if re.search(r'خرید\s*#\s*0*' + str(int(code)) + r'\b', s(a[2])))
            L = lines_of[doc[0]]; rial_amt = sum(rial(x[4]) for x in L if s(x[1]) == 'حساب های پرداختنی'); cur_amt = sum(qty(x[6]) for x in L if s(x[1]) == 'حساب های پرداختنی')
            rate_by_doc[code] = int(round(rial_amt / cur_amt))
            if rate_by_doc[code] * cur_amt != rial_amt: raise ValueError('rate not exact for ' + code)

    sales = invoices('sales', 'invoice', True) + invoices('saleReturns', 'return', True)
    purchases = invoices('buys', 'invoice', False) + invoices('buyReturns', 'return', False)
    purchase_extra = {p['code']: p['extra_rial'] for p in purchases if p['extra_rial']}

    journals = []
    for a in sorted(A, key=lambda x: (pdate(x[1])['key'], int(x[0]))):
        dt = pdate(a[1]); out_lines = []
        for r in lines_of[a[0]]:
            old = s(r[1]); acc = account_of(old); det = s(r[2]); sub = None; pcode = facode = prcode = None
            m = re.match(r'^(.*) - (\d+)$', det)
            if acc['det'] == 'fa' and not m: raise ValueError('treasury detail missing on %s: %s' % (a[0], r))
            if not m: pass                                   # e.g. «جاری شرکا» without a person: one account for all
            elif acc['det'] == 'fa':
                facode = m.group(2)
                if facode not in FA: raise KeyError('treasury account %s not in export' % facode)
                sub = 'fa' + facode
            elif acc['det'] == 'person':
                pcode = m.group(2)
                if pcode not in P: raise KeyError('person %s not in export' % pcode)
                sub = 'p' + pcode
            elif acc['det'] == 'product':
                prcode = m.group(2)
            dr, cr = rial(r[3]), rial(r[4])
            out_lines.append({'acc': acc['code'], 'acc_name': acc['name'], 'old_acc': old, 'person': pcode, 'fa': facode, 'product': prcode,
                              'detail': det if not (pcode or facode) else '', 'debit_rial': dr, 'credit_rial': cr,
                              'cur': s(r[5]) if s(r[5]) != 'ریال' else '', 'cur_amount': qty(r[6]) if s(r[5]) != 'ریال' else None, '_key': (old, sub)})
        exact = sum(x['debit_rial'] - x['credit_rial'] for x in out_lines)
        journals.append({'code': int(a[0]), 'date': dt, 'desc': s(a[2]), 'amount_rial': rial(a[3]), 'project': s(a[4]), 'lines': out_lines})
        if exact: warn.append('سند %s نرم‌افزار قبلی تراز نیست (بدهکار − بستانکار = %s ریال)؛ همان‌طور منتقل شد' % (a[0], format(exact, ',')))
    round_lines(journals)

    # ---- treasury movements, from the cash lines of each voucher (so every account's balance is the ledger's) ----
    txns = []
    for j in journals:
        cash = [x for x in j['lines'] if x['old_acc'] in CASH]
        if not cash: continue
        other = [x for x in j['lines'] if x['old_acc'] not in CASH]
        D = [[x['fa'], x['debit']] for x in cash if x['debit']]; C = [[x['fa'], x['credit']] for x in cash if x['credit']]
        D.sort(key=lambda z: -z[1]); C.sort(key=lambda z: -z[1])
        base = {'journal': j['code'], 'date': j['date'], 'note': j['desc']}
        for dd in D:
            for cc in C:
                if dd[1] and cc[1] and dd[0] != cc[0]:
                    amt = min(dd[1], cc[1]); txns.append(dict(base, kind='transfer', fa=cc[0], to_fa=dd[0], amount=amt)); dd[1] -= amt; cc[1] -= amt
        persons_in = sorted({x['person'] for x in other if x['person']})
        cats = sorted([x for x in other if not x['person'] and x['acc'] not in ('1110',)], key=lambda x: -(x['debit'] + x['credit']))
        cat = cats[0]['acc'] if cats else None
        cat_name = cats[0]['acc_name'] if cats else None
        for fa, amt in D:
            if amt: txns.append(dict(base, kind='receipt', fa=fa, amount=amt, person=persons_in[0] if len(persons_in) == 1 else None, cat=cat, cat_name=cat_name))
        for fa, amt in C:
            if amt: txns.append(dict(base, kind='payment', fa=fa, amount=amt, person=persons_in[0] if len(persons_in) == 1 else None, cat=cat, cat_name=cat_name))

    # ---- stock: the old «accounting» stock (purchases − sales) misses the stock that was there before the first invoice;
    #      one opening document per product at the first day brings DENTIK's quantity to the warehouse stock of the export ----
    mv = collections.defaultdict(float)
    for p in purchases:
        for x in p['lines']: mv[x['product']] += x['qty'] if p['doc_type'] == 'invoice' else -x['qty']
    for sl in sales:
        for x in sl['lines']: mv[x['product']] -= x['qty'] if sl['doc_type'] == 'invoice' else -x['qty']
    first_key = min([j['date']['key'] for j in journals] + [p['date']['key'] for p in purchases] + [x['date']['key'] for x in sales])
    first = pdate('%d/%02d/%02d' % (first_key // 10000, first_key // 100 % 100, first_key % 100))
    last_cost = {}
    for p in sorted(purchases, key=lambda z: z['date']['key']):
        for x in p['lines']:
            if x['qty'] and p['doc_type'] == 'invoice': last_cost[x['product']] = round((x['qty'] * x['price'] - x['discount']) / x['qty'])
    stock_open = []
    for pr in products:
        if not pr['is_stock']: continue
        diff = pr['stock_wh'] - mv.get(pr['code'], 0)
        if abs(diff) > 1e-9:
            cost = toman(pr['buy_price_rial']) or last_cost.get(pr['code'], 0)
            stock_open.append({'product': pr['code'], 'qty': diff, 'unit_cost': cost, 'date': first})
        pr['open_cost'] = toman(pr['buy_price_rial']) or last_cost.get(pr['code'], 0)

    # ---- check totals against the export before writing ----
    def tot(L, k): return sum(x[k] for x in L)
    exact = collections.defaultdict(int)
    for r in I: exact[(s(r[1]))] += rial(r[3]) - rial(r[4])
    for fa in fin_accounts:
        bal = sum(x['debit'] - x['credit'] for j in journals for x in j['lines'] if x['fa'] == fa['code'] and x['old_acc'] in CASH)
        tx = sum(t['amount'] * (1 if (t['kind'] == 'receipt' or (t['kind'] == 'transfer' and t['to_fa'] == fa['code'])) else -1)
                 for t in txns if t.get('to_fa') == fa['code'] or t['fa'] == fa['code'])
        if abs(bal * 10 - fa['balance_rial']) >= 10 or tx != bal:   # within one toman of the exact rial balance
            raise ValueError('treasury %s: export %s, vouchers %s, movements %s' % (fa['code'], fa['balance_rial'], bal, tx))
    report = {
        'vouchers': len(journals), 'voucher_lines': sum(len(j['lines']) for j in journals),
        'debit_rial': sum(tot(j['lines'], 'debit_rial') for j in journals), 'credit_rial': sum(tot(j['lines'], 'credit_rial') for j in journals),
        'debit_toman': sum(tot(j['lines'], 'debit') for j in journals), 'credit_toman': sum(tot(j['lines'], 'credit') for j in journals),
        'lines_not_multiple_of_10': sum(1 for j in journals for x in j['lines'] if (x['debit_rial'] + x['credit_rial']) % 10),
        'persons': len(persons), 'products': len(products), 'sales': len(sales), 'sale_lines': sum(len(x['lines']) for x in sales),
        'sales_rial': tot(sales, 'total_rial'), 'purchases': len(purchases), 'purchase_lines': sum(len(x['lines']) for x in purchases),
        'purchases_rial': tot(purchases, 'total_rial'), 'treasury_accounts': len(fin_accounts), 'treasury_movements': len(txns),
        'stock_opening_lines': len(stock_open), 'years': dict(collections.Counter(str(j['date']['key'] // 10000) for j in journals)),
    }
    data = {'source': 'old-software export', 'export_date': '1405/07/18', 'report': report, 'warnings': warn,
            'accounts': [dict(code=v[0], name=k, type=v[1]) for k, v in NEW.items()], 'fin_accounts': fin_accounts, 'persons': persons,
            'products': products, 'sales': sales, 'purchases': purchases, 'purchase_extra_account': '6115', 'journals': journals, 'txns': txns,
            'stock_open': stock_open, 'stock_date': first}
    with open(out_path, 'w', encoding='utf-8') as fh: json.dump(data, fh, ensure_ascii=False, separators=(',', ':'))
    print(json.dumps(report, ensure_ascii=False, indent=1)); print('\n'.join(warn))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
