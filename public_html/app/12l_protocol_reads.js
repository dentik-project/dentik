/* ======================= پروتکل به‌روز شده (0046) =======================
   هر کاربر آخرین نسخه‌ای از پروتکل هر مرحله را که باز کرده نگه می‌دارد (هش متن). اگر پروتکل بعد از آن عوض شده
   یا مرحله تازه است، کنار برچسب «پروتکل» در فرم اجرا یک نقطهٔ سبز می‌آید؛ با باز کردنش «خوانده» می‌شود.
   کاربری که هنوز هیچ سابقه‌ای ندارد، بار اول همهٔ پروتکل‌های فعلی را خوانده‌شده می‌گیرد تا فقط تغییرهای بعدی نشان داده شوند. */
const PROTO_READS = { loaded:false, loading:false, ready:false, map:{}, baseline:{}, timer:null };
function protoHash(html){
  const t = String(html||'').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  let h = 5381; for(let i=0;i<t.length;i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
function protoReadsEnsure(){
  if(PROTO_READS.loaded || PROTO_READS.loading) return;
  PROTO_READS.loading = true;
  api('protocol_reads').then(d=>{ PROTO_READS.map = Object.assign({}, (d && d.reads) || {}); PROTO_READS.ready = !!(d && d.ready); PROTO_READS.loaded = true; PROTO_READS.loading = false; render(); })
    .catch(()=>{ PROTO_READS.loaded = true; PROTO_READS.loading = false; });
}
function protoReadsFlush(){
  const items = Object.entries(PROTO_READS.baseline).map(([ref, hash])=>({ ref, hash })); PROTO_READS.baseline = {};
  if(items.length) api('protocol_reads_mark', {method:'POST', body:{ items }}).catch(()=>{});
}
/* نشانهٔ «جدید» برای پروتکل مرحلهٔ ref */
function protoNewDot(ref, html){
  protoReadsEnsure();
  if(!PROTO_READS.loaded || !PROTO_READS.ready) return '';
  const h = protoHash(html);
  if(!Object.keys(PROTO_READS.map).length || PROTO_READS.map.__base){
    /* بار اول: خط مبنا */
    PROTO_READS.map[ref] = h; PROTO_READS.map.__base = 1; PROTO_READS.baseline[ref] = h;
    /* همهٔ مراحل فرایندها یک‌جا خط مبنا می‌شوند */
    ACTIVITIES.filter(x=>x.parentId).forEach(x=>{ const p = typeof activityProtocol==='function' ? activityProtocol(x) : x.protocol;
      if(String(p||'').replace(/<[^>]*>/g,'').trim() && !PROTO_READS.baseline['act:' + x.id]){ const k = 'act:' + x.id, v = protoHash(p); PROTO_READS.map[k] = v; PROTO_READS.baseline[k] = v; } });
    clearTimeout(PROTO_READS.timer); PROTO_READS.timer = setTimeout(()=>{ protoReadsFlush(); delete PROTO_READS.map.__base; }, 800);
    return '';
  }
  return PROTO_READS.map[ref]===h ? '' : `<span class="proto-new" title="پروتکل تازه یا به‌روز شده — دوباره بخوانید"></span>`;
}
function protoMarkRead(ref, html){
  const h = protoHash(html); if(PROTO_READS.map[ref]===h) return;
  PROTO_READS.map[ref] = h;
  api('protocol_reads_mark', {method:'POST', body:{ items:[{ ref, hash:h }] }}).catch(()=>{});
  document.querySelectorAll(`[data-proto-ref="${ref}"] .proto-new`).forEach(n=>n.remove());
}
/* بلوک جمع‌شدهٔ پروتکل در فرم اجرا با نشانهٔ به‌روز شده */
function runProtoBlock(stepId, protocol){
  if(!String(protocol||'').replace(/<[^>]*>/g,'').trim()) return '';
  const ref = 'act:' + stepId;
  RUN_PROTO_SRC[ref] = protocol;
  return `<details class="bp-proto" data-proto-ref="${ref}" ontoggle="if(this.open) protoMarkRead('${ref}', RUN_PROTO_SRC['${ref}'])"><summary>پروتکل${protoNewDot(ref, protocol)}</summary><div class="run-proto">${protocol}</div></details>`;
}
const RUN_PROTO_SRC = {};

/* ===== پروتکل فرم‌ها: تازه / به‌روزشده برای هر کاربر تا «مشاهده شد» ===== */
const protoRefOf = p => 'proto:' + p.id;
const protoPlain = p => String(p.body||'').replace(/<[^>]*>/g, '').trim();
/* بار اول (کاربری که هنوز هیچ سابقهٔ پروتکل فرم ندارد): پروتکل‌های قدیمی خوانده‌شده حساب می‌شوند؛ فقط آن‌هایی که این چند روز تازه‌اند نشان داده می‌شوند */
function protoFormBaseline(){
  if(!PROTO_READS.loaded || !PROTO_READS.ready || PROTO_READS.fb) return;
  PROTO_READS.fb = true;
  if(Object.keys(PROTO_READS.map).some(k=>k.indexOf('proto:')===0)) return;
  const items = [], recent = Date.now() - 3 * 864e5;
  PROTOCOLS.forEach(p=>{ if(!protoPlain(p)) return; const t = Date.parse(String(p.updatedAt||'').replace(' ', 'T')); if(t && t > recent) return; const h = protoHash(p.body); PROTO_READS.map[protoRefOf(p)] = h; items.push({ ref:protoRefOf(p), hash:h }); });
  if(items.length) api('protocol_reads_mark', {method:'POST', body:{ items }}).catch(()=>{});
}
function protoFormUnread(formKey){
  protoReadsEnsure(); protoFormBaseline();
  if(!PROTO_READS.loaded || !PROTO_READS.ready) return [];
  return formProtocols(formKey).filter(p=>protoPlain(p) && PROTO_READS.map[protoRefOf(p)]!==protoHash(p.body)).map(p=>p.id);
}
function protoSeen(id){
  const p = PROTOCOLS.find(x=>String(x.id)===String(id)); if(!p) return;
  const h = protoHash(p.body); PROTO_READS.map[protoRefOf(p)] = h;
  api('protocol_reads_mark', {method:'POST', body:{ items:[{ ref:protoRefOf(p), hash:h }] }}).catch(()=>{});
  NOTIF.memoAt = 0; render();
}
/* همهٔ پروتکل‌های فرم‌های نرم‌افزار که برای من هنوز «مشاهده نشده» است (برای اعلان‌ها) */
function protoUnreadAll(){
  protoReadsEnsure();
  if(!PROTO_READS.loaded || !PROTO_READS.ready) return [];
  protoFormBaseline();
  const forms = [...new Set([...(typeof FORM_ENTITY!=='undefined' ? Object.keys(FORM_ENTITY) : []), 'sale', 'finTxn', 'invPurchase'])], out = [], seen = new Set();
  forms.forEach(f=>formProtocols(f).forEach(p=>{ if(seen.has(p.id) || !protoPlain(p)) return; seen.add(p.id); if(PROTO_READS.map[protoRefOf(p)]!==protoHash(p.body)) out.push({ p, form:f }); }));
  return out;
}

/* هایلات سبز فقط روی جمله‌های تازه یا تغییرکرده: بلوک‌های li/p متن فعلی که در متن قبلی (prevBody) نبوده‌اند. پروتکل بدون متن قبلی (تازه) همه‌اش هایلات می‌شود. */
function protoHighlight(html, prev){
  const norm = e => String(e.textContent||'').replace(/\s+/g, ' ').trim();
  const T = document.createElement('template'); T.innerHTML = String(html||'');
  const old = new Set(); if(prev){ const P = document.createElement('template'); P.innerHTML = String(prev); P.content.querySelectorAll('li, p').forEach(e=>old.add(norm(e))); }
  T.content.querySelectorAll('li, p').forEach(e=>{ const t = norm(e); if(t && (!prev || !old.has(t))) e.classList.add('proto-hl'); });
  return T.innerHTML;
}
