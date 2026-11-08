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
  /* شمارهٔ موبایل: ارقام فارسی/عربی/انگلیسی پذیرفته می‌شود؛ همیشه انگلیسی و به شکل 09xxxxxxxxx برمی‌گردد (نامعتبر = رشتهٔ خالی) */
  function normMobile(v){
    var d = String(v||'').replace(/[۰-۹]/g, function(c){ return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); }).replace(/[٠-٩]/g, function(c){ return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }).replace(/\D/g, '');
    if(d.slice(0,4)==='0098') d = d.slice(4); else if(d.slice(0,2)==='98' && d.length===12) d = d.slice(2);
    if(d.length===10 && d.charAt(0)==='9') d = '0' + d;
    return /^09\d{9}$/.test(d) ? d : '';
  }
  var MOBILE_ERR = 'شمارهٔ موبایل را درست وارد کنید (۱۱ رقم، مثل ۰۹۱۲۱۲۳۴۵۶۷)';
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
      + '.dkw-fab{position:fixed;bottom:20px;right:20px;width:58px;height:58px;border-radius:50%;background:'+col+';color:#fff;border:0;border:2px solid #fff;box-shadow:0 0 0 3px rgba(255,255,255,.28),0 8px 24px rgba(0,0,0,.35);cursor:pointer;z-index:2147483000;display:flex;align-items:center;justify-content:center;transition:transform .2s}.dkw-fab:hover{transform:scale(1.06)}.dkw-fab.pulse{animation:dkwp 1.6s ease-out 2}@keyframes dkwp{0%{box-shadow:0 0 0 2px #fff,0 0 0 2px rgba(255,255,255,.7),0 8px 24px rgba(0,0,0,.35)}100%{box-shadow:0 0 0 2px #fff,0 0 0 18px rgba(255,255,255,0),0 8px 24px rgba(0,0,0,.35)}}'
      + '.dkw-fab svg{width:26px;height:26px}.dkw-badge{position:absolute;top:-2px;left:-2px;background:#E53935;color:#fff;border-radius:999px;font-size:11px;min-width:20px;height:20px;padding:0 5px;display:flex;align-items:center;justify-content:center}'
      + '.dkw-panel{background:linear-gradient(160deg,#e9eef6 0%,#f6f1ea 55%,#e6f1ec 100%) !important;position:fixed;bottom:84px;right:20px;width:340px;max-width:calc(100vw - 24px);height:480px;max-height:calc(100vh - 104px);background:#fff;border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.22);z-index:2147483000;display:flex;flex-direction:column;overflow:hidden}'
      + '.dkw-head{background:'+col+';color:#fff;padding:9px 12px;display:flex;align-items:center;gap:8px;flex:none}.dkw-head b{font-size:13px;font-weight:700}.dkw-head span{font-size:11px;opacity:.75;flex:1}.dkw-x{background:none;border:0;color:#fff;font-size:22px;cursor:pointer;line-height:1;padding:0 2px;order:3}'
      + '.dkw-body{flex:1;overflow-y:auto;padding:10px;background:transparent;display:flex;flex-direction:column;gap:4px;-webkit-overflow-scrolling:touch}'
      + '.dkw-b{max-width:84%;padding:5px 10px;border-radius:12px;font-size:13px;line-height:1.7;white-space:pre-wrap;word-wrap:break-word}.dkw-b{-webkit-backdrop-filter:blur(12px) saturate(160%);backdrop-filter:blur(12px) saturate(160%);box-shadow:0 2px 10px rgba(20,20,40,.08)}.dkw-b{-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none}.dkw-b.v{align-self:flex-start;background:#111;color:#fff;border:0;border-bottom-right-radius:4px}.dkw-b.a{align-self:flex-end;background:#fff;color:#111;border:1px solid #e6e6e6;border-bottom-left-radius:4px}.dkw-b.s{align-self:center;font-size:11.5px;color:#777;background:none;padding:2px}'
      + '.dkw-typing{display:flex;gap:4px;padding:10px 12px;width:50px}.dkw-typing i{width:6px;height:6px;border-radius:50%;background:#999;animation:dkwt 1.1s infinite ease-in-out}.dkw-typing i:nth-child(2){animation-delay:.18s}.dkw-typing i:nth-child(3){animation-delay:.36s}@keyframes dkwt{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-4px);opacity:1}}'
      + '.dkw-tz{position:fixed;bottom:92px;right:20px;max-width:240px;background:#fff;color:#111;border-radius:16px;border-bottom-right-radius:4px;box-shadow:0 10px 30px rgba(0,0,0,.22);padding:11px 30px 11px 14px;font-size:13px;line-height:1.7;z-index:2147483000;cursor:pointer;direction:rtl;opacity:0;transform:translateY(10px) scale(.96);transition:opacity .35s,transform .35s;pointer-events:none}.dkw-tz.on{opacity:1;transform:none;pointer-events:auto}.dkw-tz b{display:block;font-size:13px;margin-bottom:1px}.dkw-tzx{position:absolute;top:6px;left:8px;width:20px;height:20px;border-radius:50%;border:0;background:rgba(0,0,0,.07);color:#444;font-size:14px;line-height:1;cursor:pointer;padding:0}.dkw-tzx:hover{background:rgba(0,0,0,.14)}'
      + '@media(prefers-reduced-motion:reduce){.dkw-tz,.dkw-fab{transition:none}.dkw-fab.pulse{animation:none}}'
      + '.dkw-emo{flex:none;width:28px;height:28px;border-radius:50%;border:0;background:transparent;color:#555;font-size:17px;line-height:1;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center}.dkw-emo:hover{background:rgba(0,0,0,.06)}'
      + '.dkw-emop{position:absolute;bottom:52px;right:10px;left:10px;background:#fff;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.2);padding:8px;display:none;grid-template-columns:repeat(8,1fr);gap:2px;z-index:3}.dkw-emop.on{display:grid}.dkw-emop button{border:0;background:transparent;font-size:19px;line-height:1.5;border-radius:8px;cursor:pointer;padding:0}.dkw-emop button:hover{background:#f0f0f0}'
      + '.dkw-in{position:relative}'
      + '.dkw-ed{display:inline-block;cursor:pointer;opacity:.6;margin-right:8px;font-size:10.5px;text-decoration:none}.dkw-ed:hover{opacity:1}.dkw-et{width:100%;min-width:160px;border:1px solid rgba(0,0,0,.15);border-radius:8px;padding:4px 6px;font-size:13px;resize:none;background:#fff;color:#111}.dkw-eb{display:flex;gap:12px;font-size:11.5px;margin-top:3px}.dkw-eb a{cursor:pointer}'
      + '.dkw-b .t{display:inline-block;font-size:9.5px;opacity:.55;margin-right:8px;vertical-align:bottom}'
      + '.dkw-in{padding:6px 10px 10px;background:transparent;border-top:0;flex:none}.dkw-field{display:flex;align-items:flex-end;gap:4px;border:1px solid rgba(255,255,255,.85);border-radius:20px;background:rgba(255,255,255,.5);-webkit-backdrop-filter:blur(14px) saturate(170%);backdrop-filter:blur(14px) saturate(170%);box-shadow:0 4px 16px rgba(20,30,60,.1);padding:3px 4px}.dkw-field:focus-within{background:rgba(255,255,255,.78)}.dkw-field textarea{flex:1 1 auto;min-width:0;display:block;resize:none;height:30px;max-height:100px;border:0;outline:none;background:transparent;padding:5px 8px;font-size:13px;line-height:1.6;color:#111;direction:rtl}'
      + '.dkw-send{flex:none;width:28px;height:28px;border-radius:50%;border:0;background:#111;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.dkw-send svg{width:15px;height:15px}'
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
      var mob = normMobile(v('mobile')); if(!mob){ m.className = 'dkw-msg err'; m.textContent = MOBILE_ERR; return; }
      b.disabled = true; m.className = 'dkw-msg'; m.textContent = '';
      post('form', { kind:f.getAttribute('data-kind'), name:v('name'), mobile:mob, product:v('product'), website:v('website'), page:location.href, visitor: LS.get('dentik_chat') || '' })
        .then(function(r){ m.className = 'dkw-msg ok'; m.textContent = r.message || 'ثبت شد'; f.reset(); if(done) done(); })
        .catch(function(err){ m.className = 'dkw-msg err'; m.textContent = err.message; })
        .then(function(){ b.disabled = false; });
    });
  }
  /* تشخیص تیره یا روشن بودن پس‌زمینهٔ خودِ سایت: اولین پس‌زمینهٔ غیرشفاف بالادست؛ اگر نبود، از رنگ متن سایت (متن روشن = پس‌زمینهٔ تیره) */
  function dkLum(c){ var m = /rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)(?:[ ,\/]+([\d.]+))?/.exec(c||''); if(!m) return null; var a = m[4]===undefined ? 1 : +m[4]; return { l:(0.2126*m[1] + 0.7152*m[2] + 0.0722*m[3]) / 255, a:a }; }
  function dkSiteDark(el){
    try{
      for(var n = el; n && n.nodeType===1; n = n.parentElement){ var v = dkLum(getComputedStyle(n).backgroundColor); if(v && v.a > 0.5) return v.l < 0.5; }
      var t = dkLum(getComputedStyle(el).color); if(t) return t.l > 0.6;
    }catch(e){}
    return false;
  }
  /* ---- فرم‌ساز: <div class="dentik-form" data-form="کد"></div> ---- */
  function dkForm(el){
    var code = el.getAttribute('data-form'); if(!code || el.__dkf) return; el.__dkf = 1;
    post('form_def', { code:code }).then(function(d){
      var S = d.settings || {}, acc = S.accent || '#111111', rad = (S.radius==null ? 12 : +S.radius), dark = S.theme==='dark' ? true : dkSiteDark(el);   /* «روشن» و «خودکار» هر دو با پس‌زمینهٔ سایت هماهنگ می‌شوند */
      var root = el.attachShadow ? el.attachShadow({ mode:'open' }) : el;
      var fnt = S.font==='system' ? 'Tahoma,"Segoe UI",sans-serif' : S.font==='dentik' ? "'Vazirmatn',Tahoma,sans-serif" : 'inherit';
      if(S.font==='dentik' && !document.getElementById('dk-vazir')){ var lk = document.createElement('link'); lk.id = 'dk-vazir'; lk.rel = 'stylesheet'; lk.href = 'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300..700&display=swap'; document.head.appendChild(lk); }
      var bd = dark ? 'rgba(255,255,255,.16)' : '#e4e4e4', bg = dark ? 'rgba(255,255,255,.06)' : '#fff';
      var css = ':host{all:initial;display:block}*{box-sizing:border-box}.f{direction:rtl;font-family:'+fnt+';font-size:14px;line-height:1.75;color:'+(dark?'#ececec':'#1b1b1b')+';background:'+(dark&&S.theme==='dark'?'#1c1c1e':'transparent')+';'+(dark&&S.theme==='dark'?'padding:18px;':'')+'border-radius:'+(rad+4)+'px;max-width:520px}'
        + '.f h3{margin:0 0 2px;font-size:17px;font-weight:700}.f .d{margin:0 0 14px;font-size:12.5px;opacity:.7}.g{display:flex;flex-wrap:wrap;gap:10px}.w{flex:1 1 100%;min-width:0}.w.h{flex:1 1 calc(50% - 5px)}'
        + 'label.l{display:block;font-size:12px;font-weight:500;margin-bottom:3px;opacity:.85}.r{color:#d33;margin-right:3px}.hp{font-size:11.5px;opacity:.6;margin-top:2px}'
        + 'input[type=text],input[type=tel],input[type=email],input[type=number],input[type=date],select,textarea{width:100%;font:inherit;font-size:13.5px;color:inherit;background:'+bg+';border:1px solid '+bd+';border-radius:'+rad+'px;padding:7px 11px;outline:none;-webkit-appearance:none;appearance:none;transition:border-color .15s,box-shadow .15s}'
        + 'textarea{min-height:74px;resize:vertical}input:focus,select:focus,textarea:focus{border-color:'+acc+';box-shadow:0 0 0 3px '+acc+'1f}.o{display:flex;align-items:center;gap:8px;font-size:13.5px;margin:4px 0;cursor:pointer}.o input{width:auto;accent-color:'+acc+'}'
        + '.b{margin-top:14px;display:inline-block;width:auto;font:inherit;font-weight:600;font-size:13.5px;color:#fff;background:'+acc+';border:0;border-radius:'+rad+'px;padding:7px 22px;cursor:pointer;transition:opacity .15s,transform .15s}.b:hover{opacity:.9}.b:active{transform:scale(.98)}.b[disabled]{opacity:.55;cursor:default}'
        + '.m{margin-top:10px;font-size:13px;min-height:1.2em}.m.ok{color:#2E7D46;font-weight:600}.m.err{color:#c0392b}.hpx{position:absolute;opacity:0;height:0;width:0;padding:0;border:0;overflow:hidden;pointer-events:none}@media(max-width:480px){.w.h{flex-basis:100%}}'
        ;
      var fh = function(f){
        var id = 'k_'+f.id, req = f.required ? '<span class="r">*</span>' : '', lab = f.label ? '<label class="l" for="'+id+'">'+esc(f.label)+req+'</label>' : '', opts = f.options||[], ph = esc(f.placeholder||''), c = '';
        if(f.type==='textarea') c = '<textarea id="'+id+'" name="'+f.id+'" placeholder="'+ph+'"></textarea>';
        else if(f.type==='select') c = '<select id="'+id+'" name="'+f.id+'"><option value="">'+(ph||'انتخاب کنید')+'</option>'+opts.map(function(o){ return '<option>'+esc(o)+'</option>'; }).join('')+'</select>';
        else if(f.type==='radio') c = opts.map(function(o){ return '<label class="o"><input type="radio" name="'+f.id+'" value="'+esc(o)+'"/>'+esc(o)+'</label>'; }).join('');
        else if(f.type==='checkbox') c = opts.map(function(o){ return '<label class="o"><input type="checkbox" name="'+f.id+'" value="'+esc(o)+'"/>'+esc(o)+'</label>'; }).join('');
        else if(f.type==='consent') return '<div class="w'+(f.width==='half'?' h':'')+'"><label class="o"><input type="checkbox" name="'+f.id+'" value="1"/>'+esc(f.label)+req+'</label></div>';
        else c = '<input id="'+id+'" name="'+f.id+'" type="'+(f.type==='mobile'?'tel':f.type==='email'?'email':f.type==='number'?'text':f.type==='date'?'date':'text')+'" placeholder="'+ph+'"'+(f.type==='mobile'||f.type==='number'?' inputmode="'+(f.type==='mobile'?'tel':'decimal')+'" dir="ltr" style="text-align:right"':'')+(f.type==='email'?' dir="ltr" style="text-align:right"':'')+'/>';
        return '<div class="w'+(f.width==='half'?' h':'')+'">'+(f.type==='radio'||f.type==='checkbox' ? lab.replace(' for="'+id+'"','') : lab)+c+(f.help?'<div class="hp">'+esc(f.help)+'</div>':'')+'</div>';
      };
      root.innerHTML = '<style>'+css+'</style><form class="f" novalidate>'+(S.title?'<h3>'+esc(S.title)+'</h3>':'')+(S.desc?'<p class="d">'+esc(S.desc)+'</p>':'')
        + '<div class="g">'+(d.fields||[]).map(fh).join('')+'</div><input class="hpx" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"/>'
        + '<button class="b" type="submit">'+esc(S.button||'ارسال')+'</button><div class="m" role="status"></div></form>';
      var f = root.querySelector('form'), msg = f.querySelector('.m'), btn = f.querySelector('.b');
      f.addEventListener('submit', function(e){
        e.preventDefault(); var vals = {};
        (d.fields||[]).forEach(function(fl){ var els = f.querySelectorAll('[name="'+fl.id+'"]');
          if(fl.type==='checkbox') vals[fl.id] = Array.prototype.filter.call(els, function(x){ return x.checked; }).map(function(x){ return x.value; });
          else if(fl.type==='radio') { var r = Array.prototype.filter.call(els, function(x){ return x.checked; })[0]; vals[fl.id] = r ? r.value : ''; }
          else if(fl.type==='consent') vals[fl.id] = els[0] && els[0].checked ? 1 : 0;
          else vals[fl.id] = els[0] ? els[0].value : ''; });
        var bad = (d.fields||[]).filter(function(fl){ return fl.type==='mobile' && vals[fl.id] && !normMobile(vals[fl.id]); })[0];
        if(bad){ msg.className = 'm err'; msg.textContent = MOBILE_ERR; return; }
        (d.fields||[]).forEach(function(fl){ if(fl.type==='mobile' && vals[fl.id]) vals[fl.id] = normMobile(vals[fl.id]); });
        btn.disabled = true; msg.className = 'm'; msg.textContent = '';
        post('form_submit', { code:code, values:vals, page:location.href, website:(f.querySelector('[name=website]')||{}).value||'' })
          .then(function(r){ msg.className = 'm ok'; msg.textContent = r.message || 'ثبت شد'; f.reset(); if(r.redirect) setTimeout(function(){ location.href = r.redirect; }, 1200); })
          .catch(function(err){ msg.className = 'm err'; msg.textContent = err.message; })
          .then(function(){ btn.disabled = false; });
      });
    }).catch(function(){});
  }
  window.dentikForms = function(){ Array.prototype.forEach.call(document.querySelectorAll('.dentik-form[data-form]'), dkForm); };
  function forms(){
    window.dentikForms();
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
      + '<div class="dkw-in"><div class="dkw-emop" role="listbox" aria-label="ایموجی"></div><div class="dkw-field"><button class="dkw-emo" type="button" aria-label="ایموجی">☺</button><textarea rows="1" placeholder="سوال خود را بپرسید…"></textarea><button class="dkw-send" type="button" aria-label="ارسال"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button></div></div>';
    /* ویجت داخل Shadow DOM: استایل قالب سایت (دکمه، فیلد، ...) به آن نفوذ نمی‌کند */
    var host = document.createElement('div'); host.className = 'dkw-host'; host.style.cssText = 'all:initial;font-family:Vazirmatn,Tahoma,"Segoe UI",sans-serif';
    var root = host.attachShadow ? host.attachShadow({ mode:'open' }) : host;
    var st = document.createElement('style');
    st.textContent = ':host{all:initial;font-family:Vazirmatn,Tahoma,"Segoe UI",sans-serif}*{box-sizing:border-box}button,textarea,input{font:inherit;margin:0;letter-spacing:normal;text-transform:none;-webkit-appearance:none;appearance:none}button{background:none;border:0;padding:0;cursor:pointer;color:inherit}.dkw-panel,.dkw-panel *{font-family:inherit;line-height:1.6}' + CSSTXT;
    /* فونت دنتیک (وزیرمتن): ویجت داخل Shadow DOM است و فونت سایت را به ارث نمی‌برد؛ فونت در خود صفحه بارگذاری می‌شود و داخل ویجت هم کار می‌کند */
    if(!document.getElementById('dk-vazir')){ var lk = document.createElement('link'); lk.id = 'dk-vazir'; lk.rel = 'stylesheet'; lk.href = 'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700&display=swap'; document.head.appendChild(lk); }
    var tz = document.createElement('div'); tz.className = 'dkw dkw-tz'; tz.setAttribute('role', 'status');
    tz.innerHTML = '<button class="dkw-tzx" type="button" aria-label="بستن پیام">×</button><b>سلام 👋</b>'+esc(CFG.teaser || 'سؤالی دارید؟ همین‌جا با ما گفتگو کنید.');
    root.appendChild(st); root.appendChild(tz); root.appendChild(fab); root.appendChild(panel); document.body.appendChild(host);
    var body = panel.querySelector('.dkw-body'), ta = panel.querySelector('textarea'), badge = fab.querySelector('.dkw-badge'), inbar = panel.querySelector('.dkw-in');
    var bubble = function(cls, html){ var d = document.createElement('div'); d.className = 'dkw-b ' + cls; d.innerHTML = html; if(typingEl && typingEl.parentNode) body.insertBefore(d, typingEl); else body.appendChild(d); body.scrollTop = body.scrollHeight; return d; };
    /* پیام کوتاهِ دعوت به گفتگو: چند ثانیه بعد از ورود، یک‌بار؛ بستنی، و تا ۲۴ ساعت دوباره نمی‌آید */
    var tzDone = +(LS.get('dentik_tz') || 0) > Date.now() - 864e5;
    function hideTz(remember){ tz.classList.remove('on'); if(remember){ LS.set('dentik_tz', String(Date.now())); tzDone = true; } }
    if(!tzDone && !LS.get('dentik_chat')){
      setTimeout(function(){ if(open || tzDone) return; tz.classList.add('on'); fab.classList.add('pulse'); setTimeout(function(){ fab.classList.remove('pulse'); }, 3400); }, 7000);
    }
    tz.querySelector('.dkw-tzx').addEventListener('click', function(e){ e.stopPropagation(); hideTz(true); });
    tz.addEventListener('click', function(){ hideTz(true); fab.click(); });
    /* ایموجی */
    var emoBtn = panel.querySelector('.dkw-emo'), emoP = panel.querySelector('.dkw-emop');
    emoP.innerHTML = ['😀','😃','😄','😁','😊','🙂','😉','😍','😘','🤗','🤔','😅','😂','🤣','😢','😭','😮','😎','🙏','👍','👌','👏','🙌','💪','❤️','💙','🔥','✨','🎉','✅','⭐','👋'].map(function(e){ return '<button type="button" aria-label="'+e+'">'+e+'</button>'; }).join('');
    emoBtn.addEventListener('click', function(e){ e.stopPropagation(); emoP.classList.toggle('on'); });
    emoP.addEventListener('click', function(e){ var b = e.target.closest && e.target.closest('button'); if(!b) return; var s0 = ta.selectionStart || ta.value.length, s1 = ta.selectionEnd || s0; ta.value = ta.value.slice(0, s0) + b.textContent + ta.value.slice(s1); ta.focus(); var pos = s0 + b.textContent.length; try{ ta.setSelectionRange(pos, pos); }catch(x){} emoP.classList.remove('on'); ta.dispatchEvent(new Event('input')); });
    panel.addEventListener('click', function(e){ if(!emoP.contains(e.target) && e.target!==emoBtn) emoP.classList.remove('on'); });
    var time = function(t){ var m = String(t||'').match(/(\d{2}):(\d{2})/); return m ? fa(m[1]+':'+m[2]) : ''; };
    /* «در حال تایپ…» کارشناس: سه نقطهٔ متحرک ته گفتگو */
    function showTyping(on){
      if(on){ if(!typingEl){ typingEl = document.createElement('div'); typingEl.className = 'dkw-b a dkw-typing'; typingEl.innerHTML = '<i></i><i></i><i></i>'; }
        if(!typingEl.parentNode){ body.appendChild(typingEl); body.scrollTop = body.scrollHeight; } }
      else if(typingEl && typingEl.parentNode) typingEl.parentNode.removeChild(typingEl);
    }
    /* اول نام و شماره؛ همان لحظه گفتگو، شخص و فرصت ساخته می‌شود */
    var pending = [], formShown = false;
    function startForm(){
      if(formShown) return; formShown = true;
      inbar.style.display = 'none';
      var d = document.createElement('div'); d.className = 'dkw-lead';
      d.innerHTML = '<div style="font-size:13px;line-height:1.9;margin-bottom:8px">برای ادامهٔ گفتگو، لطفاً نام و شمارهٔ تماس‌تان را وارد کنید.</div>'
        + '<form class="dkw dkw-form" novalidate><input name="name" placeholder="نام و نام خانوادگی" autocomplete="name" required/>'
        + '<input name="mobile" placeholder="تلفن همراه" inputmode="tel" autocomplete="tel" dir="ltr" style="text-align:right" required/>'
        + '<div class="dkw-hp" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"/></div>'
        + '<button type="submit" class="dkw-btn">شروع گفتگو</button><div class="dkw-msg"></div></form>';
      body.appendChild(d);
      var f = d.querySelector('form');
      f.addEventListener('submit', function(e){
        e.preventDefault();
        var b = f.querySelector('button'), m = f.querySelector('.dkw-msg'), v = function(n){ return (f.querySelector('[name='+n+']')||{}).value || ''; };
        var mob = normMobile(v('mobile')); if(!mob){ m.className = 'dkw-msg err'; m.textContent = MOBILE_ERR; return; }
        b.disabled = true; m.className = 'dkw-msg'; m.textContent = '';
        post('chat_start', { visitor:LS.get('dentik_chat') || '', name:v('name'), mobile:mob, website:v('website'), page:location.href, ref:document.referrer })
          .then(function(r){ if(r.visitor) LS.set('dentik_chat', r.visitor); hasContact = true; formShown = false; d.remove(); inbar.style.display = ''; ta.focus(); schedule();
            var q = pending.slice(); pending = [];
            (function nxt(){ var t = q.shift(); if(t===undefined){ poll(); return; }
              post('chat_send', { visitor:LS.get('dentik_chat') || '', text:t, since:since, page:location.href, ref:document.referrer }).then(function(x){ (x.messages||[]).forEach(add); nxt(); }).catch(function(){ nxt(); }); })(); })
          .catch(function(err){ m.className = 'dkw-msg err'; m.textContent = err.message; b.disabled = false; });
      });
    }
    function add(m){
      since = Math.max(since, +m.id);
      if(m.sender==='visitor' && m.kind!=='form') ta.placeholder = 'پیام…';
      if(m.kind==='form'){ return; }
      showTyping(false);
      var d = bubble(m.sender==='visitor' ? 'v' : 'a', ''); d.setAttribute('data-id', m.id); d.__m = m; paint(d);
    }
    /* محتوای حباب: متن + «edited» + ساعت؛ پیام‌های خودِ بازدیدکننده با ✎ قابل ویرایش‌اند */
    function paint(d){
      var m = d.__m; if(!m) return;
      d.innerHTML = '<span class="dkw-tx">'+esc(m.text)+'</span><span class="t">'+(m.edited_at ? 'edited · ' : '')+time(m.created_at)+'</span>'
        + (m.sender==='visitor' && m.kind==='text' ? '<a class="dkw-ed" role="button" title="ویرایش پیام">✎ ویرایش</a>' : '');
      var e = d.querySelector('.dkw-ed'); if(e) e.addEventListener('click', function(){ edit(d); });
    }
    function edit(d){
      var m = d.__m; d.innerHTML = '<textarea class="dkw-et" rows="2">'+esc(m.text)+'</textarea><span class="dkw-eb"><a class="dkw-es">ثبت</a><a class="dkw-ec">انصراف</a></span>';
      var t = d.querySelector('textarea'); t.focus();
      var done = function(){ paint(d); };
      d.querySelector('.dkw-ec').addEventListener('click', done);
      var save = function(){ var v = t.value.trim(); if(!v || v===m.text){ done(); return; }
        post('chat_edit', { visitor:LS.get('dentik_chat'), id:m.id, text:v }).then(function(){ m.text = v; m.edited_at = new Date().toISOString(); paint(d); }).catch(function(err){ done(); bubble('s', esc(err.message)); }); };
      d.querySelector('.dkw-es').addEventListener('click', save);
      t.addEventListener('keydown', function(ev){ if(ev.key==='Enter' && !ev.shiftKey){ ev.preventDefault(); save(); } else if(ev.key==='Escape') done(); });
    }
    function applyEdits(list){ (list||[]).forEach(function(e){ var d = body.querySelector('[data-id="'+e.id+'"]'); if(d && d.__m && (d.__m.text!==e.text || !d.__m.edited_at) && !d.querySelector('textarea')){ d.__m.text = e.text; d.__m.edited_at = e.edited_at; paint(d); } }); }
    function poll(){
      if(!LS.get('dentik_chat')) return;
      post('chat_poll', { visitor:LS.get('dentik_chat'), since:since, open:open?1:0 }).then(function(r){
        if(open){ (r.messages||[]).forEach(add); applyEdits(r.edits); showTyping(!!r.typing); }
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
      /* اول فقط پیام خوش‌آمد؛ بعد از اولین پیام مشتری فرم نام و شماره می‌آید */
      if(!v){ hasContact = false; bubble('a', esc(CFG.greeting)); return; }
      post('chat_open', { visitor:v }).then(function(r){
        if(!r.visitor){ LS.set('dentik_chat', ''); hasContact = false; bubble('a', esc(CFG.greeting)); return; }
        hasContact = !!r.hasContact; bubble('a', esc(CFG.greeting)); (r.messages||[]).forEach(add);
        if(!hasContact && (r.messages||[]).some(function(m){ return m.sender==='visitor' && m.kind!=='form'; })) startForm();
      }).catch(function(){ bubble('a', esc(CFG.greeting)); });
    }
    function send(){
      var t = ta.value.trim(); if(!t) return; ta.value = ''; ta.style.height = ''; ta.focus();
      if(!hasContact){ bubble('v', esc(t)); pending.push(t); startForm(); return; }
      var tmp = bubble('v', esc(t)); tmp.style.opacity = '.6';
      post('chat_send', { visitor:LS.get('dentik_chat') || '', text:t, since:since, page:location.href, ref:document.referrer }).then(function(r){
        tmp.remove(); if(r.visitor) LS.set('dentik_chat', r.visitor);
        (r.messages||[]).forEach(add); poll();
      }).catch(function(err){ tmp.remove(); bubble('s', esc(err.message)); });
    }
    fab.addEventListener('click', function(){ hideTz(true); open = !open; panel.style.display = open ? 'flex' : 'none'; lock(); if(open){ badge.style.display = 'none'; if(!loaded){ loaded = true; first(); } else poll(); ta.focus(); } schedule(); });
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
