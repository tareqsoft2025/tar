/* أدوات عامة: البحث الشامل، زر الرجوع في أندرويد، النسخ الاحتياطي المشفّر، الإبلاغ عن مشكلة */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const B = window.AndroidBridge;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const icon = (n) => `<svg class="ic"><use href="#i-${n}"/></svg>`;
  // تطبيع نص عربي للبحث: بلا تشكيل، توحيد الألف والياء والهاء
  const norm = (s) => String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');

  /* ---------- البحث الشامل ---------- */
  const ov = el('div', 'gs-ov'); ov.id = 'gsOv'; ov.hidden = true;
  ov.innerHTML = `<div class="gs-top"><button type="button" class="icon-btn" id="gsClose" aria-label="إغلاق">${icon('back')}</button><input id="gsQ" type="search" placeholder="ابحث عن موظف أو أداة أو أمر…" enterkeyhint="search" autocomplete="off"></div><div id="gsRes" class="gs-res"></div>`;
  document.body.appendChild(ov);
  const hrCmds = () => [
    ['اللوحة: اليوم', 'الموارد البشرية', () => window.hrGoTab('dash')], ['الفريق والموظفون', 'الموارد البشرية', () => window.hrGoTab('emp')],
    ['الطلبات (إجازات ومغادرات ومهام)', 'الموارد البشرية', () => { window.hrGoTab('lv'); }], ['الإجراءات حسب السياسة', 'الموارد البشرية', () => window.hrGoTab('act')],
    ['بلا تسجيل (فلاتر القسم والسلم والتاريخ)', 'الموارد البشرية', () => window.hrGoTab('unreg')], ['التقارير والحضور', 'الموارد البشرية', () => window.hrGoTab('att')],
    ['تصدير تقرير Excel', 'الموارد البشرية', () => window.hrExport()], ['إعدادات الموارد البشرية والعطل الرسمية', 'الموارد البشرية', () => window.hrGoTab('set')]
  ].map(([t, s, run]) => ({ t, s, ic: 'users', run, n: norm(t + ' ' + s) }));
  function toolItems() {
    return [...document.querySelectorAll('#tab-more .hub-card')].map((b) => { const t = (b.querySelector('b') || {}).textContent || ''; return { t: t.trim(), s: 'أداة', ic: 'grid', run: () => b.click(), n: norm(t) }; }).filter((x) => x.t);
  }
  function empItems(q) {
    if (!window.HR || !q) return [];
    let l = []; try { l = HR.employees(); } catch (e) { l = []; }
    return l.filter((e) => norm([e.name, e.nameEn, e.empId, e.dept, e.pos, e.nid].join(' ')).includes(q)).slice(0, 8)
      .map((e) => ({ id: e.id, t: e.name, s: [e.pos, e.dept].filter(Boolean).join(' · ') || 'موظف', ini: String(e.name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join(''), st: e.active === false ? 'منتهية الخدمة' : '', n: '' }));
  }
  function draw(raw) {
    const q = norm(raw.trim()), box = $('gsRes'); box.innerHTML = '';
    const pool = toolItems().concat(hrCmds());
    const hits = q ? pool.filter((x) => x.n.includes(q)) : [];
    const emps = empItems(q);
    const empCard = (x) => {
      const c = el('div', 'gs-emp', `<button type="button" class="gs-row gs-emp-h"><span class="gs-av">${esc(x.ini)}</span><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span>${x.st ? `<span class="gs-st">${esc(x.st)}</span>` : ''}</button>
        <div class="gs-acts">${[['con', 'note', 'العقد'], ['asg', 'briefcase', 'التكليفات'], ['att', 'clock', 'سجل الحضور'], ['file', 'users', 'الملف الوظيفي']].map(([k, ic, n]) => `<button type="button" data-k="${k}" aria-label="${n}"><span>${icon(ic)}</span>${n}</button>`).join('')}</div>`);
      const go = (sec) => { close(); App.go('hr'); setTimeout(() => window.hrOpenEmp && window.hrOpenEmp(x.id, sec ? { sec } : {}), 250); };
      c.querySelector('.gs-emp-h').onclick = () => go(null);
      c.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => go(b.dataset.k); });
      return c;
    };
    const sec = (title, arr) => { if (!arr.length) return; box.appendChild(el('div', 'gs-sec', esc(title))); arr.forEach((x) => { const r = el('button', 'gs-row', `<span class="gs-ic">${icon(x.ic)}</span><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span>`); r.type = 'button'; r.onclick = () => { close(); x.run(); }; box.appendChild(r); }); };
    if (!q) { sec('اقتراحات', hrCmds().slice(0, 4).concat(toolItems().slice(0, 4))); return; }
    if (emps.length) { box.appendChild(el('div', 'gs-sec', 'موظفون')); emps.forEach((x) => box.appendChild(empCard(x))); }
    sec('أدوات وأوامر', hits);
    if (!emps.length && !hits.length) box.appendChild(el('div', 'ds-empty', `<span class="ds-ic">${icon('search')}</span><b>لا نتائج</b><p>جرّب اسماً آخر أو كلمة أقصر.</p>`));
  }
  function open() { ov.hidden = false; $('gsQ').value = ''; draw(''); setTimeout(() => $('gsQ').focus(), 50); }
  function close() { ov.hidden = true; $('gsQ').blur(); }
  $('gsBtn').onclick = open; $('gsClose').onclick = close;
  $('gsQ').oninput = (e) => draw(e.target.value);

  /* ---------- زر الرجوع في أندرويد ---------- */
  const prev = window.appBack;
  window.appBack = () => {
    if (prev && prev()) return true;
    if (!ov.hidden) { close(); return true; }
    const pk = document.querySelector('.mail-pick'); if (pk) { pk.remove(); return true; }
    const dr = $('mlDrawer'); if (dr && !dr.hidden) { dr.hidden = true; return true; }
    const rd = $('mlRead'); if (rd && !rd.hidden) { rd.hidden = true; return true; }
    if (window.hrBack && window.hrBack()) return true;
    if (window.App && !App.isActive('times')) { App.goBack(); return true; }
    return false;   // الرئيسية: يرسل التطبيق للخلفية
  };

  /* ---------- النسخ الاحتياطي المشفّر (إعدادات الموارد البشرية وبيانات المستخدم الخاصة، بلا كلمات مرور) ---------- */
  const DBK = ['repExcl', 'groups', 'msgTpl', 'waAutoNums', 'waPref', 'warnLog', 'empLinks', 'settings', 'actLog', 'holidays'];
  const STK = ['hrSavedF', 'hrXlKeys', 'hrXlCenter', 'hrMsgCh', 'hrF'];
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const keyOf = async (pass, salt) => { const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); };
  async function backupMake() {
    if (!window.HR) { toast('بيانات الموارد البشرية غير متاحة'); return; }
    if (!(window.crypto && crypto.subtle)) { toast('التشفير غير متاح في هذا المتصفح'); return; }
    const pass = prompt('اختر كلمة سر لتشفير النسخة (4 أحرف فأكثر). احفظها: لا يمكن استعادة النسخة بدونها.');
    if (!pass || pass.length < 4) { if (pass != null) toast('كلمة السر قصيرة'); return; }
    const data = { v: 1, at: Date.now(), db: {}, st: {} };
    DBK.forEach((k) => { const v = HR.db.get(k, undefined); if (v !== undefined) data.db[k] = v; });
    STK.forEach((k) => { const v = App.store.get(k, undefined); if (v !== undefined) data.st[k] = v; });
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(pass, salt), new TextEncoder().encode(JSON.stringify(data))));
    const out = new TextEncoder().encode(JSON.stringify({ app: 'hr-backup', v: 1, s: b64(salt), i: b64(iv), d: b64(ct) }));
    const name = `hr-backup-${new Date().toISOString().slice(0, 10)}.hrbak`;
    if (B && B.shareFile) B.shareFile(b64(out), name, 'application/octet-stream');
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out])); a.download = name; a.click(); }
    toast('تم إنشاء نسخة مشفّرة بعدد المفاتيح ' + (Object.keys(data.db).length + Object.keys(data.st).length));
  }
  async function backupRestore(b64s) {
    let obj; try { obj = JSON.parse(new TextDecoder().decode(unb64(b64s))); } catch (e) { toast('الملف ليس نسخة احتياطية صالحة'); return; }
    if (!obj || obj.app !== 'hr-backup') { toast('الملف ليس نسخة احتياطية صالحة'); return; }
    const pass = prompt('كلمة سر النسخة'); if (!pass) return;
    let data; try { data = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(obj.i) }, await keyOf(pass, unb64(obj.s)), unb64(obj.d)))); } catch (e) { toast('كلمة السر غير صحيحة'); return; }
    if (!confirm('سيستبدل هذا إعداداتك الحالية (المجموعات، الاستثناءات، القوالب، العطل، سجل الإجراءات). متابعة؟')) return;
    Object.entries(data.db || {}).forEach(([k, v]) => { if (DBK.includes(k)) HR.db.put(k, v); });
    Object.entries(data.st || {}).forEach(([k, v]) => { if (STK.includes(k)) App.store.set(k, v); });
    toast('تمت الاستعادة'); if (App.isActive('hr')) App.showTab('hr');
  }
  function pickBackup() {
    if (B && B.pickFile) { const id = 'bk' + Date.now(); window.onFilePicked = (rid, name, mime, data) => { if (rid !== id) return; if (data === 'TOOBIG') { toast('الملف كبير'); return; } if (name) backupRestore(data); }; B.pickFile(id); return; }
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.hrbak'; inp.onchange = () => { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const u8 = new Uint8Array(r.result); backupRestore(b64(u8)); }; r.readAsArrayBuffer(f); }; inp.click();
  }

  /* ---------- الإبلاغ عن مشكلة ---------- */
  function reportIssue() {
    let ver = ''; try { ver = B && B.versionCode ? 'versionCode ' + B.versionCode() : ''; } catch (e) { ver = ''; }
    const st = window.HR ? (() => { try { const m = HR.meta(); return `آخر مزامنة: ${m.lastSync ? new Date(m.lastSync).toISOString() : 'لا شيء'}، موظفون: ${HR.employees().length}`; } catch (e) { return ''; } })() : '';
    const txt = ['تقرير مشكلة — تطبيق المواقيت والموارد البشرية', `الوقت: ${new Date().toISOString()}`, ver, `الثيم: ${document.documentElement.dataset.theme}`, `الشاشة: ${(document.querySelector('.tab.active') || {}).id || ''}`,
      `الاتصال: ${navigator.onLine ? 'متصل' : 'بلا اتصال'}`, `الشاشة بالبكسل: ${innerWidth}×${innerHeight}`, st, '', 'آخر الأخطاء:', ...(window.__errs && window.__errs.length ? window.__errs.slice(-20) : ['لا أخطاء مسجّلة']), '', 'وصف المشكلة (اكتبه هنا): '].filter((x) => x !== undefined).join('\n');
    if (B && B.share) B.share(txt); else if (navigator.share) navigator.share({ text: txt }).catch(() => {}); else if (navigator.clipboard) { navigator.clipboard.writeText(txt); toast('نُسخ التقرير'); }
  }
  const toast = (m) => (window.App && App.toast ? App.toast(m) : null);
  function mountSettings() {
    const host = $('tab-settings'); if (!host) return;
    const g = el('div', 'group pad', `<div class="hr-sl">الدعم والنسخ الاحتياطي</div>
      <button type="button" class="btn-outline wide" id="bkMake">${icon('download')}<span>نسخة احتياطية مشفّرة لإعدادات الموارد البشرية</span></button>
      <button type="button" class="btn-outline wide" id="bkRest" style="margin-top:8px">${icon('refresh')}<span>استعادة نسخة احتياطية</span></button>
      <button type="button" class="btn-outline wide" id="bkRep" style="margin-top:8px">${icon('alert')}<span>الإبلاغ عن مشكلة (يرفق سجل الأخطاء)</span></button>
      <small class="muted" style="display:block;margin-top:8px;line-height:1.7">النسخة تشمل المجموعات والاستثناءات والقوالب والعطل وسجل الإجراءات، ولا تشمل كلمات المرور.</small>`);
    const s = document.createElement('div'); s.className = 'sec'; s.textContent = 'الدعم'; host.appendChild(s); host.appendChild(g);
    $('bkMake').onclick = backupMake; $('bkRest').onclick = pickBackup; $('bkRep').onclick = reportIssue;
  }
  mountSettings();
  window.Tools = { backupMake, backupRestore, reportIssue, openSearch: open };
})();
