// نافذة التذكير في منتصف الشاشة (تُستخدم داخل التطبيق وفي نافذة أندرويد المنبثقة reminder.html)
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tf = new Intl.DateTimeFormat('ar-PS-u-nu-latn', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: (window.Core && Core.TZ) || 'Asia/Hebron' });
  const SV = (d, w) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 1.8}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const BELL = SV('<path d="M6 16V11a6 6 0 1112 0v5l1.5 2h-15zM10 21h4"/>');
  const CHECK = SV('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2.4);
  const XI = SV('<path d="M6 6l12 12M18 6L6 18"/>', 2);
  const CLOCK = SV('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
  function left(due) {
    const m = Math.round((due - Date.now()) / 60000);
    if (Math.abs(m) < 1) return 'الآن';
    const a = Math.abs(m);
    const txt = a < 60 ? `${a} دقيقة` : a < 1440 ? `${Math.floor(a / 60)} س${a % 60 ? ` و${a % 60} د` : ''}` : `${Math.round(a / 1440)} يوم`;
    return m > 0 ? `بعد ${txt}` : `منذ ${txt}`;
  }

  // يضع علامة الإنجاز مباشرة في بيانات الأجندة المحفوظة
  function markDone(tid, ds) {
    try {
      const list = JSON.parse(localStorage.getItem('agenda') || '[]');
      const it = list.find((x) => x.id === tid);
      if (!it) return false;
      if (it.repeat && it.repeat !== 'none') { it.doneOn = it.doneOn || {}; it.doneOn[ds] = 1; } else it.done = true;
      it.upd = Date.now();
      localStorage.setItem('agenda', JSON.stringify(list));
      return true;
    } catch (e) { return false; }
  }

  let timer = null;
  const frame = (host, color, inner, cls) => {
    host.innerHTML = `<div class="pnx ${cls || ''}" role="alertdialog" aria-modal="true" aria-labelledby="rpT" style="--pc:${color}"><div class="pn-scrim"></div><div class="pn-card">${inner}</div></div>`;
    const root = host.firstElementChild;
    requestAnimationFrame(() => root.classList.add('in'));
    return root;
  };
  const leave = (root, host, fn) => { root.classList.remove('in'); root.classList.add('out'); setTimeout(() => { host.innerHTML = ''; if (fn) fn(); }, 220); };
  const head = (ic, label, time) => `<div class="pn-head"><span class="pn-ic">${ic}</span><span class="pn-kind">${esc(label)}</span><span class="pn-time">${esc(time || '')}</span><button class="pn-x" type="button" data-a="close" aria-label="إغلاق">${XI}</button></div>`;

  // تذكير مهمة من الأجندة: d = { title, cat, due, body, subs, color }
  function show(host, d, h) {
    h = h || {};
    clearInterval(timer);
    const color = d.color || 'var(--gold)';
    const subs = (d.subs || []).filter((s) => !s.d).slice(0, 4);
    const root = frame(host, color, `${head(BELL, d.cat || 'تذكير بمهمة', d.due ? tf.format(new Date(d.due)) : '')}
      <h2 id="rpT" class="pn-title">${esc(d.title)}</h2>
      ${d.due ? `<div class="pn-when">${CLOCK}<span id="rpLeft">${left(d.due)}</span></div>` : ''}
      ${d.body ? `<p class="pn-body">${esc(d.body)}</p>` : ''}
      ${subs.length ? `<ul class="pn-subs">${subs.map((s) => `<li>${esc(s.t)}</li>`).join('')}</ul>` : ''}
      <div class="pn-acts"><button class="pn-go" type="button" data-a="done">${CHECK}<span>تمّ الإنجاز</span></button>
        <div class="pn-row"><button type="button" class="pn-sec" data-a="s10">تأجيل 10 د</button><button type="button" class="pn-sec" data-a="s30">تأجيل 30 د</button></div>
        ${h.open ? '<button type="button" class="pn-link" data-a="open">فتح المهمة</button>' : ''}</div>`);
    if (d.due) timer = setInterval(() => { const e = host.querySelector('#rpLeft'); if (e) e.textContent = left(d.due); }, 15000);
    const finish = (fn) => { clearInterval(timer); leave(root, host, fn); };
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'done') { root.querySelector('.pn-card').classList.add('ok'); setTimeout(() => finish(h.done), 380); }
      else if (a === 's10') finish(() => h.snooze && h.snooze(10));
      else if (a === 's30') finish(() => h.snooze && h.snooze(30));
      else if (a === 'open') finish(h.open);
      else finish(h.close);
    });
    if (navigator.vibrate) navigator.vibrate([120, 70, 120]);
    setTimeout(() => { const b = root.querySelector('.pn-go'); if (b) b.focus(); }, 260);
  }

  /* ---------- نافذة حضور الموظفين ---------- */
  const ARR_IN = SV('<path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3"/>', 2);
  const ARR_OUT = SV('<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>', 2);
  const PIN = SV('<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0116 0z"/><circle cx="12" cy="10" r="3"/>', 2);
  const INI = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
  const accentOf = (v) => v.st === 'outside' ? 'var(--bad)' : v.late > 0 ? 'var(--warn)' : v.kind === 'out' ? 'var(--info)' : 'var(--ok)';
  const hhmm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} س`;
  const dist = (d) => d == null ? '' : d >= 1000 ? (d / 1000).toFixed(1) + ' كم' : d + ' م';
  const TYPE_AR = { office: 'مكتبي', field: 'ميداني' };
  function chipsOf(v) {
    const c = [];
    if (v.kind === 'in') c.push(v.late > 0 ? `<span class="pn-chip warn">متأخر ${v.late} د</span>` : '<span class="pn-chip ok">في الموعد</span>');
    if (v.kind === 'out' && v.work) c.push(`<span class="pn-chip info">ساعات العمل ${hhmm(v.work)}</span>`);
    if (v.st === 'matched') c.push(`<span class="pn-chip ok">داخل موقع العمل${v.dist != null ? ' · ' + dist(v.dist) : ''}</span>`);
    else if (v.st === 'outside') c.push(`<span class="pn-chip bad">خارج نطاق الموقع${v.dist != null ? ' · ' + dist(v.dist) : ''}</span>`);
    return c.join('');
  }
  // d = { events:[{ name, dept, org, type, kind:'in'|'out', ts, late, st, place, dist, work, empId, ds }] }
  function showAttendance(host, d, h) {
    h = h || {};
    clearInterval(timer);
    const ev = (d.events || []).slice().sort((a, b) => a.ts - b.ts);
    if (!ev.length) return;
    const last = ev[ev.length - 1], many = ev.length > 1;
    const color = many ? (ev.some((x) => x.st === 'outside') ? 'var(--bad)' : ev.some((x) => x.late > 0) ? 'var(--warn)' : 'var(--ok)') : accentOf(last);
    const inner = many
      ? `${head(ARR_IN, 'تحديث الحضور', tf.format(new Date(last.ts)))}
         <h2 id="rpT" class="pn-title"><span class="num">${ev.length}</span> تسجيلات جديدة</h2>
         <ul class="pn-list">${ev.slice(-6).reverse().map((v) => `<li style="--pc:${accentOf(v)}"><span class="pn-mini">${v.kind === 'in' ? ARR_IN : ARR_OUT}</span><div><b>${esc(v.name)}</b><small>${v.kind === 'in' ? 'دخول' : 'خروج'} ${tf.format(new Date(v.ts))}${v.late > 0 ? ' · متأخر ' + v.late + ' د' : ''}${v.st === 'outside' ? ' · خارج النطاق' : ''}</small></div></li>`).join('')}</ul>
         ${ev.length > 6 ? `<div class="pn-more">و${ev.length - 6} آخرين</div>` : ''}`
      : `${head(last.kind === 'in' ? ARR_IN : ARR_OUT, last.kind === 'in' ? 'حضور جديد' : 'انصراف جديد', 'الآن')}
         <div class="pn-who"><span class="pn-av">${esc(INI(last.name))}</span><div><h2 id="rpT" class="pn-title">${esc(last.name)}</h2><div class="pn-sub">${esc([last.dept, last.org, TYPE_AR[last.type]].filter(Boolean).join(' · '))}</div></div></div>
         <div class="pn-what"><span>${last.kind === 'in' ? 'سجّل دخوله' : 'سجّل انصرافه'}</span><b class="num">${tf.format(new Date(last.ts))}</b></div>
         <div class="pn-chips">${chipsOf(last)}</div>
         ${last.place ? `<div class="pn-place">${PIN}<span>${esc(last.place)}</span></div>` : ''}`;
    const root = frame(host, color, `${inner}<div class="pn-acts"><button type="button" class="pn-go" data-a="view"><span>${many ? 'عرض الحضور' : 'عرض سجل اليوم'}</span></button></div>`, 'pn-att');
    // لا تُغلق تلقائياً: تبقى حتى «إغلاق» أو «عرض»
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'view') leave(root, host, () => h.view && h.view(many ? null : last)); else leave(root, host, h.close);
    });
    if (navigator.vibrate) navigator.vibrate([80, 50, 80]);
  }

  // إشعار عام: d = { kind:'req'|'digest'|'mail'|'report'|'info', title, body (أسطر متعددة = قائمة), go, label, btn }
  const NT = {
    req: { c: 'var(--info)', label: 'طلب جديد', ic: SV('<path d="M4 13l2-8h12l2 8v6H4zM4 13h5l1 2h4l1-2h5"/>') },
    digest: { c: 'var(--gold)', label: 'ملخص اليوم', ic: SV('<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 9h8M8 13h8M8 16h5"/>') },
    mail: { c: 'var(--info)', label: 'بريد جديد', btn: 'فتح البريد', ic: SV('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>') },
    report: { c: 'var(--ok)', label: 'التقرير اليومي', btn: 'إرسال', ic: SV('<path d="M21 3L3 11l7 3 3 7zM10 14l11-11"/>') },
    info: { c: 'var(--gold)', label: 'إشعار', ic: BELL }
  };
  function showNotice(host, d, h) {
    h = h || {};
    clearInterval(timer);
    const k = NT[d.kind] || NT.info, lines = String(d.body || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const list = lines.length > 1 ? `<ul class="pn-list">${lines.slice(0, 7).map((x) => `<li><div><b>${esc(x)}</b></div></li>`).join('')}</ul>${lines.length > 7 ? `<div class="pn-more">و${lines.length - 7} أخرى</div>` : ''}` : (lines[0] ? `<p class="pn-body">${esc(lines[0])}</p>` : '');
    const root = frame(host, k.c, `${head(k.ic, d.label || k.label, tf.format(new Date()))}<h2 id="rpT" class="pn-title">${esc(d.title || '')}</h2>${list}
      <div class="pn-acts"><button type="button" class="pn-go" data-a="view"><span>${esc(d.btn || k.btn || 'عرض')}</span></button><button type="button" class="pn-link" data-a="close">لاحقاً</button></div>`, 'pn-notice');
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'view') leave(root, host, () => h.view && h.view(d)); else leave(root, host, h.close); });
    if (navigator.vibrate) navigator.vibrate([80, 50, 80]);
  }

  window.RemindUI = { show, showAttendance, showNotice, markDone, left };
})();
