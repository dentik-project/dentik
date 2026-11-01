/* ======================= نوار کناری (طراحی تازه) =======================
   بالا: لوگوی جمع‌تر ← یک ردیف چهار آیکون (کاربر، حالت تیره/روشن، ثبت تیکت، اعلان‌ها) ← خط ← یک ردیف مینیمال (جست‌وجوی هوشمند، سال مالی).
   آیکون کاربر با نگه داشتن موس نام کاربر را نشان می‌دهد؛ با کلیک، منوی کاربر باز می‌شود: انتخاب حالت ساده / شیشه‌ای، پروفایل و رمز، خروج. */
const SB_ICO = {
  user:'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5"/></svg>',
  moon:'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>',
  sun:'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  ticket:'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.5-4.6A8 8 0 1 1 21 12z"/><path d="M12 9v6M9 12h6"/></svg>',
  search:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  cal:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
};
const sbLookIs = () => document.documentElement.getAttribute('data-look')==='glass' ? 'glass' : 'classic';
async function sbSaveProfile(){ await saveProfileModal(); if(!state.profileModal) { state.sidebarUserMenuOpen=false; render(); } }
function sbSetLook(v){ if(sbLookIs()!==v) toggleLook(); render(); }
function sbCollapsed(){ try{ return localStorage.getItem('dentik.sbcol')==='1'; }catch(e){ return false; } }
function sbToggleCollapse(){ try{ localStorage.setItem('dentik.sbcol', sbCollapsed() ? '0' : '1'); }catch(e){} render(); }
function sidebar(){
  const fullName = state.authUser ? state.authUser.fullName : '', dark = document.documentElement.getAttribute('data-theme')==='dark';
  const mainItems = menuVisibleItems(), look = sbLookIs();
  const userMenu = state.sidebarUserMenuOpen ? `<div class="row-menu-panel sb-umenu" data-down="1" data-align-start="1" data-btn-id="sb-user-btn" style="visibility:hidden" onclick="event.stopPropagation()">
      <div class="sb-lk"><span>ظاهر</span><div class="sb-seg"><button type="button" class="${look==='classic' ? 'on' : ''}" onclick="sbSetLook('classic')">ساده</button><button type="button" class="${look==='glass' ? 'on' : ''}" onclick="sbSetLook('glass')">شیشه‌ای</button></div></div>
      <div class="sb-f"><label>نام کامل</label><input id="profile-fullname" value="${formEsc(fullName)}"/></div>
      <div class="sb-f"><label>رمز فعلی <i>(برای تغییر رمز)</i></label><input id="cp-current" type="password" autocomplete="current-password"/></div>
      <div class="sb-f"><label>رمز جدید</label><input id="cp-new" type="password" autocomplete="new-password"/></div>
      <div class="sb-f"><label>تکرار رمز جدید</label><input id="cp-confirm" type="password" autocomplete="new-password"/></div>
      <div class="sb-act"><button type="button" class="sb-mi red" onclick="doLogout()">خروج</button><button type="button" class="sb-save" onclick="sbSaveProfile()">ثبت</button></div></div>` : '';
  return `<div class="sidebar ${sbCollapsed() ? 'sb-col' : ''}">
    <button type="button" class="sb-collapse" title="${sbCollapsed() ? 'باز کردن منو' : 'جمع کردن منو'}" onclick="sbToggleCollapse()"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${sbCollapsed() ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'}"/></svg></button>
    <a href="#/${HOME_PAGE}" onclick="event.preventDefault();goHome()" class="sb-logo-a"><img src="dentik.png" alt="dentik" class="logo-img"/></a>
    <div class="sb-top">
      <button type="button" class="sb-ico" title="جست‌وجوی هوشمند (Ctrl+K)" onclick="openGlobalSearch()">${SB_ICO.search}</button>
      <button type="button" id="sb-user-btn" class="sb-ico" title="${formEsc(fullName)}" onclick="event.stopPropagation();toggleSidebarUserMenu()">${ICO.user}</button>${userMenu}
      <button type="button" class="sb-ico" title="حالت تیره / روشن" onclick="toggleTheme();render()">${ICO.moon}</button>
      <button type="button" class="sb-ico" title="ثبت تیکت" onclick="openFeedbackModal()">${ICO.support}</button>
      ${notifBellHtml('sb-ico') || ''}
    </div>
    <div class="logo-divider"></div>
    <div class="sb-ctx">${typeof bizSelectHtml==='function' ? bizSelectHtml() : ''}<select class="sb-sel" title="سال مالی" onchange="setFiscalYear(this.value)">${fiscalYears().reverse().map(y=>`<option ${y===fiscalYear()?'selected':''} value="${y}">${faDigits(y)}</option>`).join('')}</select></div>
    ${state.globalSearchOpen && gsInline() ? sbSearchHtml() : ''}
    ${mainItems.filter(x=>!NAV_BOTTOM.includes(x.page)).map(x=>menuLinkHtml(x, 'nav-item')).join('')}
    ${mainItems.some(x=>NAV_BOTTOM.includes(x.page)) ? `<div class="nav-bottom">${mainItems.filter(x=>NAV_BOTTOM.includes(x.page)).map(x=>menuLinkHtml(x, 'nav-item')).join('')}</div>` : ''}
  </div>`;
}
