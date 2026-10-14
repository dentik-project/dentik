import sys; sys.path.insert(0, sys.argv[1])
import catalog as cat2
cat2.checks()
q = lambda s: "'" + str(s).replace("\\", "\\\\").replace("'", "''") + "'"
def has(k): return f"EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id={q(k)} AND p.allowed=1)"
NOTABS = "NOT " + has('@tabs')
def atom(a):
    a = a.strip()
    if a == 'ALL': return '1=1'
    if a.startswith('@'): return f"({NOTABS} OR {has(a)})"
    return has(a)
def cond(rule): return ' OR '.join('(' + ' AND '.join(atom(x) for x in term.split('&')) + ')' for term in rule.split('|'))
out = ["""-- دسترسی‌های تازه (بازطراحی): هر بخش فقط یک بار، با فعالیت‌هایش (مشاهده/تیم/همه/ثبت/ویرایش/حذف/چاپ/PDF/اکسل/ورود اکسل و فعالیت‌های ویژه).
-- کلید: <بخش>.<فعالیت> — scheme=2. تیک هر نقش از روی دسترسی مؤثر فعلی‌اش پر می‌شود (دسترسی‌های قدیمی پاک نمی‌شوند).
-- ساخته‌شده از فهرست واحد بخش‌ها؛ دستی ویرایش نشود.
ALTER TABLE app_permissions ADD COLUMN IF NOT EXISTS scheme TINYINT NULL;
ALTER TABLE app_permissions ADD COLUMN IF NOT EXISTS note VARCHAR(255) NULL;
"""]
rows = cat2.all_keys()
vals = ',\n'.join(f"({q(k)}, {q(l)}, {q(g)}, {go}, {so}, {q(p) if p else 'NULL'}, 'deny', 2, {q(n) if n else 'NULL'})" for k, l, g, go, so, p, n in rows)
out.append("INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES\n" + vals + ";\n")
out.append("-- @allow-update (کلیدهای ویجت داشبورد که از قبل بودند جزو ساختار تازه می‌شوند؛ و اصلاح عنوان خراب «تأیید و قفل اسناد»)")
dash = [f"dash.{k}" for k, _ in cat2.M[0][1][0]['specials']]
out.append(f"UPDATE app_permissions SET scheme=2, parent_key='dash', grp='داشبورد', grp_order=1 WHERE perm_key IN ({', '.join(q(k) for k in dash)});")
out.append("UPDATE app_permissions SET label='تأیید و قفل اسناد (و باز کردن قفل)' WHERE perm_key='finance__lock';\n")
out.append("-- تیک‌های هر نقش از روی دسترسی فعلی (مدیر سیستم همه را دارد و ردیف نمی‌خواهد)")
n = 0
for mt, ents in cat2.M:
    for e in ents:
        for a, rule in e['map'].items():
            k = f"{e['key']}.{a}"
            if k.startswith('dash.') and a != 'view': continue
            out.append(f"INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, {q(k)}, 1 FROM roles r WHERE r.id<>'admin' AND ({cond(rule)});")
            n += 1
open(sys.argv[2], 'w', encoding='utf8').write('\n'.join(out) + '\n')
print(len(rows), 'registry rows,', n, 'mapping statements')
