/* ======================= تأمین › بانک تأمین‌کنندگان (0026) =======================
   همهٔ تأمین‌کننده‌ها (اشخاص از نوع «تأمین‌کننده») با اطلاعات کامل‌شان علاوه بر پروندهٔ پایهٔ شخص: برندها، دسته‌های کالا، رابط، حساب بانکی،
   شرایط پرداخت، زمان تحویل، حداقل سفارش، امتیاز و …؛ و خلاصهٔ خرید از هر کدام. */
let SUPP = { loaded:false, loading:false, map:{} };
function suppliersEnsure(){
  if(!SUPP.loaded && !SUPP.loading){ SUPP.loading = true;
    api('supplier_profiles_list').then(r=>{ SUPP.map = {}; (r||[]).forEach(x=>{ SUPP.map[x.customerId] = x.data || {}; }); SUPP.loaded = true; SUPP.loading = false; render(); }).catch(()=>{ SUPP.loaded = true; SUPP.loading = false; }); }
  return SUPP;
}
const SUPP_FIELDS = [
  ['کالا و همکاری', [['brands','برندها','text','مثلاً OKAI، Xiaomi'],['products','کالاها / خدمات','text','چه چیزی از او می‌خریم'],['origin','کشور / مبدأ کالا','text',''],['agency','نوع همکاری','select',[['','—'],['importer','واردکننده'],['agent','نمایندگی رسمی'],['wholesale','عمده‌فروش'],['maker','تولیدکننده'],['service','خدمات']]]]],
  ['رابط', [['contactName','نام رابط','text',''],['contactRole','سمت رابط','text',''],['contactPhone','تلفن رابط','tel',''],['email','ایمیل','ltr',''],['website','وب‌سایت','ltr',''],['instagram','اینستاگرام','ltr','']]],
  ['حساب و پرداخت', [['bank','بانک','text',''],['accountHolder','صاحب حساب','text',''],['iban','شبا','ltr','IR…'],['card','شمارهٔ کارت','ltr',''],['paymentTerms','شرایط پرداخت','select',[['','—'],['cash','نقد'],['credit','اعتباری'],['cheque','چک'],['mixed','ترکیبی']]],['creditDays','مهلت پرداخت (روز)','num','']]],
  ['تحویل', [['leadDays','زمان تحویل (روز)','num',''],['minOrder','حداقل سفارش','text',''],['shipping','روش ارسال','text',''],['warranty','گارانتی / خدمات پس از فروش','text','']]],
];
function supplierStats(){
  const st = {};
  (INV.purchases||[]).forEach(p=>{ const r = st[p.supplierId] || (st[p.supplierId] = { n:0, sum:0, last:0 }); if(p.docType==='return'){ r.sum += invPurchaseTotal(p.id); return; } r.n++; r.sum += invPurchaseTotal(p.id); if(p.key>r.last) r.last = p.key; });
  return st;
}
const suppStars = n => n ? '★'.repeat(n) + '<span style="color:var(--border-strong)">' + '★'.repeat(5-n) + '</span>' : '<span class="fin-dim">—</span>';
function pageSuppliersTab(){
  suppliersEnsure();
  const st = supplierStats(), list = CUSTOMERS.filter(c=>c.personType==='supplier');
  const D = c => SUPP.map[c.id] || {}, cats = c => (D(c).categories||[]).join('، ');
  const cols = [
    { id:'name', label:'تأمین‌کننده', align:'right', strong:true, keepDigits:true, filter:true, sort:personLabel, text:personLabel, cell:c=>customerLinkHtml(c.id, personLabel(c)) },
    { id:'contact', label:'رابط', filter:true, text:c=>D(c).contactName || (c.company ? c.name : ''), cell:c=>D(c).contactName || (c.company ? c.name : '') || '—' },
    { id:'phone', label:'تلفن', text:c=>c.phone||'', cell:c=>c.phone ? faDigits(c.phone) : '—' },
    { id:'cats', label:'دسته‌های کالا', filter:true, text:cats, cell:c=>cats(c)||'—' },
    { id:'brands', label:'برندها', keepDigits:true, filter:true, text:c=>D(c).brands||'', cell:c=>mkEsc(D(c).brands||'—') },
    { id:'terms', label:'پرداخت', filter:true, text:c=>{ const t = D(c).paymentTerms; return t ? ({cash:'نقد',credit:'اعتباری',cheque:'چک',mixed:'ترکیبی'})[t] : ''; }, cell:c=>{ const t = D(c).paymentTerms; return t ? ({cash:'نقد',credit:'اعتباری',cheque:'چک',mixed:'ترکیبی'})[t] + (D(c).creditDays ? ` · ${faDigits(D(c).creditDays)} روز` : '') : '—'; } },
    { id:'lead', label:'تحویل', sort:c=>+D(c).leadDays||0, text:c=>D(c).leadDays||'', cell:c=>D(c).leadDays ? `${faDigits(D(c).leadDays)} روز` : '—' },
    { id:'rating', label:'امتیاز', sort:c=>+D(c).rating||0, filter:'select', options:[['all','همه'],['5','۵'],['4','۴ و بیشتر'],['low','کمتر از ۳']], match:(c,v)=>{ const r = +D(c).rating||0; return v==='low' ? r && r<3 : r>=+v; }, text:c=>D(c).rating||'', cell:c=>`<span class="supp-stars">${suppStars(+D(c).rating||0)}</span>` },
    { id:'n', label:'خرید', sort:c=>(st[c.id]||{}).n||0, text:c=>(st[c.id]||{}).n||0, cell:c=>fmtNum((st[c.id]||{}).n||0) },
    { id:'sum', label:'جمع خرید (تومان)', sort:c=>(st[c.id]||{}).sum||0, text:c=>(st[c.id]||{}).sum||0, cell:c=>`<span class="num">${fmtNum((st[c.id]||{}).sum||0)}</span>`, total:L=>`<span class="num">${fmtNum(L.reduce((s,c)=>s+((st[c.id]||{}).sum||0), 0))}</span>` },
    { id:'last', label:'آخرین خرید', sort:c=>(st[c.id]||{}).last||0, text:c=>(st[c.id]||{}).last||'', cell:c=>(st[c.id]||{}).last ? `<span class="num">${personDateKey((st[c.id]||{}).last)}</span>` : '—' },
  ];
  return pageShell({ title:'بانک تأمین‌کنندگان', tableKey:'suppliers', tools:`${dtSearchBoxHtml('suppliers', cols)}${hasPerm('persons') ? `<button class="btn" onclick="openCustomerModal(false, 'supplier')">+ تأمین‌کننده</button>` : ''}`, body:`
    ${dentikTable('suppliers', { cols, list, totals:true, emptyText:'تأمین‌کننده‌ای ثبت نشده', rowClick:c=>`openSupplierProfile(${c.id})` })}
    <div class="tf-note">نام، تلفن و نشانی همان پروندهٔ شخص است؛ بقیهٔ اطلاعات (برند، دسته، رابط، حساب، شرایط پرداخت و تحویل، امتیاز) با زدن روی هر ردیف.</div>` });
}
function openSupplierProfile(id){ suppliersEnsure(); state.suppForm = +id; sfForgetInputs('closeSupplierProfile'); render(); }
function closeSupplierProfile(){ state.suppForm = null; render(); }
function supplierProfileHtml(){
  if(!state.suppForm) return '';
  const c = custById(state.suppForm); if(!c){ state.suppForm = null; return ''; }
  if(!SUPP.loaded) return '';
  const d = SUPP.map[c.id] || {}, ro = !(hasPerm('purchasing__record') || hasPerm('persons__edit') || (state.authUser && state.authUser.roleId==='admin'));
  const dis = ro ? 'disabled' : '', st = supplierStats()[c.id] || { n:0, sum:0, last:0 };
  const cats = [...new Set(PRODUCTS.map(p=>p.category).filter(Boolean))].sort((a, b)=>a.localeCompare(b, 'fa'));
  const input = ([k, l, type, ph]) => type==='select'
    ? `<div class="field"><label>${l}</label><select id="sp-${k}" ${dis}>${ph.map(([v, t])=>`<option value="${v}" ${String(d[k]||'')===v?'selected':''}>${t}</option>`).join('')}</select></div>`
    : `<div class="field"><label>${l}</label><input id="sp-${k}" ${dis} value="${coEsc(d[k])}" placeholder="${ph||''}" ${type==='ltr' || type==='tel' ? 'style="direction:ltr;text-align:left"' : ''} ${type==='num' ? 'inputmode="numeric" class="num"' : ''}/></div>`;
  return stdFormHtml({ entity:'تأمین‌کننده', isEdit:true, name:personLabel(c), width:760, readOnly:ro, onSave: ro ? null : 'saveSupplierProfile()', onClose:'closeSupplierProfile',
    links:`${personActionsBtn(c)}<button type="button" class="sf-ico" title="پروندهٔ شخص" onclick="stdFormClose('closeSupplierProfile').then(()=>openCustomerProfile(${c.id}))">${ICO.user||ICO.form}</button>`, body:`
    <div class="supp-head"><div><b>${mkEsc(personLabel(c))}</b>${c.company && c.name ? ` · ${mkEsc(c.name)}` : ''}</div>
      <div class="fin-dim">${[c.phone ? faDigits(c.phone) : '', c.city||'', c.address||''].filter(Boolean).map(mkEsc).join(' · ') || 'تلفن و نشانی در پروندهٔ شخص'}</div>
      <div class="supp-kpis"><span>خرید: <b class="num">${fmtNum(st.n)}</b></span><span>جمع: <b class="num">${fmtNum(st.sum)}</b></span><span>آخرین: <b class="num">${st.last ? personDateKey(st.last) : '—'}</b></span></div></div>
    <div class="field"><label>امتیاز</label><div class="supp-rate">${[1,2,3,4,5].map(n=>`<button type="button" ${dis} class="${(+d.rating||0)>=n?'on':''}" onclick="suppRate(${n})">★</button>`).join('')}<input type="hidden" id="sp-rating" value="${+d.rating||0}"/></div></div>
    <div class="field"><label>دسته‌های کالا</label><div class="mk-checks">${cats.map(x=>`<label><input type="checkbox" name="sp-cat" value="${coEsc(x)}" ${(d.categories||[]).includes(x)?'checked':''} ${dis}/> ${mkEsc(x)}</label>`).join('') || '<span class="fin-dim">دسته‌ای نیست</span>'}</div></div>
    ${SUPP_FIELDS.map(([title, fields])=>`<div class="settings-h" style="margin:10px 0 4px">${title}</div><div class="co-grid">${fields.map(input).join('')}</div>`).join('')}
    <div class="field"><label>قرارداد و یادداشت</label><textarea id="sp-note" ${dis} placeholder="شرایط قرارداد، تخفیف‌ها، نکته‌ها…">${coEsc(d.note)}</textarea></div>` });
}
function suppRate(n){ const h = document.getElementById('sp-rating'); if(!h) return; h.value = +h.value===n ? 0 : n; document.querySelectorAll('.supp-rate button').forEach((b, i)=>b.classList.toggle('on', i < +h.value)); SF_DIRTY.closeSupplierProfile = true; }
async function saveSupplierProfile(){
  const id = state.suppForm, v = k => ((document.getElementById('sp-'+k)||{}).value||'').trim();
  const data = { rating: +v('rating')||0, categories:[...document.querySelectorAll('input[name="sp-cat"]:checked')].map(i=>i.value), note: v('note') };
  SUPP_FIELDS.forEach(([, fields])=>fields.forEach(([k, , type])=>{ data[k] = type==='num' ? toLatinDigits(v(k)) : v(k); }));
  try{ await api('supplier_profile_save', {method:'POST', body:{ customerId:id, data }}); SUPP.map[id] = data; showToast('ذخیره شد'); closeSupplierProfile(); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
