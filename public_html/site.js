/* DENTIK — اسکریپت سایت: گفتگوی آنلاین، فرم مشاوره و شمارش بازدید. روی سایت فقط یک خط لازم است:
   <script src="https://dentik.ir/site.js" data-key="کلید سایت" defer></script>
   فرم مشاوره هر جا که <div class="dentik-consult"></div> باشد ساخته می‌شود (در افزونهٔ وردپرس: [dentik_consult]).
   data-chat="off" روی همان تگ، ویجت گفتگو را در آن صفحه نشان نمی‌دهد. */
(function(){
  if(window.__dentikSite) return; window.__dentikSite = true;
  var tag = document.currentScript || document.querySelector('script[data-key][src*="site."]');
  if(!tag) return;
  var KEY = tag.getAttribute('data-key') || '', BASE = tag.src.replace(/site\.(js|php)(\?.*)?$/, '');
  var API = function(action){ return BASE + 'site.php?action=' + action + '&k=' + encodeURIComponent(KEY); };
  var LS = { get:function(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }, set:function(k, v){ try{ localStorage.setItem(k, v); }catch(e){} } };
  var hex = function(){ var a = new Uint8Array(16); (window.crypto||{}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function(_, i){ a[i] = Math.random()*256; }); return Array.prototype.map.call(a, function(x){ return ('0'+x.toString(16)).slice(-2); }).join(''); };
  var vid = LS.get('dentik_vid'); if(!/^[a-f0-9]{32}$/.test(vid||'')){ vid = hex(); LS.set('dentik_vid', vid); }
  function post(action, body){
    return fetch(API(action), { method:'POST', headers:{ 'Content-Type':'text/plain' }, body:JSON.stringify(body||{}), keepalive: action==='hit' })
      .then(function(r){ return r.json().then(function(j){ if(!r.ok) throw new Error(j && j.error || 'خطا'); return j; }); });
  }
  var esc = function(s){ return String(s==null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); };
  var fa = function(s){ return String(s).replace(/\d/g, function(d){ return '۰۱۲۳۴۵۶۷۸۹'[d]; }); };

  /* ---- بازدید ---- */
  var utm = (location.search.match(/[?&]utm_source=([^&]+)/)||[])[1];
  post('hit', { path: location.pathname, ref: document.referrer, utm: utm ? decodeURIComponent(utm) : '', visitor: vid }).catch(function(){});

  var CFG = null, CSSTXT = '';
  post('config').then(function(c){ CFG = c; css(); forms(); if(c.chat && tag.getAttribute('data-chat')!=='off') chat(); }).catch(function(e){ if(window.console) console.error('DENTIK', e); });

  function css(){
    var col = CFG.color || '#111';
    var s = document.createElement('style');
    s.textContent = '.dkw,.dkw *{box-sizing:border-box;font-family:inherit}.dkw{direction:rtl}'
      + '.dkw-form{display:flex;flex-direction:column;gap:10px;max-width:420px}.dkw-form input,.dkw-form select{width:100%;padding:11px 12px;border:1px solid #ddd;border-radius:10px;font-size:14px;background:#fff;color:#111}'
      + '.dkw-btn{background:'+col+';color:#fff;border:0;border-radius:10px;padding:12px 16px;font-size:14px;font-weight:700;cursor:pointer}.dkw-btn[disabled]{opacity:.6}'
      + '.dkw-msg{font-size:13px;line-height:1.8}.dkw-msg.ok{color:#2E7D46}.dkw-msg.err{color:#B03A2E}.dkw-hp{position:absolute;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none}'
      + '.dkw-fab{position:fixed;bottom:20px;right:20px;width:58px;height:58px;border-radius:50%;background:'+col+';color:#fff;border:0;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer;z-index:2147483000;display:flex;align-items:center;justify-content:center}'
      + '.dkw-fab svg{width:26px;height:26px}.dkw-badge{position:absolute;top:-2px;left:-2px;background:#E53935;color:#fff;border-radius:999px;font-size:11px;min-width:20px;height:20px;padding:0 5px;display:flex;align-items:center;justify-content:center}'
      + '.dkw-panel{background:linear-gradient(160deg,#e9eef6 0%,#f6f1ea 55%,#e6f1ec 100%) !important;position:fixed;bottom:84px;right:20px;width:340px;max-width:calc(100vw - 24px);height:480px;max-height:calc(100vh - 104px);background:#fff;border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.22);z-index:2147483000;display:flex;flex-direction:column;overflow:hidden}'
      + '.dkw-head{background:'+col+';color:#fff;padding:9px 12px;display:flex;align-items:center;gap:8px;flex:none}.dkw-head b{font-size:13px;font-weight:700}.dkw-head span{font-size:11px;opacity:.75;flex:1}.dkw-x{background:none;border:0;color:#fff;font-size:22px;cursor:pointer;line-height:1;padding:0 2px;order:3}'
      + '.dkw-body{flex:1;overflow-y:auto;padding:10px;background:transparent;display:flex;flex-direction:column;gap:4px;-webkit-overflow-scrolling:touch}'
      + '.dkw-b{max-width:84%;padding:5px 10px;border-radius:12px;font-size:13px;line-height:1.7;white-space:pre-wrap;word-wrap:break-word}.dkw-b{-webkit-backdrop-filter:blur(12px) saturate(160%);backdrop-filter:blur(12px) saturate(160%);box-shadow:0 2px 10px rgba(20,20,40,.08)}.dkw-b.v{align-self:flex-start;background:rgba(110,140,255,.2);color:#1d2433;border:1px solid rgba(110,140,255,.38);border-bottom-right-radius:4px}.dkw-b.a{align-self:flex-end;background:rgba(255,255,255,.62);color:#1d2433;border:1px solid rgba(255,255,255,.85);border-bottom-left-radius:4px}.dkw-b.s{align-self:center;font-size:11.5px;color:#777;background:none;padding:2px}'
      + '.dkw-typing{display:flex;gap:4px;padding:10px 12px;width:50px}.dkw-typing i{width:6px;height:6px;border-radius:50%;background:#999;animation:dkwt 1.1s infinite ease-in-out}.dkw-typing i:nth-child(2){animation-delay:.18s}.dkw-typing i:nth-child(3){animation-delay:.36s}@keyframes dkwt{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-4px);opacity:1}}'
      + '.dkw-b .t{display:inline-block;font-size:9.5px;opacity:.55;margin-right:8px;vertical-align:bottom}'
      + '.dkw-in{padding:6px 10px 10px;background:transparent;border-top:0;flex:none}.dkw-field{display:flex;align-items:flex-end;gap:4px;border:1px solid rgba(255,255,255,.85);border-radius:20px;background:rgba(255,255,255,.5);-webkit-backdrop-filter:blur(14px) saturate(170%);backdrop-filter:blur(14px) saturate(170%);box-shadow:0 4px 16px rgba(20,30,60,.1);padding:3px 4px}.dkw-field:focus-within{background:rgba(255,255,255,.78)}.dkw-field textarea{flex:1 1 auto;min-width:0;display:block;resize:none;height:30px;max-height:100px;border:0;outline:none;background:transparent;padding:5px 8px;font-size:13px;line-height:1.6;color:#111;direction:rtl}'
      + '.dkw-send{flex:none;width:28px;height:28px;border-radius:50%;border:0;background:'+col+';color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.dkw-send svg{width:15px;height:15px}'
      + '.dkw-lead{align-self:stretch;background:#fff;border-radius:12px;padding:10px}.dkw-lead .dkw-form{max-width:none;gap:8px}.dkw-lead .dkw-form input{padding:9px 11px;font-size:13px}.dkw-lead .dkw-btn{padding:10px 14px;font-size:13px}'
      + '@media(max-width:600px){.dkw-panel{top:0;left:0;right:0;bottom:auto;width:100%;max-width:none;height:100%;max-height:none;border-radius:0;box-shadow:none}.dkw-field textarea,.dkw-lead input{font-size:16px}.dkw-head{padding:10px 12px}}';
    CSSTXT = s.textContent;
    document.head.appendChild(s);
  }
  /* ---- فرم (مشاوره یا اطلاعات تماس چت) ---- */
  function formHtml(kind){
    var opts = (CFG.products||[]).map(function(p){ return '<option>'+esc(p)+'</option>'; }).join('');
    return '<form class="dkw dkw-form" data-kind="'+kind+'" novalidate>'
      + '<input name="name" placeholder="نام و نام خانوادگی" autocomplete="name" required/>'
      + '<input name="mobile" placeholder="تلفن همراه" inputmode="tel" autocomplete="tel" dir="ltr" style="text-align:right" required/>'
      + (opts ? '<select name="product"><option value="">کالای مورد نظر شما</option>'+opts+'</select>' : '<input name="product" placeholder="کالای مورد نظر شما"/>')
      + '<div class="dkw-hp" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"/></div>'
      + '<button type="submit" class="dkw-btn">'+(kind==='chat' ? 'ثبت اطلاعات' : 'دریافت مشاوره')+'</button><div class="dkw-msg"></div></form>';
  }
  function bindForm(f, done){
    f.addEventListener('submit', function(e){
      e.preventDefault();
      var b = f.querySelector('button'), m = f.querySelector('.dkw-msg'), v = function(n){ return (f.querySelector('[name='+n+']')||{}).value || ''; };
      b.disabled = true; m.className = 'dkw-msg'; m.textContent = '';
      post('form', { kind:f.getAttribute('data-kind'), name:v('name'), mobile:v('mobile'), product:v('product'), website:v('website'), page:location.href, visitor: LS.get('dentik_chat') || '' })
        .then(function(r){ m.className = 'dkw-msg ok'; m.textContent = r.message || 'ثبت شد'; f.reset(); if(done) done(); })
        .catch(function(err){ m.className = 'dkw-msg err'; m.textContent = err.message; })
        .then(function(){ b.disabled = false; });
    });
  }
  function forms(){
    var els = document.querySelectorAll('.dentik-consult, [data-dentik-form="consult"]');
    Array.prototype.forEach.call(els, function(el){ if(el.__dk) return; el.__dk = 1; el.innerHTML = formHtml('consult'); bindForm(el.querySelector('form')); });
  }
  /* ---- گفتگو ---- */
  function chat(){
    var open = false, loaded = false, since = 0, timer = null, hasContact = false, started = false, lastTyping = 0, typingEl = null;
    var fab = document.createElement('button'); fab.className = 'dkw dkw-fab'; fab.setAttribute('aria-label', 'گفتگوی آنلاین');
    fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span class="dkw-badge" style="display:none"></span>';
    var panel = document.createElement('div'); panel.className = 'dkw dkw-panel'; panel.style.display = 'none';
    panel.innerHTML = '<div class="dkw-head"><b>'+esc(CFG.title)+'</b><span>'+esc(CFG.agentName)+'</span><button class="dkw-x" aria-label="بستن">×</button></div>'
      + '<div class="dkw-body"></div>'
      + '<div class="dkw-in"><div class="dkw-field"><textarea rows="1" placeholder="سوال خود را بپرسید…"></textarea><button class="dkw-send" type="button" aria-label="ارسال"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button></div></div>';
    /* ویجت داخل Shadow DOM: استایل قالب سایت (دکمه، فیلد، ...) به آن نفوذ نمی‌کند */
    var host = document.createElement('div'); host.className = 'dkw-host'; host.style.cssText = 'all:initial';
    var root = host.attachShadow ? host.attachShadow({ mode:'open' }) : host;
    var st = document.createElement('style');
    st.textContent = ':host{all:initial}*{box-sizing:border-box}button,textarea,input{font:inherit;margin:0;letter-spacing:normal;text-transform:none;-webkit-appearance:none;appearance:none}button{background:none;border:0;padding:0;cursor:pointer;color:inherit}.dkw-panel,.dkw-panel *{font-family:inherit;line-height:1.6}' + CSSTXT;
    root.appendChild(st); root.appendChild(fab); root.appendChild(panel); document.body.appendChild(host);
    var body = panel.querySelector('.dkw-body'), ta = panel.querySelector('textarea'), badge = fab.querySelector('.dkw-badge'), inbar = panel.querySelector('.dkw-in');
    var bubble = function(cls, html){ var d = document.createElement('div'); d.className = 'dkw-b ' + cls; d.innerHTML = html; if(typingEl && typingEl.parentNode) body.insertBefore(d, typingEl); else body.appendChild(d); body.scrollTop = body.scrollHeight; return d; };
    var time = function(t){ var m = String(t||'').match(/(\d{2}):(\d{2})/); return m ? fa(m[1]+':'+m[2]) : ''; };
    /* «در حال تایپ…» کارشناس: سه نقطهٔ متحرک ته گفتگو */
    function showTyping(on){
      if(on){ if(!typingEl){ typingEl = document.createElement('div'); typingEl.className = 'dkw-b a dkw-typing'; typingEl.innerHTML = '<i></i><i></i><i></i>'; }
        if(!typingEl.parentNode){ body.appendChild(typingEl); body.scrollTop = body.scrollHeight; } }
      else if(typingEl && typingEl.parentNode) typingEl.parentNode.removeChild(typingEl);
    }
    /* اول نام و شماره؛ همان لحظه گفتگو، شخص و فرصت ساخته می‌شود */
    function startForm(){
      inbar.style.display = 'none';
      var d = document.createElement('div'); d.className = 'dkw-lead';
      d.innerHTML = '<div style="font-size:13px;line-height:1.9;margin-bottom:8px">'+esc(CFG.greeting)+'</div>'
        + '<form class="dkw dkw-form" novalidate><input name="name" placeholder="نام و نام خانوادگی" autocomplete="name" required/>'
        + '<input name="mobile" placeholder="تلفن همراه" inputmode="tel" autocomplete="tel" dir="ltr" style="text-align:right" required/>'
        + '<div class="dkw-hp" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"/></div>'
        + '<button type="submit" class="dkw-btn">شروع گفتگو</button><div class="dkw-msg"></div></form>';
      body.appendChild(d);
      var f = d.querySelector('form');
      f.addEventListener('submit', function(e){
        e.preventDefault();
        var b = f.querySelector('button'), m = f.querySelector('.dkw-msg'), v = function(n){ return (f.querySelector('[name='+n+']')||{}).value || ''; };
        b.disabled = true; m.className = 'dkw-msg'; m.textContent = '';
        post('chat_start', { visitor:LS.get('dentik_chat') || '', name:v('name'), mobile:v('mobile'), website:v('website'), page:location.href, ref:document.referrer })
          .then(function(r){ if(r.visitor) LS.set('dentik_chat', r.visitor); hasContact = true; d.remove(); inbar.style.display = ''; bubble('a', esc(CFG.greeting)); ta.focus(); schedule(); })
          .catch(function(err){ m.className = 'dkw-msg err'; m.textContent = err.message; b.disabled = false; });
      });
    }
    function add(m){
      since = Math.max(since, +m.id);
      if(m.sender==='visitor' && m.kind!=='form') ta.placeholder = 'پیام…';
      if(m.kind==='form'){ return; }
      showTyping(false);
      bubble(m.sender==='visitor' ? 'v' : 'a', esc(m.text) + '<span class="t">'+time(m.created_at)+'</span>');
    }
    function poll(){
      if(!LS.get('dentik_chat')) return;
      post('chat_poll', { visitor:LS.get('dentik_chat'), since:since, open:open?1:0 }).then(function(r){
        if(open){ (r.messages||[]).forEach(add); showTyping(!!r.typing); }
        if(!open && r.unread){ badge.style.display = 'flex'; badge.textContent = fa(r.unread); }
      }).catch(function(){});
    }
    /* باز و فعال: هر ۱٫۵ ثانیه؛ تب پنهان یا گفتگوی بسته: کم‌تر */
    function lock(){
      var mob = window.matchMedia && matchMedia('(max-width:600px)').matches;
      if(open && mob){ prevOv = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; fab.style.display = 'none'; fit(); }
      else { document.documentElement.style.overflow = prevOv; fab.style.display = ''; panel.style.height = ''; panel.style.top = ''; }
    }
    function schedule(){ clearInterval(timer); timer = setInterval(function(){ if(document.hidden && open) return; poll(); }, open ? 1500 : 25000); }
    function first(){
      body.innerHTML = ''; since = 0;
      var v = LS.get('dentik_chat');
      if(!v){ startForm(); return; }
      post('chat_open', { visitor:v }).then(function(r){
        if(!r.visitor){ LS.set('dentik_chat', ''); startForm(); return; }
        hasContact = !!r.hasContact; bubble('a', esc(CFG.greeting)); (r.messages||[]).forEach(add);
        if(!hasContact) startForm();
      }).catch(function(){ bubble('a', esc(CFG.greeting)); });
    }
    function send(){
      var t = ta.value.trim(); if(!t) return; ta.value = ''; ta.style.height = ''; ta.focus();
      var tmp = bubble('v', esc(t)); tmp.style.opacity = '.6';
      post('chat_send', { visitor:LS.get('dentik_chat') || '', text:t, since:since, page:location.href, ref:document.referrer }).then(function(r){
        tmp.remove(); if(r.visitor) LS.set('dentik_chat', r.visitor);
        (r.messages||[]).forEach(add); poll();
      }).catch(function(err){ tmp.remove(); bubble('s', esc(err.message)); });
    }
    fab.addEventListener('click', function(){ open = !open; panel.style.display = open ? 'flex' : 'none'; lock(); if(open){ badge.style.display = 'none'; if(!loaded){ loaded = true; first(); } else poll(); ta.focus(); } schedule(); });
    panel.querySelector('.dkw-x').addEventListener('click', function(){ open = false; panel.style.display = 'none'; lock(); schedule(); });
    panel.querySelector('.dkw-send').addEventListener('click', send);
    ta.addEventListener('input', function(){ ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 100) + 'px'; });
    /* موبایل: تمام صفحه؛ با باز شدن کیبورد ارتفاع پنل به بخش دیدنی می‌رسد تا عنوان و کادر گم نشوند */
    var mq = window.matchMedia ? matchMedia('(max-width:600px)') : { matches:false }, vv = window.visualViewport, prevOv = '';
    function fit(){ if(!open || !mq.matches){ panel.style.height = ''; panel.style.top = ''; return; }
      var h = vv ? vv.height : window.innerHeight, t = vv ? vv.offsetTop : 0; panel.style.height = h + 'px'; panel.style.top = t + 'px'; body.scrollTop = body.scrollHeight; }
    if(vv){ vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
    window.addEventListener('orientationchange', fit);
    ta.addEventListener('keydown', function(e){ if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); send(); } });
    /* به کارشناس خبر می‌دهیم مشتری در حال تایپ است (حداکثر هر ۲٫۵ ثانیه) */
    ta.addEventListener('input', function(){ var n = Date.now(); if(LS.get('dentik_chat') && n - lastTyping > 2500){ lastTyping = n; post('chat_typing', { visitor:LS.get('dentik_chat') }).catch(function(){}); } });
    if(LS.get('dentik_chat')){ schedule(); poll(); }
  }
})();
