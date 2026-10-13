/* ======================= پروفایل شخص: «+ جدید» برای همهٔ فرم‌های مرتبط =======================
   در سربرگ فرم شخص یک منوی کوچک: فاکتور فروش، فاکتور خدمات، پیش‌فاکتور، فرم خدمات، دریافت، پرداخت، فاکتور خرید،
   فرصت، تسک، پیامک، دفتر حساب و سوابق — هر کدام با همین شخص پر می‌شود (فرم شخص اول بسته می‌شود). */
function personActionItems(c){
  const L = [], add = (label, js, ok) => { if(ok) L.push([label, js]); };
  const fin = hasPerm('finance') && typeof finCan==='function' && finCan('record');
  add('فاکتور فروش', `openSaleModal(${c.id})`, hasPerm('sales'));
  add('فاکتور خدمات', `openSaleModal(${c.id},null,false,{service:true})`, hasPerm('sales'));
  add('پیش‌فاکتور', `openSaleModal(${c.id},null,false,{docType:'proforma'})`, hasPerm('sales'));
  add('فرم خدمات', `personNewServiceForm(${c.id})`, hasPerm('services') && typeof servicesProcess==='function' && !!servicesProcess());
  add('دریافت', `finEnsure();openFinTxn('new','receipt',{personId:${c.id}})`, fin);
  add('پرداخت', `finEnsure();openFinTxn('new','payment',{personId:${c.id}})`, fin);
  add('فاکتور خرید', `personNewPurchase(${c.id})`, hasPerm('purchasing') && typeof invCan==='function' && invCan('record'));
  add('فرصت فروش', `personNewLead(${c.id})`, hasPerm('marketingLab'));
  add('تسک', `personNewTask(${c.id})`, hasPerm('myMeetingActions') || hasPerm('meetingActionsAdmin'));
  add('پیامک', `openPersonSms(${c.id})`, hasPerm('sms__send') || (state.authUser && state.authUser.roleId==='admin'));
  add('دفتر حساب', `openPartyLedger(${c.id})`, hasPerm('finance'));
  add('سوابق', `openPersonHistory(${c.id})`, true);
  return L;
}
function personActionsBtn(c){
  if(!c) return '';
  return `<button type="button" class="sf-ico pa-btn" title="ثبت برای همین شخص: فاکتور، خدمات، دریافت، پیامک، …" onclick="personActionsOpen(event, ${c.id})">${ICO.plus}</button>`;
}
function personActionsOpen(ev, id){
  ev.stopPropagation();
  const c = CUSTOMERS.find(x=>x.id===+id); if(!c) return;
  document.querySelectorAll('.add-menu-pop').forEach(e=>e.remove());
  const b = ev.currentTarget.getBoundingClientRect(), m = document.createElement('div');
  m.className = 'row-menu-panel add-menu-pop';
  m.style.cssText = `position:fixed;top:${Math.round(b.bottom+6)}px;left:${Math.round(b.left)}px;z-index:2600;min-width:170px`;
  m.innerHTML = `<div class="dl-h" style="padding:4px 10px 6px">برای ${String(c.name||'').replace(/</g,'&lt;')}</div>` + personActionItems(c).map(([label, js])=>`<button type="button" class="row-menu-item" data-js="${js.replace(/"/g,'&quot;')}">${label}</button>`).join('');
  m.addEventListener('click', e=>{ const it = e.target.closest('[data-js]'); if(!it) return; e.stopPropagation(); m.remove(); personActionGo(it.dataset.js); });
  document.body.appendChild(m);
  setTimeout(()=>document.addEventListener('click', function off(){ m.remove(); document.removeEventListener('click', off); }), 0);
}
async function personActionGo(js){
  for(const [open, key] of [[state.customerModal, 'closeCustomerModal'], [state.suppForm, 'closeSupplierProfile'], [state.personHistoryId, 'closePersonHistory']])
    if(open){ const ok = await stdFormClose(key); if(ok===false) return; }
  try{ (new Function(js))(); }catch(e){ console.error(e); }
}
function personNewServiceForm(cid){
  const p = servicesProcess(); if(!p) return;
  const c = CUSTOMERS.find(x=>x.id===+cid);
  openUnifiedRunDraft(p.id);
  /* اولین فیلد «مشتری» فرم خدمات با همین شخص پر می‌شود */
  for(const s of ACTIVITY_RUN_STEPS){ const f = (runStepDef(s).fields||[]).find(f=>f.optionsSource==='customers' || f.type==='customer'); if(f && c){ s.fieldValues = s.fieldValues || {}; s.fieldValues[f.id] = c.name; break; } }
  render();
}
function personNewPurchase(cid){ invEnsure(); openInvPurchase('new'); state.invSupplier = +cid; render(); }
function personNewLead(cid){
  const c = CUSTOMERS.find(x=>x.id===+cid);
  openMkLead('new');
  setTimeout(()=>{ const id = document.getElementById('cc-opp-id'), q = document.getElementById('cc-opp-search'); if(id && c){ id.value = c.id; if(q) q.value = personLabel ? personLabel(c) : c.name; } }, 40);
}
function personNewTask(cid){
  const c = CUSTOMERS.find(x=>x.id===+cid);
  openMeetingActionModal();
  setTimeout(()=>{ const t = document.getElementById('ma2-title'); if(t && !t.value && c) t.value = `پیگیری ${c.name}`; }, 40);
}
/* پیامک تکی */
function openPersonSms(cid){ state.personSms = { id:+cid, text:'' }; render(); setTimeout(()=>{ const t = document.getElementById('psms-text'); if(t) t.focus(); }, 30); }
function closePersonSms(){ state.personSms = null; render(); }
function personSmsHtml(){
  const P = state.personSms; if(!P) return '';
  const c = CUSTOMERS.find(x=>x.id===P.id); if(!c){ state.personSms = null; return ''; }
  return stdFormHtml({ entity:'پیامک', isEdit:true, name:c.name, width:460, z:1400, noPrint:true, saveLabel:'ارسال', onSave:'sendPersonSms()', onClose:'closePersonSms', body:`
    <div class="field"><label>گیرنده</label><div class="tf-static">${String(c.name||'').replace(/</g,'&lt;')} — <span class="num" dir="ltr">${faDigits(c.phone||'—')}</span></div></div>
    <div class="field"><label>متن پیام</label><textarea id="psms-text" rows="5" oninput="state.personSms.text=this.value;const n=document.getElementById('psms-n');if(n)n.textContent=faDigits(String(smsParts(this.value)))+' پیامک'" placeholder="مثلاً: {نام} عزیز، دوچرخهٔ شما آماده تحویل است.">${String(P.text||'').replace(/</g,'&lt;')}</textarea>
      <div class="fin-dim" style="font-size:11px;margin-top:4px"><span id="psms-n">${faDigits(String(smsParts(P.text||'')))} پیامک</span> — «{نام}» با نام شخص جایگزین می‌شود.</div></div>` });
}
async function sendPersonSms(){
  const P = state.personSms; if(!P) return;
  const text = ((document.getElementById('psms-text')||{}).value || '').trim(); if(!text){ alert('متن پیام را بنویسید.'); return; }
  try{ await api('sms_person_send', {method:'POST', body:{ customerId:P.id, text }}); showToast('پیامک ارسال شد'); state.personSms = null; SF_DIRTY.closePersonSms = false; render(); return true; }
  catch(e){ alert(e.message || 'ارسال نشد'); }
}
