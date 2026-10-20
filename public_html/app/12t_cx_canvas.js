/* ======================= برندینگ › تجربه مشتری (بوم CX) =======================
   جدول ساده: سه ردیف «قبل / حین / بعد» از خرید؛ ستون‌ها: نقطهٔ تماس، درد، تجربهٔ پیشنهادی. هر خانه متن آزاد است. */
let CX = { rows:null, busy:false };
const CX_PHASES = [['before', 'قبل از خرید', 'آگاهی و بررسی'], ['during', 'حین خرید', 'انتخاب، پرداخت و تحویل'], ['after', 'بعد از خرید', 'استفاده، خدمات و گارانتی']];
function cxLoad(){
  if(CX.rows || CX.busy) return; CX.busy = true;
  api('cx_canvas_get').then(r=>{ CX.rows = {}; (r||[]).forEach(x=>{ CX.rows[x.phase] = x; }); }).catch(e=>{ CX.rows = {}; showToast(e.message||'خطا'); }).finally(()=>{ CX.busy = false; render(); });
}
function pageCxCanvas(tabs){
  cxLoad();
  const ed = perm('brand.edit'), R = CX.rows || {};
  const cell = (ph, f, ph2) => { const v = ((R[ph]||{})[f]) || ''; return ed ? `<textarea id="cx-${ph}-${f}" rows="4" placeholder="${ph2}" oninput="this.style.height='auto';this.style.height=this.scrollHeight+'px'">${String(v).replace(/</g, '&lt;')}</textarea>` : `<div class="cx-t">${String(v).replace(/</g, '&lt;').replace(/\n/g, '<br>') || '<span class="fin-dim">—</span>'}</div>`; };
  const last = Object.values(R).map(x=>x.updated_at).filter(Boolean).sort().pop();
  const body = `<div class="cx-wrap"><table class="cx"><thead><tr><th class="cx-ph"></th><th>نقطهٔ تماس</th><th>درد</th><th>تجربهٔ پیشنهادی</th></tr></thead><tbody>
    ${CX_PHASES.map(([ph, l, sub])=>`<tr><th class="cx-ph"><b>${l}</b><span>${sub}</span></th><td>${cell(ph, 'touchpoint', 'مثلاً سایت، چت، تماس، پیامک…')}</td><td>${cell(ph, 'pain', 'مشتری در این مرحله با چه مشکلی روبه‌رو می‌شود؟')}</td><td>${cell(ph, 'proposal', 'چه تجربه‌ای باید بسازیم؟')}</td></tr>`).join('')}
    </tbody></table>
    ${ed ? `<div class="cx-save"><button class="btn" onclick="cxSave()">ذخیره</button></div>` : ''}
    ${last ? `<div class="dt-updated">آخرین ذخیره ${isoToFaDateTime(last).date}</div>` : ''}</div>`;
  return pageShell({ title:'برندینگ', tabs, body: CX.rows ? body : '<div class="tf-note">در حال خواندن…</div>' });
}
async function cxSave(){
  const rows = {}; CX_PHASES.forEach(([ph])=>{ rows[ph] = {}; ['touchpoint', 'pain', 'proposal'].forEach(f=>{ rows[ph][f] = (document.getElementById(`cx-${ph}-${f}`)||{}).value || ''; }); });
  try{ await api('cx_canvas_save', {method:'POST', body:{ rows }}); CX.rows = null; showToast('ذخیره شد'); render(); }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
