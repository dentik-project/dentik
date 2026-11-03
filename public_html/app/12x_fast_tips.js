/* راهنمای کنار آیکون‌ها (title) فوری نشان داده می‌شود: مرورگر برای title حدود یک ثانیه صبر می‌کند؛ اینجا با رفتن موس روی عنصر،
   متن title برداشته و در همان لحظه (۶۰ میلی‌ثانیه) با همان قالب تولتیپ جدول‌ها نشان داده می‌شود. */
(function(){
  let tip = null, timer = null, cur = null;
  const hide = ()=>{ clearTimeout(timer); timer = null; cur = null; if(tip){ tip.remove(); tip = null; } };
  const show = el => {
    const text = el.getAttribute('data-ftip'); if(!text || !document.body.contains(el)) return;
    if(tip) tip.remove();
    tip = document.createElement('div'); tip.className = 'dt-tip dt-tip-fast'; tip.textContent = text; document.body.appendChild(tip);
    const b = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
    const left = Math.min(Math.max(8, b.left + b.width/2 - t.width/2), window.innerWidth - t.width - 8);
    let top = b.bottom + 6; if(top + t.height > window.innerHeight - 8) top = b.top - t.height - 6;
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  };
  document.addEventListener('mouseover', e=>{
    const el = e.target && e.target.closest ? e.target.closest('[title],[data-ftip]') : null;
    if(!el){ if(cur) hide(); return; }
    if(el===cur) return;
    hide();
    const t = el.getAttribute('title');
    /* فقط آیکون‌های بدون متن (یا data-ftip-now) راهنمای فوری و پررنگ دارند؛ بقیه راهنمای معمولیِ مرورگر (کمرنگ‌تر و با تأخیر) */
    if(t && !el.hasAttribute('data-ftip-now') && !el.hasAttribute('data-ftip') && String(el.textContent||'').trim().length>0){ return; }
    if(t){ el.setAttribute('data-ftip', t); if(!el.getAttribute('aria-label')) el.setAttribute('aria-label', t); el.removeAttribute('title'); }
    if(!el.getAttribute('data-ftip')) return;
    cur = el; timer = setTimeout(()=>show(el), 800);
  });
  ['mousedown', 'scroll', 'keydown', 'wheel'].forEach(ev=>document.addEventListener(ev, hide, true));
  document.addEventListener('mouseleave', hide);
})();
