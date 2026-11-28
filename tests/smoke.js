/* اختبار دخان للواجهة: node tests/smoke.js  (يتطلب Playwright وخادماً على www؛ استخدم tests/run.sh)
   يحمي من الأعطال التي حدثت فعلاً: تعطّل التمرير، تقطّع الرئيسية، أخطاء JS، فيض أفقي، نصوص قوالب غير مملوءة، رموز تعبيرية. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const URL = process.env.URL || 'http://127.0.0.1:8799/index.html';
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };

(async () => {
  const b = await chromium.launch();
  const TABS = ['times', 'qibla', 'quran', 'more', 'settings', 'tasbih', 'azkar', 'fx', 'news', 'mail', 'pay', 'asma', 'duas', 'khatma', 'qada', 'calendar', 'mosques', 'agenda', 'jumah', 'hadith', 'seerah', 'lessons', 'hr'];
  for (const [w, h] of [[390, 844], [360, 740], [412, 915]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, timezoneId: 'Asia/Gaza', serviceWorkers: 'block', isMobile: true, hasTouch: true });
    await ctx.addInitScript(() => { window.AndroidBridge = { setTheme() {}, share() {} }; });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => { if (!/schedule/.test(e.message)) errs.push(e.message); });
    await p.goto(URL); await p.waitForTimeout(1200);
    await p.evaluate(() => { const r = document.getElementById('remPop'); if (r) r.innerHTML = ''; });
    const tag = `${w}x${h}`;
    // الرئيسية والمزيد: لا فيض رأسي على الشاشات الطويلة، ولا فيض أفقي أبداً
    const sh = await p.evaluate(() => [document.documentElement.scrollHeight, innerHeight, document.documentElement.scrollWidth, innerWidth]);
    ok(sh[2] <= sh[3] + 1, `${tag} home: no horizontal overflow`);
    if (h >= 800) ok(sh[0] <= sh[1] + 1, `${tag} home fits one screen`);
    await p.evaluate(() => App.go('more')); await p.waitForTimeout(300);
    const mh = await p.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
    ok(mh[0] <= mh[1] + 1, `${tag} more fits one screen`);
    // التمرير بالعجلة يعمل في شاشة طويلة (حماية من overscroll-behavior على body)
    await p.evaluate(() => App.go('settings')); await p.waitForTimeout(300);
    await p.mouse.move(w / 2, h / 2); await p.mouse.wheel(0, 500); await p.waitForTimeout(250);
    ok(await p.evaluate(() => scrollY > 100), `${tag} settings scrolls with wheel`);
    // كل الشاشات تُفتح بلا أخطاء ولا فيض أفقي
    for (const t of TABS) {
      await p.evaluate((t) => App.go(t), t); await p.waitForTimeout(150);
      const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (ow > 2) ok(false, `${tag} ${t}: horizontal overflow ${ow}px`);
    }
    ok(errs.length === 0, `${tag} no page errors ${errs.length ? JSON.stringify(errs.slice(0, 3)) : ''}`);
    if (w === 390) {
      // الثيمات
      for (const t of ['ds', 'dsd', 'dhuhr']) { await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), t); }
      ok(await p.evaluate(() => !!getComputedStyle(document.documentElement).getPropertyValue('--gold').trim()), 'theme tokens defined');
      // التمرير الجانبي بين التبويبات
      await p.evaluate(() => App.go('times')); await p.waitForTimeout(200);
      const act = await p.evaluate(() => { const el = document.getElementById('list'), mk = (x, y) => new Touch({ identifier: 1, target: el, clientX: x, clientY: y }); el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [mk(200, 400)], changedTouches: [mk(200, 400)] })); el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [mk(330, 405)] })); return document.querySelector('.tab.active').id; });
      ok(act === 'tab-qibla', 'swipe moves to next tab');
      // البحث الشامل وزر الرجوع
      await p.evaluate(() => App.go('times')); await p.waitForTimeout(150);
      await p.click('#gsBtn'); await p.fill('#gsQ', 'الاجراءات'); await p.waitForTimeout(200);
      ok(await p.evaluate(() => document.querySelectorAll('.gs-row').length > 0), 'global search finds commands');
      ok(await p.evaluate(() => window.appBack() === true && document.getElementById('gsOv').hidden), 'back closes search');
      await p.evaluate(() => App.go('more')); await p.waitForTimeout(100);
      ok(await p.evaluate(() => window.appBack() === true && App.isActive('times')), 'back from sub-screen returns home');
      ok(await p.evaluate(() => window.appBack() === false), 'back at home lets app minimize');
      // قوالب السياسة مملوءة
      const pol = await p.evaluate(() => JSON.stringify(HRPolicy.GUIDE) + JSON.stringify(HRPolicy.RULES));
      ok(!/\{(S1|SG|S|E)\}/.test(pol), 'policy templates filled');
      ok(/08:00–16:00/.test(pol), 'policy shows default schedule');
    }
    await ctx.close();
  }
  // لا رموز تعبيرية في واجهات المستخدم (ملفات الشاشات فقط)
  const www = path.join(__dirname, '..', 'www'), bad = [];
  const re = /[\u{1F300}-\u{1FAFF}️]/u;
  ['index.html', 'hr.js', 'mail.js', 'news.js', 'pay.js', 'fx.js', 'agenda.js', 'mgmt.js', 'app.js', 'screens.js'].forEach((f) => fs.readFileSync(path.join(www, f), 'utf8').split('\n').forEach((l, i) => { if (re.test(l)) bad.push(`${f}:${i + 1}`); }));
  ok(bad.length === 0, 'no emoji in UI sources ' + bad.slice(0, 5).join(','));
  await b.close();
  console.log(fails ? `\n${fails} فشل` : '\nكل الاختبارات نجحت');
  process.exit(fails ? 1 : 0);
})();
