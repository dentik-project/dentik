/* ======================= فیلدهای چندگزینه‌ای: راست‌چین و قابل جست‌وجو، همه‌جا =======================
   هر <select> تک‌انتخابی نرم‌افزار (هر جا و با هر رندری ساخته شود) با کلیک، به‌جای فهرست خود مرورگر، فهرستی راست‌چین با جست‌وجو باز می‌کند.
   خود select با همان شکل، مقدار، id و onchange سر جایش است؛ پس هیچ فرمی نباید عوض شود.
   استثنا: select[multiple] و select[data-native]. شکل فقط در CSS (بخش «.ss-» در dentik.css) تعریف شده است. */
const SS = { open:null, picked:0 };   /* picked: زمان آخرین انتخاب؛ تا نیم‌ثانیه بعدش هیچ رویدادِ تکراری (تکرار Enter/لمس/کلیک) فهرست را دوباره باز نمی‌کند */
function ssEnhance(sel){
  if(sel.__ss || sel.multiple || sel.size>1 || sel.hasAttribute('data-native') || sel.closest('[data-native-selects]')) return;
  sel.__ss = true; sel.classList.add('ss-on-sel');
  const go = e=>{ if(sel.disabled) return; if(Date.now() - SS.picked < 600){ e.preventDefault(); return; } e.preventDefault(); SS.open && SS.open.sel===sel ? ssClose() : ssOpen(sel); };
  sel.addEventListener('mousedown', e=>{ if(e.button===0 && !sel.__ssTouch) go(e); });
  /* لمس: فقط ضربهٔ کوتاه (نه کشیدن برای اسکرول) فهرست را باز می‌کند و جلوی انتخابگر خود گوشی را می‌گیرد */
  sel.addEventListener('touchstart', e=>{ const t = e.touches[0]; sel.__ssTouch = { x:t.clientX, y:t.clientY }; }, { passive:true });
  sel.addEventListener('touchend', e=>{ const s0 = sel.__ssTouch, t = e.changedTouches[0]; setTimeout(()=>{ sel.__ssTouch = null; }, 600);
    if(s0 && Math.abs(t.clientX-s0.x) < 10 && Math.abs(t.clientY-s0.y) < 10) go(e); }, { passive:false });
  sel.addEventListener('keydown', e=>{ if(e.key==='Enter' || e.key===' ' || ((e.key==='ArrowDown' || e.key==='ArrowUp') && e.altKey) || e.key==='F4') go(e); });
}
function ssScan(root){ (root||document).querySelectorAll('select').forEach(ssEnhance); }
function ssOpen(sel){
  ssClose(); if(Date.now() - SS.picked < 600) return;
  const b = sel; if(sel.disabled) return;
  const pop = document.createElement('div');
  pop.className = 'ss-pop'; pop.dir = 'rtl';
  pop.innerHTML = `<input class="ss-q" placeholder="جست‌وجو…" autocomplete="off"/><div class="ss-list"></div>`;
  document.body.appendChild(pop);
  SS.open = { sel, pop, idx:-1 };
  const q = pop.firstChild, list = pop.lastChild, opts0 = sel.options.length;
  /* گزینه‌های فهرست‌های بزرگ (ده‌ها هزار شخص): متن نرمال‌شده یک بار ساخته می‌شود و فقط ۸۰ نتیجهٔ اول در صفحه می‌آید */
  const LIM = 80; let items = null;
  const build = ()=>{ items = []; const opts = sel.options; for(let i = 0; i < opts.length; i++){ const o = opts[i], t = o.textContent, h = srchNorm(t); items.push({ i, o, t, h, hs:h.replace(/ /g, '') }); } };
  const draw = ()=>{
    if(!items) build();
    const toks = srchTokens(q.value), out = []; let group = null, shown = 0, more = false;
    for(let n = 0; n < items.length; n++){
      const it = items[n];
      if(toks.length){ let ok = true; for(let k = 0; k < toks.length; k++){ if(!it.h.includes(toks[k]) && !it.hs.includes(toks[k])){ ok = false; break; } } if(!ok) continue; }
      if(shown >= LIM && it.i!==sel.selectedIndex){ more = true; continue; }
      const o = it.o, t = it.t.trim();
      const g = o.parentElement && o.parentElement.tagName==='OPTGROUP' ? o.parentElement.label : null;
      if(g!==group){ group = g; if(g) out.push(`<div class="ss-group">${g.replace(/</g,'&lt;')}</div>`); }
      out.push(`<button type="button" class="ss-opt ${it.i===sel.selectedIndex?'on':''}" data-i="${it.i}" ${o.disabled?'disabled':''}>${t.replace(/</g,'&lt;') || '—'}</button>`); shown++;
    }
    if(more) out.push('<div class="ss-none">برای دیدن بقیه، بخشی از نام را تایپ کنید</div>');
    list.innerHTML = out.join('') || '<div class="ss-none">موردی پیدا نشد</div>';
    SS.open.idx = -1;
  };
  draw();
  const r = b.getBoundingClientRect(), w = Math.max(r.width, 200), vh = window.innerHeight;
  pop.style.width = w + 'px';
  pop.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
  if(window.innerWidth - Math.max(8, window.innerWidth - r.right) - w < 8) pop.style.right = Math.max(8, window.innerWidth - w - 8) + 'px';
  const below = vh - r.bottom;
  if(below < 260 && r.top > below){ pop.style.bottom = (vh - r.top + 4) + 'px'; } else { pop.style.top = (r.bottom + 4) + 'px'; }
  pop.style.maxHeight = Math.min(340, Math.max(160, (below < 260 && r.top > below ? r.top : below) - 16)) + 'px';
  const cur = list.querySelector('.ss-opt.on'); if(cur) cur.scrollIntoView({ block:'nearest' });
  let qt = 0; q.addEventListener('input', ()=>{ clearTimeout(qt); qt = setTimeout(draw, opts0 > 400 ? 120 : 0); });
  q.addEventListener('keydown', e=>{
    const opts = [...list.querySelectorAll('.ss-opt:not([disabled])')];
    if(e.key==='ArrowDown' || e.key==='ArrowUp'){ e.preventDefault(); if(!opts.length) return;
      SS.open.idx = (SS.open.idx + (e.key==='ArrowDown'?1:-1) + opts.length) % opts.length;
      opts.forEach((o,k)=>o.classList.toggle('hl', k===SS.open.idx)); opts[SS.open.idx].scrollIntoView({ block:'nearest' }); }
    else if(e.key==='Enter'){ e.preventDefault(); const o = opts[SS.open.idx>=0 ? SS.open.idx : 0]; if(o) ssPick(+o.dataset.i); }
    else if(e.key==='Escape'){ e.preventDefault(); ssClose(true); }
    else if(e.key==='Tab') ssClose();
  });
  list.addEventListener('mousedown', e=>e.preventDefault());
  list.addEventListener('click', e=>{ const o = e.target.closest('.ss-opt'); if(o && !o.disabled) ssPick(+o.dataset.i); });
  pop.addEventListener('mousedown', e=>e.stopPropagation());
  b.classList.add('ss-active');
  if(!matchMedia('(hover:none)').matches || sel.options.length > 8) q.focus({ preventScroll:true });
}
function ssPick(i){
  const o = SS.open; if(!o) return;
  const sel = o.sel, changed = sel.selectedIndex!==i;
  SS.picked = Date.now();
  sel.selectedIndex = i;
  ssClose(true);
  if(changed){ sel.dispatchEvent(new Event('input', { bubbles:true })); sel.dispatchEvent(new Event('change', { bubbles:true })); }
}
function ssClose(refocus){
  const o = SS.open; if(!o) return;
  SS.open = null; o.pop.remove();
  const b = o.sel; b.classList.remove('ss-active'); if(refocus && b.isConnected) b.focus({ preventScroll:true });
}
document.addEventListener('mousedown', e=>{ if(SS.open && e.target!==SS.open.sel) ssClose(); }, false);
document.addEventListener('touchstart', e=>{ if(SS.open && e.target!==SS.open.sel && !SS.open.pop.contains(e.target)) ssClose(); }, { passive:true });
window.addEventListener('resize', ()=>ssClose());
document.addEventListener('scroll', e=>{ if(SS.open && !SS.open.pop.contains(e.target)) ssClose(); }, true);
new MutationObserver(muts=>{
  /* رندر دوباره (مثلاً رسیدن داده) select را از نو می‌سازد: فهرست باز به همان select تازه (با همان id) می‌چسبد */
  if(SS.open && !SS.open.sel.isConnected){ const n = SS.open.sel.id && document.getElementById(SS.open.sel.id); if(n && n.tagName==='SELECT'){ SS.open.sel = n; n.classList.add('ss-active'); } else ssClose(); }
  for(const m of muts){ if(m.addedNodes.length){ ssScan(document.body); break; } }
}).observe(document.documentElement, { childList:true, subtree:true });
ssScan(document.body);
