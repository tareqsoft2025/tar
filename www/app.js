(function () {
  const $ = (id) => document.getElementById(id);
  const { NAMES, ORDER, TZ, GPS, DEFAULT_CITY, store } = Core;
  const B = window.AndroidBridge || null;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const icon = (name, cls) => `<svg class="ic ${cls || ''}"><use href="#i-${name}"/></svg>`;

  const state = Object.assign(Core.loadState(), { coords: null, place: '', next: null, prev: null });
  if (state.city !== GPS && !Core.cityCoords(state.city)) state.city = GPS;

  // نغمة التنبيه تُستنتج من النص: خطأ / نجاح / معلومة، وتظهر بأيقونة ولون وانزلاق ناعم
  function toast(msg, tone) {
    const t = $('toast'), m = String(msg == null ? '' : msg);
    tone = tone || (/تعذّر|تعذر|فشل|خطأ|غير صحيح|انتهت الجلسة|ليست لديك|لا يمكن/.test(m) ? 'bad' : /^تم|فُعّل|أُوقف|أُضيف|تمت|حُفظ|نُسخ|أُزيل/.test(m) ? 'ok' : /جديد|وصل|تسجيل|طلب|مباشر/.test(m) ? 'info' : '');
    t.dataset.tone = tone;
    t.innerHTML = '<i class="tz-ic" aria-hidden="true"></i><span></span>';
    t.lastChild.textContent = m;
    t.classList.add('show');
    clearTimeout(toast.h);
    toast.h = setTimeout(() => t.classList.remove('show'), Math.min(7000, 3200 + m.length * 45));
  }
  window.toast = toast;

  const tf = new Intl.DateTimeFormat('ar-PS-u-nu-latn', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ });
  const timeParts = (d) => {
    const p = tf.formatToParts(d);
    const g = (t) => (p.find((x) => x.type === t) || {}).value || '';
    return { hm: `${g('hour')}:${g('minute')}`, ap: g('dayPeriod') };
  };
  const pad = (n) => String(n).padStart(2, '0');
  const calc = (date) => Core.calc(state, date);

  /* ---------- الموقع والمكان ---------- */
  function resolveCoords() {
    state.coords = Core.coordsOf(state);
    if (state.city === GPS) {
      state.place = state.gps ? (Core.nearestPlace(state.gps) || 'موقعك الحالي') : 'جارٍ تحديد الموقع…';
    } else {
      state.place = state.city.replace(/ \(.*\)/, '');
    }
  }
  const placeLabel = () => (state.city === GPS && !state.gps ? 'جارٍ تحديد الموقع…' : state.place + '، فلسطين');

  /* ---------- المواقيت ---------- */
  function renderDates() {
    const now = new Date();
    $('gregorian').textContent = new Intl.DateTimeFormat('ar-PS-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ }).format(now);
    try {
      $('hijri').textContent = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ })
        .format(new Date(now.getTime() + state.hijriAdj * 864e5));
    } catch (e) { $('hijri').textContent = ''; }
    $('place').textContent = placeLabel();
    const AY = [['وَأَقِمِ الصَّلَاةَ', 'إِنَّ الصَّلَاةَ تَنْهَىٰ عَنِ الْفَحْشَاءِ وَالْمُنكَرِ'], ['إِنَّنِي أَنَا اللَّهُ لَا إِلَٰهَ إِلَّا أَنَا فَاعْبُدْنِي', 'وَأَقِمِ الصَّلَاةَ لِذِكْرِي'], ['حَافِظُوا عَلَى الصَّلَوَاتِ وَالصَّلَاةِ الْوُسْطَىٰ', 'وَقُومُوا لِلَّهِ قَانِتِينَ'], ['إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ', 'كِتَابًا مَّوْقُوتًا'], ['وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ', 'وَإِنَّهَا لَكَبِيرَةٌ إِلَّا عَلَى الْخَاشِعِينَ'], ['قَدْ أَفْلَحَ الْمُؤْمِنُونَ', 'الَّذِينَ هُمْ فِي صَلَاتِهِمْ خَاشِعُونَ']];
    const ay = AY[Math.floor(now.getTime() / 864e5) % AY.length];
    $('ayah1').textContent = ay[0]; $('ayah2').textContent = ay[1];
  }
  function timeline(now) {
    const out = [];
    [-1, 0, 1].forEach((d) => {
      const t = calc(new Date(now.getTime() + d * 864e5));
      ORDER.forEach((k) => out.push({ key: k, time: t[k], day: d }));
    });
    return out;
  }
  function renderTimes() {
    if (!state.coords) return;
    const now = new Date();
    const tl = timeline(now);
    let ni = tl.findIndex((e) => e.time > now);
    if (ni < 1) ni = 1;
    const next = tl[ni];
    state.next = next;
    state.prev = tl[ni - 1];
    if (window.applySkyTheme) window.applySkyTheme();
    $('nextName').textContent = Core.nameFor(state, next.key, next.time);
    const np = timeParts(next.time);
    $('nextAt').textContent = `${np.hm} ${np.ap}`;
    const ul = $('list');
    ul.innerHTML = '';
    tl.filter((e) => e.day === 0).forEach((e) => {
      const isNext = e.key === next.key && e.day === next.day;
      const li = document.createElement('li');
      li.className = isNext ? 'next' : e.time < now ? 'past' : 'upcoming';
      const t = timeParts(e.time);
      const noBell = e.key === 'sunrise';
      const muted = noBell || state.mute[e.key] || !state.notify;
      const nm = Core.nameFor(state, e.key, e.time);
      const PI = { fajr: 'sunrise', sunrise: 'sun', dhuhr: 'sun', asr: 'sunset', maghrib: 'sunset', isha: 'moon' };
      const ico = state.mute[e.key] && !noBell ? 'bell-off' : PI[e.key];
      li.innerHTML = `<span class="pic ${muted && !noBell ? 'off' : ''}">${icon(ico)}</span><span class="pn">${nm}</span><span class="pt">${t.hm} ${t.ap}</span>`;
      li.tabIndex = 0;
      li.setAttribute('role', 'button');
      li.onclick = () => {
        if (noBell) { toast('الشروق وقت انتهاء الفجر، ولا أذان له'); return; }
        const isMuted = !!state.mute[e.key];
        App.choose(`صلاة ${nm}`, [[isMuted ? 'تفعيل تنبيه هذه الصلاة' : 'إيقاف تنبيه هذه الصلاة', () => {
          if (!state.notify) { toast('فعّل تنبيهات الصلاة أولاً'); return; }
          state.mute[e.key] = !isMuted;
          store.set('mute', state.mute);
          toast(isMuted ? `تم تفعيل تنبيه صلاة ${nm}` : `تم إيقاف تنبيه صلاة ${nm}`);
          renderTimes(); scheduleNotifications();
        }]]);
      };
      ul.appendChild(li);
    });
    updateBell();
    tick();
  }
  function tick() {
    if (!state.next) return;
    const now = new Date();
    if (state.next.time <= now) { renderTimes(); return; }
    const s = Math.floor((state.next.time - now) / 1000);
    $('countdown').textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
    if (state.prev) {
      const span = state.next.time - state.prev.time;
      const f = span > 0 ? Math.min(1, Math.max(0, (now - state.prev.time) / span)) : 0;
      $('ringFg').style.strokeDashoffset = String(565.5 * (1 - f));
      const pb = $('pbFill'); if (pb) pb.style.width = (f * 100).toFixed(2) + '%';
      $('ringDot').setAttribute('transform', `rotate(${(f * 360).toFixed(1)} 100 100)`);
    }
  }
  setInterval(tick, 1000);
  function updateBell() {
    $('bellBtn').innerHTML = icon(state.notify ? 'bell' : 'bell-off');
    $('bellBtn').style.color = state.notify ? 'var(--gold)' : 'var(--muted)';
    $('bellBtn').classList.toggle('dot', !!state.notify);
  }

  /* ---------- الإشعارات ---------- */
  function scheduleNotifications() {
    if (!B) return;
    B.schedule(JSON.stringify(Core.notifications(state)));
    if (B.saveTimes) B.saveTimes(JSON.stringify(Core.times(state)));
  }

  /* ---------- تحديد الموقع تلقائياً ---------- */
  const MOVE_KM = 1.5;
  let locating = false;
  function getPosition() {
    return new Promise((res, rej) => {
      if (!navigator.geolocation) return rej(new Error('no geolocation'));
      navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: false, timeout: 20000, maximumAge: 30000 });
    });
  }
  async function autoLocate(manual) {
    if (locating) return;
    if (state.city !== GPS && !manual) return;
    locating = true;
    try {
      const pos = await getPosition();
      const here = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      const first = !state.gps;
      const moved = !state.gps || Core.distKm(state.gps, here) >= MOVE_KM;
      if (moved || state.city !== GPS) {
        state.gps = here;
        store.set('gps', here);
        state.city = GPS; store.set('city', GPS);
        refresh();
        if (!first) toast('تم تحديث موقعك وأوقات الصلاة: ' + state.place);
      }
      if (manual && !moved) toast('موقعك لم يتغيّر: ' + state.place);
    } catch (e) {
      if (manual) toast('تعذر تحديد الموقع. فعّل GPS أو اختر مدينتك يدوياً.');
      else if (!state.gps && !store.get('locHint', false)) { store.set('locHint', true); toast('تعذر تحديد الموقع، نعرض أوقات القدس. فعّل GPS ليتحدّث تلقائياً.'); }
    } finally { locating = false; }
  }
  window.nativePermsChanged = () => { autoLocate(false); scheduleNotifications(); };

  /* ---------- القبلة ---------- */
  const KAABA = { lat: 21.4225, lon: 39.8262 };
  const DIRS = ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'];
  let heading = null;
  const hist = [];
  const dial = $('dial');
  function el(tag, attrs, parent) {
    const n = document.createElementNS(SVGNS, tag);
    Object.keys(attrs).forEach((k) => n.setAttribute(k, attrs[k]));
    if (parent) parent.appendChild(n);
    return n;
  }
  function buildDial() {
    dial.innerHTML = '';
    const g = el('g', { id: 'dialG' }, dial);
    el('circle', { cx: 160, cy: 160, r: 118, class: 'dots' }, g);
    for (let a = 0; a < 360; a += 30) {
      if (a % 90 === 0) continue;
      const rad = (a - 90) * Math.PI / 180;
      el('line', { x1: 160 + 142 * Math.cos(rad), y1: 160 + 142 * Math.sin(rad), x2: 160 + 154 * Math.cos(rad), y2: 160 + 154 * Math.sin(rad), class: 'tick' }, g);
    }
    [['ش', 0, 'lbl'], ['شر', 90, 'lbl dim'], ['ج', 180, 'lbl dim'], ['غ', 270, 'lbl dim']].forEach(([label, a, cls]) => {
      const rad = (a - 90) * Math.PI / 180;
      const tx = el('text', { x: 160 + 116 * Math.cos(rad), y: 160 + 116 * Math.sin(rad) + 7, 'text-anchor': 'middle', class: cls }, g);
      tx.textContent = label;
    });
    const k = el('g', { id: 'kaaba' }, g);
    el('line', { x1: 160, y1: 160, x2: 160, y2: 78, class: 'needle' }, k);
    const ki = el('g', { transform: 'rotate(0 160 62)' }, k);
    el('rect', { x: 144, y: 46, width: 32, height: 32, rx: 5, class: 'kaaba' }, ki);
    el('line', { x1: 144, y1: 55, x2: 176, y2: 55, class: 'kband' }, ki);
    el('circle', { cx: 160, cy: 160, r: 8, class: 'hub' }, g);
  }
  function renderQibla() {
    if (!state.coords) return;
    state.qibla = adhan.Qibla(new adhan.Coordinates(state.coords.lat, state.coords.lon));
    const q = state.qibla;
    $('qiblaSub').textContent = 'من موقعك الحالي: ' + state.place;
    $('qiblaDeg').textContent = Math.round(q) + '°';
    $('qcDeg').textContent = Math.round(q) + '°';
    $('qcArrow').style.transform = `rotate(${Math.round(q)}deg)`;
    $('qiblaDir').textContent = `${DIRS[Math.round(q / 45) % 8]} · من الشمال الحقيقي`;
    const km = Math.round(Core.distKm(state.coords, KAABA));
    $('qiblaDist').textContent = '≈ ' + km.toLocaleString('en-US') + ' كم';
    paintCompass();
  }
  function accuracy() {
    if (hist.length < 6) return null;
    const m = hist.reduce((s, h) => s + h, 0) / hist.length; // القيم متقاربة بعد التنعيم
    const sd = Math.sqrt(hist.reduce((s, h) => s + Math.pow(((h - m + 540) % 360) - 180, 2), 0) / hist.length);
    return sd < 3 ? ['عالية', 'ok'] : sd < 8 ? ['متوسطة', 'mid'] : ['منخفضة', 'low'];
  }
  function paintCompass() {
    if (state.qibla === undefined) return;
    const h = heading === null ? 0 : heading;
    dial.style.transform = `rotate(${-h}deg)`;
    const k = document.getElementById('kaaba');
    if (k) {
      k.setAttribute('transform', `rotate(${state.qibla} 160 160)`);
      k.querySelector('g').setAttribute('transform', 'rotate(0 160 62)');
    }
    let diff = Math.abs(((state.qibla - h) % 360 + 540) % 360 - 180);
    diff = 180 - diff;
    const aligned = heading !== null && diff < 4;
    const wrap = document.querySelector('.compass-wrap');
    if (aligned && !wrap.classList.contains('aligned') && navigator.vibrate) navigator.vibrate(40);
    wrap.classList.toggle('aligned', aligned);
    const st = $('qiblaStatus');
    st.classList.toggle('ok', aligned);
    st.textContent = heading === null ? 'حرّك الجوال لمعايرة البوصلة' : aligned ? 'أنت باتجاه القبلة' : `دُر نحو الكعبة · ${Math.round(diff)}°`;
    const acc = accuracy();
    const a = $('qiblaAcc');
    a.textContent = acc ? acc[0] : '—';
    a.className = 'stat-v ' + (acc ? acc[1] : '');
  }
  function onOrient(e) {
    let h = null;
    if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
    else if (e.absolute && e.alpha !== null) h = (360 - e.alpha) % 360;
    if (h === null) return;
    heading = heading === null ? h : heading + ((((h - heading) % 360) + 540) % 360 - 180) * 0.35;
    heading = (heading + 360) % 360;
    hist.push(h); if (hist.length > 12) hist.shift();
    paintCompass();
  }
  window.addEventListener('deviceorientationabsolute', onOrient, true);
  window.addEventListener('deviceorientation', onOrient, true);

  /* ---------- أذكار الصباح والمساء ---------- */
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
  const hourNow = () => +new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: TZ }).format(new Date());
  let mode = hourNow() < 14 ? 'morning' : 'evening';
  function azState() {
    const s = store.get('azkar', null);
    const st = s && s.day === today() ? s : { day: today() };
    ['morning', 'evening', 'after', 'sleep'].forEach((k) => { st[k] = st[k] || {}; });
    return st;
  }
  function renderAzkar() {
    const st = azState();
    const list = window.AZKAR[mode];
    document.querySelectorAll('#azSeg .chip').forEach((c) => c.classList.toggle('on', c.dataset.m === mode));
    const box = $('azkarList');
    box.innerHTML = '';
    let done = 0;
    list.forEach((z, i) => {
      const left = st[mode][i] === undefined ? z.c : st[mode][i];
      if (left === 0) done++;
      const d = document.createElement('div');
      d.className = 'zk' + (left === 0 ? ' done' : '');
      const txt = document.createElement('div'); txt.className = 'zt'; txt.textContent = z.t;
      const foot = document.createElement('div'); foot.className = 'zf';
      foot.innerHTML = left === 0
        ? `<span class="cnt">${icon('check')}تم</span><span class="tap"></span>`
        : `<span class="cnt">${left} / ${z.c}</span><span class="tap">اضغط للعدّ</span>`;
      d.appendChild(txt); d.appendChild(foot);
      d.onclick = () => {
        const cur = azState();
        const l = cur[mode][i] === undefined ? z.c : cur[mode][i];
        if (l > 0) { cur[mode][i] = l - 1; store.set('azkar', cur); if (navigator.vibrate) navigator.vibrate(l === 1 ? 40 : 12); renderAzkar(); }
      };
      box.appendChild(d);
    });
    $('azBar').style.width = (done / list.length * 100) + '%';
    $('azkarProgress').textContent = `أنجزت ${done} من ${list.length}`;
  }
  document.querySelectorAll('#azSeg .chip').forEach((c) => c.onclick = () => { mode = c.dataset.m; renderAzkar(); });
  $('azkarReset').onclick = () => { const cur = azState(); cur[mode] = {}; store.set('azkar', cur); renderAzkar(); };
  window.setAzkarMode = (m) => { mode = m; renderAzkar(); };

  /* ---------- التسبيح ---------- */
  const ZIKR = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله'];
  const ROUND = 33, TRING = 754;
  let zi = store.get('zi', 0), count = store.get('count', 0), rounds = store.get('rounds', 0);
  ZIKR.forEach((z, i) => {
    const b = document.createElement('button');
    b.className = 'chip'; b.type = 'button'; b.textContent = z; b.dataset.i = i;
    b.onclick = () => { zi = i; count = 0; store.set('zi', zi); store.set('count', 0); renderTasbih(); };
    $('chips').appendChild(b);
  });
  function renderTasbih() {
    $('zikr').textContent = ZIKR[zi];
    document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', +c.dataset.i === zi));
    $('tasbihNum').textContent = count % ROUND === 0 && count > 0 ? ROUND : count % ROUND;
    $('tasbihOf').textContent = `من ${ROUND}`;
    $('tasbihRing').style.strokeDashoffset = String(TRING * (1 - (count % ROUND === 0 && count > 0 ? 1 : (count % ROUND) / ROUND)));
    $('rounds').textContent = rounds;
  }
  $('tasbihBtn').onclick = () => {
    count++;
    const full = count % ROUND === 0;
    if (full) { rounds++; store.set('rounds', rounds); }
    store.set('count', count);
    if (navigator.vibrate) navigator.vibrate(full ? 200 : 15);
    const b = $('tasbihBtn');
    if (full) { b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); }
    renderTasbih();
    if (full) setTimeout(() => { count = 0; store.set('count', 0); renderTasbih(); }, 700);
  };
  $('tasbihReset').onclick = () => { count = 0; rounds = 0; store.set('count', 0); store.set('rounds', 0); renderTasbih(); };

  /* ---------- الثيمات ---------- */
  const THEMES = [
    { id: 'eco', name: 'أخضر البيئة (فاتح)', bg: '#F6F4EE', nav: '#ffffff', light: true, sw: 'linear-gradient(135deg,#F6F4EE 50%,#0F6B4F 50%)' },
    { id: 'ecod', name: 'أخضر البيئة (داكن)', bg: '#0B1512', nav: '#0E1B16', light: false, sw: 'linear-gradient(135deg,#12211C 50%,#3FC592 50%)' },
    { id: 'navy', name: 'ليلي كلاسيكي', bg: '#0b1620', nav: '#101e2b', light: false, sw: 'linear-gradient(135deg,#132433 50%,#D8B36A 50%)' },
    { id: 'emerald', name: 'زمرد وذهب', bg: '#06231a', nav: '#082b20', light: false, sw: 'linear-gradient(135deg,#0d3325 50%,#E2BC6A 50%)' },
    { id: 'midnight', name: 'ليل أزرق', bg: '#07122B', nav: '#0a1836', light: false, sw: 'linear-gradient(135deg,#102349 50%,#7CB7FF 50%)' },
    { id: 'sand', name: 'رمل القدس', bg: '#1E1409', nav: '#26180c', light: false, sw: 'linear-gradient(135deg,#33210F 50%,#F0A64B 50%)' },
    { id: 'royal', name: 'بنفسجي', bg: '#170D2B', nav: '#1d1136', light: false, sw: 'linear-gradient(135deg,#26164a 50%,#C9A7FF 50%)' },
    { id: 'palestine', name: 'علم فلسطين', bg: '#080A09', nav: '#0c0f0d', light: false, sw: 'linear-gradient(135deg,#0b0b0b 34%,#fff 34% 50%,#2FBF71 50% 72%,#E4312B 72%)' },
    { id: 'light', name: 'نهاري', bg: '#F4F1E8', nav: '#ffffff', light: true, sw: 'linear-gradient(135deg,#F4F1E8 50%,#0B6B3A 50%)' }
  ];
  const DS = [
    { id: 'sys', name: 'حسب النظام', bg: '#F6F7F6', nav: '#ffffff', light: true, sw: 'linear-gradient(90deg,#F6F7F6 50%,#0E1412 50%)' },
    { id: 'ds', name: 'فاتح', bg: '#F6F7F6', nav: '#ffffff', light: true, sw: 'linear-gradient(135deg,#F6F7F6 50%,#0E6B5C 50%)' },
    { id: 'dsd', name: 'داكن', bg: '#0E1412', nav: '#151D1A', light: false, sw: 'linear-gradient(135deg,#151D1A 50%,#59C2AB 50%)' }
  ];
  const SKY = [
    { id: 'auto', name: 'تلقائي حسب الصلاة', bg: '#2B2350', nav: '#352C61', light: false, sw: 'linear-gradient(90deg,#2B2350,#F6F4EC 38%,#FBEBCB 62%,#4A1D3B 80%,#0A0F26)' },
    { id: 'fajr', name: 'الفجر', bg: '#2B2350', nav: '#352C61', light: false, sw: 'linear-gradient(135deg,#352C61 50%,#FFC8A0 50%)' },
    { id: 'dhuhr', name: 'الظهيرة', bg: '#F6F4EC', nav: '#ffffff', light: true, sw: 'linear-gradient(135deg,#F6F4EC 50%,#0D6B5B 50%)' },
    { id: 'asr', name: 'العصر', bg: '#FBEBCB', nav: '#FFF6E4', light: true, sw: 'linear-gradient(135deg,#FBEBCB 50%,#B2540D 50%)' },
    { id: 'maghrib', name: 'الغروب', bg: '#4A1D3B', nav: '#5A2747', light: false, sw: 'linear-gradient(135deg,#5A2747 50%,#FFD9AA 50%)' },
    { id: 'isha', name: 'الليل', bg: '#0A0F26', nav: '#121A3A', light: false, sw: 'linear-gradient(135deg,#121A3A 50%,#A9B8FF 50%)' }
  ];
  THEMES.unshift(...DS, ...SKY);
  const SKY_OF = { fajr: 'fajr', sunrise: 'dhuhr', dhuhr: 'dhuhr', asr: 'asr', maghrib: 'maghrib', isha: 'isha' };
  function skyNow() { return (state && state.prev && SKY_OF[state.prev.key]) || store.get('skyLast', 'dhuhr'); }
  const sysDark = () => !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  let lastApplied = null;
  function applyTheme(id, save, ev) {
    const pick = id === 'auto' ? skyNow() : id === 'sys' ? (sysDark() ? 'dsd' : 'ds') : id;
    const t = THEMES.find((x) => x.id === pick && x.id !== 'auto' && x.id !== 'sys') || THEMES.find((x) => x.id === 'ds');
    if (save) store.set('theme', id);
    if (id === 'auto') store.set('skyLast', pick);
    document.querySelectorAll('.theme-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
    if (lastApplied === t.id) return;
    const apply = () => {
      document.documentElement.setAttribute('data-theme', t.id);
      const m = document.querySelector('meta[name=theme-color]');
      if (m) m.setAttribute('content', t.bg);
      if (B && B.setTheme) B.setTheme(t.bg, t.nav, t.light);
    };
    const first = lastApplied === null; lastApplied = t.id;
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
    if (!first && !reduce && document.startViewTransition) { try { document.startViewTransition(apply); } catch (e) { apply(); } } else apply();
  }
  if (window.matchMedia) { try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (store.get('theme', 'sys') === 'sys') applyTheme('sys', false); }); } catch (e) { /* متصفح قديم */ } }
  window.applySkyTheme = () => { if (store.get('theme', 'sys') === 'auto') applyTheme('auto', false); };
  THEMES.forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'theme-btn'; b.dataset.id = t.id;
    b.innerHTML = `<span class="sw" style="background:${t.sw}"></span><span>${t.name}</span>`;
    b.onclick = (e) => applyTheme(t.id, true, e);
    $('themes').appendChild(b);
  });
  // الثيمات الإضافية داخل قائمة قابلة للطي؛ تبقى الثلاثة الأساسية ظاهرة
  (function groupThemes() {
    const host = $('themes'), main = ['sys', 'ds', 'dsd'];
    const rest = [...host.children].filter((b) => !main.includes(b.dataset.id));
    const det = document.createElement('details'); det.className = 'themes-more';
    det.innerHTML = '<summary><span>ثيمات إضافية</span><span>' + rest.length + '</span></summary><div class="themes-grid"></div>';
    const g = det.querySelector('.themes-grid'); rest.forEach((b) => g.appendChild(b));
    host.appendChild(det);
    if (rest.some((b) => b.getAttribute('aria-pressed') === 'true')) det.open = true;
    host.addEventListener('click', () => { if (rest.some((b) => b.getAttribute('aria-pressed') === 'true')) det.open = true; });
  })();
  // التصميم الجديد: يُطبَّق مرة واحدة للجميع (ويمكن الرجوع لأي ثيم قديم من الإعدادات)
  if (!store.get('designV2', false)) { store.set('designV2', true); store.set('theme', 'eco'); }
  if (!store.get('designV4', false)) { store.set('designV4', true); store.set('theme', 'sys'); }
  applyTheme(store.get('theme', 'sys'), false);

  /* ---------- الإعدادات ---------- */
  const optText = (sel) => { const o = sel.options[sel.selectedIndex]; return o ? o.textContent : ''; };
  function syncSettingsText() {
    $('methodSub').textContent = optText($('method'));
    $('hijriSub').textContent = optText($('hijriAdj'));
    $('remindSub').textContent = optText($('remind'));
    const auto = state.city === GPS;
    $('autoLoc').checked = auto;
    $('autoSub').textContent = auto ? placeLabel() : 'متوقف · المدينة تُختار يدوياً';
    $('cityRow').hidden = auto;
    $('relocate').hidden = !auto;
    $('citySub').textContent = auto ? '' : state.city;
    document.querySelectorAll('#madhabSeg button').forEach((b) => b.classList.toggle('on', b.dataset.v === state.madhab));
    $('notify').checked = state.notify;
  }

  const citySel = $('city');
  window.PLACES.forEach((g) => {
    const og = document.createElement('optgroup'); og.label = g.group;
    g.items.forEach((it) => { const o = document.createElement('option'); o.value = it[0]; o.textContent = it[0]; og.appendChild(o); });
    citySel.appendChild(og);
  });
  citySel.value = Core.cityCoords(state.city) ? state.city : DEFAULT_CITY;
  citySel.onchange = (e) => {
    state.city = e.target.value; store.set('city', state.city);
    refresh();
  };
  $('autoLoc').onchange = (e) => {
    if (e.target.checked) {
      state.city = GPS; store.set('city', GPS);
      refresh(); autoLocate(true);
    } else {
      const near = state.gps ? Core.nearestPlace(state.gps) : null;
      const full = near && window.PLACES.flatMap((g) => g.items.map((i) => i[0])).find((n) => n.replace(/ \(.*\)/, '') === near);
      state.city = full || DEFAULT_CITY; store.set('city', state.city);
      citySel.value = state.city;
      refresh();
    }
  };
  $('relocate').onclick = () => autoLocate(true);
  $('placeChip').onclick = () => showTab('settings');

  $('method').value = state.method;
  $('method').onchange = (e) => { state.method = e.target.value; store.set('method', state.method); refresh(); };
  document.querySelectorAll('#madhabSeg button').forEach((b) => b.onclick = () => {
    state.madhab = b.dataset.v; store.set('madhab', state.madhab); refresh();
  });
  ORDER.forEach((k) => {
    const d = document.createElement('div');
    d.innerHTML = `${NAMES[k]}<input type="number" inputmode="numeric" step="1" min="-30" max="30" value="${state.adj[k] || 0}" aria-label="تعديل ${NAMES[k]}">`;
    d.querySelector('input').onchange = (e) => {
      state.adj[k] = Math.max(-30, Math.min(30, parseInt(e.target.value, 10) || 0));
      e.target.value = state.adj[k]; store.set('adj', state.adj); refresh();
    };
    $('adj').appendChild(d);
  });
  $('hijriAdj').value = String(state.hijriAdj);
  $('hijriAdj').onchange = (e) => { state.hijriAdj = +e.target.value; store.set('hijriAdj', state.hijriAdj); renderDates(); syncSettingsText(); };
  $('notify').onchange = (e) => { state.notify = e.target.checked; store.set('notify', state.notify); scheduleNotifications(); updateBell(); renderTimes(); };
  $('bellBtn').onclick = () => {
    state.notify = !state.notify; store.set('notify', state.notify);
    scheduleNotifications(); syncSettingsText(); renderTimes();
    toast(state.notify ? 'تم تفعيل تنبيهات الصلاة' : 'تم إيقاف تنبيهات الصلاة');
  };
  state.cd = store.get('cdNotif', true);
  $('cdNotif').checked = state.cd;
  $('showSec').hidden = !B;
  $('showGroup').hidden = !B;
  // العرض فوق كل الشاشات
  const ovOn = () => !!(B && B.overlayEnabled && B.overlayEnabled());
  function syncOverlayUI() {
    if (!B || !B.canOverlay) return;
    if (ovOn() && !B.canOverlay()) { B.setOverlay(false); }
    else if (ovOn()) { B.setOverlay(true); } // يبدأ الخدمة بعد منح الإذن
    $('ovNotif').checked = ovOn();
  }
  if (B && B.canOverlay) {
    syncOverlayUI();
    $('ovNotif').onchange = (e) => {
      if (e.target.checked) {
        B.setOverlay(true);
        if (!B.canOverlay()) { B.requestOverlay(); toast('اسمح بالعرض فوق التطبيقات ثم ارجع إلى هنا'); }
        else toast('سيظهر الوقت المتبقي فوق كل الشاشات');
      } else { B.setOverlay(false); }
    };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) syncOverlayUI(); });
  }
  if (B && B.setCountdown) B.setCountdown(state.cd);
  $('cdNotif').onchange = (e) => {
    state.cd = e.target.checked; store.set('cdNotif', state.cd);
    if (B && B.setCountdown) B.setCountdown(state.cd);
    toast(state.cd ? 'سيظهر الوقت المتبقي في الإشعارات وعلى شاشة القفل' : 'تم إيقاف عرض الوقت المتبقي');
  };
  [['afterRemind', 'afterRemind'], ['fastRemind', 'fastRemind'], ['eventsRemind', 'eventsRemind']].forEach(([id, key]) => {
    $(id).checked = !!state[key];
    $(id).onchange = (e) => { state[key] = e.target.checked; store.set(key, state[key]); scheduleNotifications(); };
  });
  // إعدادات تذكير الأذكار: تشغيل + وقت لكل من الصباح والمساء والنوم
  const ADHKAR_UI = {
    morning: { title: 'أذكار الصباح', opts: [['a:0', 'عند أذان الفجر'], ['a:10', 'بعد الفجر بـ10 دقائق'], ['a:25', 'بعد الفجر بـ25 دقيقة'], ['a:45', 'بعد الفجر بـ45 دقيقة'], ['s:15', 'قبل الشروق بـ15 دقيقة'], ['f', 'وقت أحدده بنفسي']] },
    evening: { title: 'أذكار المساء', opts: [['a:0', 'عند أذان العصر'], ['a:10', 'بعد العصر بـ10 دقائق'], ['a:20', 'بعد العصر بـ20 دقيقة'], ['a:45', 'بعد العصر بـ45 دقيقة'], ['m:15', 'قبل المغرب بـ15 دقيقة'], ['f', 'وقت أحدده بنفسي']] },
    sleep: { title: 'أذكار النوم', opts: [['a:30', 'بعد العشاء بـ30 دقيقة'], ['a:60', 'بعد العشاء بساعة'], ['a:90', 'بعد العشاء بساعة ونصف'], ['a:120', 'بعد العشاء بساعتين'], ['f', 'وقت أحدده بنفسي']] }
  };
  // يبني صفوف الإعداد (تشغيل + وقت) لمجموعة تذكيرات
  function renderCfg(boxId, key, UI) {
    const box = $(boxId);
    box.innerHTML = '';
    Object.keys(UI).forEach((type) => {
      const ui = UI[type], cfg = state[key][type];
      const label = (ui.opts.find((o) => o[0] === cfg.when) || ui.opts[0])[1];
      const save = () => { store.set(key, state[key]); scheduleNotifications(); renderCfg(boxId, key, UI); };
      const row = document.createElement('label');
      row.className = 'srow';
      row.innerHTML = `<span class="st"><b>تذكير ${ui.title}</b><small>${cfg.on ? (cfg.when === 'f' ? 'يومياً الساعة ' + cfg.fixed : label) : 'متوقف'}</small></span><input type="checkbox" class="switch" ${cfg.on ? 'checked' : ''}>`;
      row.querySelector('input').onchange = (e) => { cfg.on = e.target.checked; save(); };
      box.appendChild(row);
      if (!cfg.on) return;
      const sel = document.createElement('div');
      sel.className = 'srow sel';
      sel.innerHTML = `<span class="st"><b>وقت ${ui.title}</b><small>${label}</small></span><svg class="ic chev"><use href="#i-chev"/></svg><select aria-label="وقت ${ui.title}">${ui.opts.map((o) => `<option value="${o[0]}" ${o[0] === cfg.when ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>`;
      sel.querySelector('select').onchange = (e) => { cfg.when = e.target.value; save(); };
      box.appendChild(sel);
      if (cfg.when === 'f') {
        const t = document.createElement('label');
        t.className = 'srow';
        t.innerHTML = `<span class="st"><b>الساعة</b><small>بتوقيت فلسطين</small></span><input type="time" class="time-in" value="${cfg.fixed}">`;
        t.querySelector('input').onchange = (e) => { if (e.target.value) { cfg.fixed = e.target.value; save(); } };
        box.appendChild(t);
      }
    });
  }
  const JUMAH_UI = {
    prep: { title: 'الاستعداد للجمعة', opts: [['b:120', 'قبل الجمعة بساعتين'], ['b:90', 'قبل الجمعة بساعة ونصف'], ['b:60', 'قبل الجمعة بساعة'], ['b:45', 'قبل الجمعة بـ45 دقيقة'], ['f', 'وقت أحدده بنفسي']] },
    kahf: { title: 'سورة الكهف', opts: [['a:0', 'عند أذان الفجر'], ['a:30', 'بعد الفجر بنصف ساعة'], ['a:60', 'بعد الفجر بساعة'], ['s:15', 'قبل الشروق بـ15 دقيقة'], ['f', 'وقت أحدده بنفسي']] },
    salawat: { title: 'الصلاة على النبي ﷺ', opts: [['f', 'وقت أحدده بنفسي'], ['b:180', 'قبل الجمعة بـ3 ساعات'], ['b:60', 'قبل الجمعة بساعة'], ['a:30', 'بعد الجمعة بنصف ساعة'], ['a:120', 'بعد الجمعة بساعتين']] },
    hour: { title: 'ساعة الإجابة', opts: [['a:0', 'عند أذان العصر'], ['a:5', 'بعد العصر بـ5 دقائق'], ['a:15', 'بعد العصر بـ15 دقيقة'], ['m:60', 'قبل المغرب بساعة'], ['m:30', 'قبل المغرب بنصف ساعة'], ['f', 'وقت أحدده بنفسي']] }
  };
  const renderAdhkarCfg = () => renderCfg('adhkarCfg', 'adhkarCfg', ADHKAR_UI);
  const renderJumahCfg = () => renderCfg('jumahCfg', 'jumahCfg', JUMAH_UI);
  $('fridayLabel').checked = state.fridayLabel !== false;
  $('fridayLabel').onchange = (e) => { state.fridayLabel = e.target.checked; store.set('fridayLabel', state.fridayLabel); refresh(); };
  renderJumahCfg();
  renderAdhkarCfg();
  $('remind').value = String(state.remind);
  $('remind').onchange = (e) => { state.remind = +e.target.value; store.set('remind', state.remind); scheduleNotifications(); syncSettingsText(); };
  $('testNotif').onclick = () => {
    if (B && B.notificationsAllowed()) B.testNotification();
    else toast(B ? 'التنبيهات غير مفعّلة. فعّلها من إعدادات النظام للتطبيق.' : 'التنبيهات متاحة في تطبيق أندرويد فقط.');
  };
  ['method', 'hijriAdj', 'remind'].forEach((id) => $(id).addEventListener('change', syncSettingsText));

  /* ---------- الشاشة الرئيسية: ودجت / اختصار / تثبيت PWA ---------- */
  const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  let deferredPrompt = null;
  if (B && B.pinWidget) {
    $('pinWidget').hidden = false;
    $('pinShortcut').hidden = false;
    $('pinWidget').onclick = () => {
      let ok = false;
      try { ok = B.pinWidget(); } catch (e) { /* ignore */ }
      toast(ok ? 'اتبع نافذة النظام لإضافة الودجت إلى شاشتك' : 'أضفه يدوياً: اضغط مطوّلاً على الشاشة الرئيسية ← الودجات ← مواقيت الصلاة');
    };
    $('pinShortcut').onclick = () => {
      let ok = false;
      try { ok = B.pinShortcut(); } catch (e) { /* ignore */ }
      toast(ok ? 'اتبع نافذة النظام لإضافة الاختصار' : 'أضفه يدوياً: اضغط مطوّلاً على أيقونة التطبيق ← إضافة إلى الشاشة الرئيسية');
    };
  } else if (!standalone) {
    $('installPwa').hidden = false;
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; });
    $('installPwa').onclick = async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch (e) { /* ignore */ }
        deferredPrompt = null;
      } else {
        toast('من قائمة المتصفح اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية"');
      }
    };
  } else {
    $('homeGroup').previousElementSibling.hidden = true;
    $('homeGroup').hidden = true;
  }

  /* ---------- التنقل ---------- */
  const App = { screens: {} };
  const PARENT = { hr: 'more', mgmt: 'more', agenda: 'more', qada: 'more', asma: 'more', fx: 'more', pay: 'more', mail: 'more', news: 'more', duas: 'more', khatma: 'more', calendar: 'more', mosques: 'more', tasbih: 'more', azkar: 'more', jumah: 'more', hadith: 'more', seerah: 'more', lessons: 'more', story: 'more', reader: 'quran' };
  const stack = [];
  let current = 'times';
  const isActive = (n) => current === n;
  function showTab(name, opts) {
    opts = opts || {};
    if (opts.push && current !== name) stack.push(current);
    if (!opts.push && !opts.back) stack.length = 0;
    current = name;
    const navTab = PARENT[name] || name;
    document.querySelectorAll('.dock button').forEach((x) => x.classList.toggle('on', x.dataset.tab === navTab));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + name));
    if (App.screens[name]) App.screens[name](opts);
    if (!opts.keepScroll) window.scrollTo(0, 0);
  }
  const go = (name, opts) => showTab(name, Object.assign({ push: true }, opts));
  function goBack() {
    const prev = stack.pop() || PARENT[current] || 'times';
    showTab(prev, { back: true, keepScroll: false });
  }
  document.querySelectorAll('.dock button').forEach((b) => b.onclick = () => showTab(b.dataset.tab));
  // التمرير الجانبي بين التبويبات الرئيسية + اهتزاز خفيف
  (function swipeTabs() {
    const ORDER = ['times', 'qibla', 'quran', 'more', 'settings'];
    let sx = 0, sy = 0, t0 = 0, ok = false;
    document.addEventListener('touchstart', (e) => {
      const t = e.target;
      ok = e.touches.length === 1 && ORDER.includes(current) && !(t.closest && t.closest('input,textarea,select,.leaflet-container,.sheet,#remPop,.seg,.fl,.hr2-nav,[data-noswipe],[role=dialog],.modal,.overlay'));
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; t0 = Date.now();
    }, { passive: true });
    document.addEventListener('touchend', (e) => {
      if (!ok) return; ok = false;
      const c = e.changedTouches[0], dx = c.clientX - sx, dy = c.clientY - sy;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2 || Date.now() - t0 > 600) return;
      const n = ORDER[ORDER.indexOf(current) + (dx > 0 ? 1 : -1)];
      if (n) { showTab(n); try { navigator.vibrate && navigator.vibrate(8); } catch (x) {} }
    }, { passive: true });
  })();
  document.querySelectorAll('.back').forEach((b) => b.onclick = goBack);
  document.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => go(b.dataset.go));
  $('openAzkar').onclick = () => go('azkar');
  // فتح شاشة من إشعار: "azkar:morning" أو "calendar"
  window.openTab = (spec) => {
    const [tab, arg] = String(spec).split(':');
    stack.length = 0;
    if (tab === 'azkar' && arg && window.setAzkarMode) window.setAzkarMode(arg);
    if (tab === 'hr' && arg) {   // اختصارات أيقونة التطبيق: hr:unreg | hr:export | hr:lv | hr:act
      showTab('hr', { push: false });
      setTimeout(() => { if (arg === 'export') window.hrExport && window.hrExport(); else window.hrGoTab && window.hrGoTab(arg); }, 200);
      return;
    }
    showTab(tab, { push: false });
    if (PARENT[tab]) { stack.push(PARENT[tab]); }
  };
  // السحب للأسفل للتحديث والمزامنة
  App.pull = App.pull || {};
  (function pullToRefresh() {
    const MAIN = ['times', 'qibla', 'quran', 'more', 'settings'];
    const ind = document.createElement('div'); ind.id = 'ptr'; ind.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><path d="M12 5v13m0 0l-5-5m5 5l5-5"/></svg>'; document.body.appendChild(ind);
    let y0 = 0, x0 = 0, on = false, dy = 0, busy = false, armed = false;
    const TH = 84;
    const handler = () => (App.pull[current] ? App.pull[current] : (current === 'times' ? () => { if (window.renderWeather) window.renderWeather(true); if (window.refreshFx) window.refreshFx(); refresh(); } : (MAIN.includes(current) ? () => refresh() : null)));
    const scrolled = (t) => { for (let n = t; n && n !== document.body; n = n.parentElement) { if (n.scrollTop > 0) return true; } return (document.scrollingElement || document.documentElement).scrollTop > 0; };
    const show = (d) => { ind.style.opacity = Math.min(1, d / 50); ind.style.transform = `translate(-50%, ${Math.min(d, 140) * 0.55}px) rotate(${Math.min(d / TH, 1) * 180}deg)`; ind.classList.toggle('ready', d >= TH); };
    const hide = () => { ind.classList.remove('spin', 'ready'); ind.style.opacity = 0; ind.style.transform = 'translate(-50%, 0)'; };
    document.addEventListener('touchstart', (e) => {
      const t = e.target;
      on = !busy && e.touches.length === 1 && !!handler() && !scrolled(t) && !(t.closest && t.closest('input,textarea,select,.leaflet-container,.sheet,#remPop,[data-nopull],[role=dialog],.modal,.overlay,.seg,.fl,.chips'));
      if (on && $('hrSheet') && !$('hrSheet').hidden && current === 'hr') on = false;
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; armed = false;
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (!on) return;
      const d = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
      if (d <= 0 || dx > d) { if (dy) { hide(); dy = 0; } if (d <= 0) on = on && true; return; }
      if (scrolled(e.target)) { on = false; hide(); return; }
      dy = d; show(d);
      if (d >= TH && !armed) { armed = true; try { navigator.vibrate && navigator.vibrate(12); } catch (x) {} } else if (d < TH) armed = false;
    }, { passive: true });
    document.addEventListener('touchend', async () => {
      if (!on) return; on = false;
      if (dy < TH) { hide(); return; }
      const h = handler(); if (!h) { hide(); return; }
      busy = true; ind.classList.add('spin'); ind.style.opacity = 1; ind.style.transform = 'translate(-50%, 48px)';
      const t0 = Date.now();
      try { await h(); } catch (e) { /* يظهر الخطأ من الوحدة نفسها */ }
      const wait = Math.max(0, 800 - (Date.now() - t0)); await new Promise((r) => setTimeout(r, wait));
      hide(); busy = false;
      if (!['hr', 'news', 'mail', 'mgmt'].includes(current)) toast('تم التحديث');
    }, { passive: true });
  })();
  // هيكل عظمي لحالات التحميل (بدل نص «جارٍ التحميل»)
  App.skeleton = (n) => Array.from({ length: n || 6 }, () => '<div class="ds-skrow"><i class="ds-sk av"></i><div><i class="ds-sk" style="width:60%"></i><i class="ds-sk" style="width:38%;height:10px;margin-top:8px"></i></div><i class="ds-sk" style="width:40px"></i></div>').join('');
  // شريط انقطاع الاتصال
  (function offlineBar() {
    const bar = document.createElement('div'); bar.className = 'ds-offline'; bar.hidden = true; bar.setAttribute('role', 'status');
    bar.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><path d="M3 9a14 14 0 0118 0M6 12.500a9.500 9.500 0 0112 0M9 16a5 5 0 016 0M12 19.500h.01M4 4l16 16"/></svg><span>لا يوجد اتصال. تُعرض البيانات المحفوظة على الجوال.</span>';
    document.body.appendChild(bar);
    const upd = () => { const off = navigator.onLine === false; bar.hidden = !off; };
    window.addEventListener('offline', upd); window.addEventListener('online', () => { upd(); toast('عاد الاتصال'); });
    upd();
  })();
  // اهتزاز خفيف عند الضغط على عناصر التنقل والأزرار الرئيسية
  document.addEventListener('pointerdown', (e) => { const t = e.target; if (t.closest && t.closest('.dock button,.btn-gold,.btn-primary,.hr2-n,.chip,.hub-card')) { try { navigator.vibrate && navigator.vibrate(6); } catch (x) {} } }, { passive: true });
  Object.assign(App, { $, state, store, B, icon, toast, go, showTab, goBack, refresh: () => refresh(), isActive, reschedule: () => scheduleNotifications() });
  window.App = App;

  /* ---------- التحديث الإجباري ---------- */
  window.showUpdate = (info) => {
    $('update').hidden = false;
    $('updVer').textContent = `الإصدار ${info.versionName} متاح، ولا يمكن متابعة الاستخدام قبل التحديث.`;
    $('updNotes').textContent = info.notes || '';
    $('updBtn').textContent = info.ready ? 'تثبيت الآن' : 'تحديث الآن';
    if (info.ready) $('updMsg').textContent = 'تم تنزيل التحديث مسبقاً، اضغط للتثبيت فوراً';
    $('updBtn').onclick = () => {
      $('updBtn').disabled = true;
      $('updBar').style.display = 'block';
      $('updMsg').textContent = info.ready ? 'جارٍ فتح نافذة التثبيت…' : 'جارٍ تنزيل التحديث…';
      window.AndroidBridge.startUpdate(info.apk);
    };
  };
  window.updateProgress = (pct) => {
    $('updBar').firstElementChild.style.width = pct + '%';
    $('updMsg').textContent = pct >= 100 ? 'اضغط "تثبيت" في النافذة التي ظهرت' : `جارٍ التنزيل ${pct}%`;
    if (pct >= 100) $('updBtn').disabled = false;
  };
  window.updateError = (msg) => { $('updMsg').textContent = msg; $('updBtn').disabled = false; };

  /* ---------- تشغيل ---------- */
  function refresh() {
    resolveCoords();
    renderDates();
    renderTimes();
    if (window.renderJumahBanner) window.renderJumahBanner();
    if (window.renderWeather) window.renderWeather();
    renderQibla();
    syncSettingsText();
    scheduleNotifications();
  }
  $('qiblaCard').onclick = () => showTab('qibla');
  buildDial();
  renderTasbih();
  renderAzkar();
  refresh();
  autoLocate(false);
  setInterval(() => { if (!document.hidden) autoLocate(false); }, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderDates(); renderTimes(); renderAzkar(); autoLocate(false); } });
  if (B) $('appVer').textContent = 'رقم الإصدار ' + B.versionCode();

  // تطبيق ويب قابل للتثبيت (PWA)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
