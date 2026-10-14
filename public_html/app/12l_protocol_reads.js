/* ======================= دستورالعمل به‌روز شده (0046) =======================
   هر کاربر آخرین نسخه‌ای از دستورالعمل هر مرحله را که باز کرده نگه می‌دارد (هش متن). اگر دستورالعمل بعد از آن عوض شده
   یا مرحله تازه است، کنار برچسب «دستورالعمل» در فرم اجرا یک نقطهٔ سبز می‌آید؛ با باز کردنش «خوانده» می‌شود.
   کاربری که هنوز هیچ سابقه‌ای ندارد، بار اول همهٔ دستورالعمل‌های فعلی را خوانده‌شده می‌گیرد تا فقط تغییرهای بعدی نشان داده شوند. */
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
/* نشانهٔ «جدید» برای دستورالعمل مرحلهٔ ref */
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
  return PROTO_READS.map[ref]===h ? '' : `<span class="proto-new" title="دستورالعمل تازه یا به‌روز شده — دوباره بخوانید"></span>`;
}
function protoMarkRead(ref, html){
  const h = protoHash(html); if(PROTO_READS.map[ref]===h) return;
  PROTO_READS.map[ref] = h;
  api('protocol_reads_mark', {method:'POST', body:{ items:[{ ref, hash:h }] }}).catch(()=>{});
  document.querySelectorAll(`[data-proto-ref="${ref}"] .proto-new`).forEach(n=>n.remove());
}
/* بلوک جمع‌شدهٔ دستورالعمل در فرم اجرا با نشانهٔ به‌روز شده */
function runProtoBlock(stepId, protocol){
  if(!String(protocol||'').replace(/<[^>]*>/g,'').trim()) return '';
  const ref = 'act:' + stepId;
  RUN_PROTO_SRC[ref] = protocol;
  return `<details class="bp-proto" data-proto-ref="${ref}" ontoggle="if(this.open) protoMarkRead('${ref}', RUN_PROTO_SRC['${ref}'])"><summary>دستورالعمل${protoNewDot(ref, protocol)}</summary><div class="run-proto">${protocol}</div></details>`;
}
const RUN_PROTO_SRC = {};
