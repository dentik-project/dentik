import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const b = await chromium.launch(); const p = await (await b.newContext({viewport:{width:1366,height:900}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
await p.goto('http://127.0.0.1:8097/index.php'); await p.waitForTimeout(800);
await p.fill('#login-username',process.argv[2]||'zztest'); await p.fill('#login-password','zz1234'); await p.keyboard.press('Enter'); await p.waitForTimeout(6000);
console.log(await p.evaluate(()=>{ const out={perms:(state.authUser.permissions||[]).length, menu:[...document.querySelectorAll('.sidebar a, .nav-item, nav a')].map(e=>e.textContent.trim()).filter(Boolean).slice(0,40)};
 out.tabs={}; try{ Object.keys(DOMAINS).forEach(d=>{ const t=DOMAINS[d].tabs.filter(x=>{ try{return x[2]();}catch(e){return 'ERR';} }).map(x=>x[0]); if(t.length) out.tabs[d]=t; }); }catch(e){ out.err=String(e); } return out; }));
console.log(errs); await b.close();
