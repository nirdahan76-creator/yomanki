'use strict';
/* יומנקי — יומן החלמה. כל המידע נשמר מקומית במכשיר (localStorage + IndexedDB). */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const DAY = 86400000;
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDate = d => new Date(d).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
const fmtTime = d => new Date(d).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- תוכן ---------- */
const ADDICTIONS = {
  drugs: { label: 'סמים', short: 'סמים' },
  alcohol: { label: 'אלכוהול', short: 'אלכוהול' },
  smoking: { label: 'עישון', short: 'עישון' },
  gambling: { label: 'הימורים', short: 'הימורים' },
  other: { label: 'התמכרות אחרת', short: 'ההתמכרות' },
};

const MILESTONES = [
  { d: 1, name: 'יום ראשון', coin: '24<br>שעות', color: '#7fb3a6' },
  { d: 3, name: '3 ימים', coin: '3<br>ימים', color: '#5aa58f' },
  { d: 7, name: 'שבוע', coin: 'שבוע', color: '#3f9a86' },
  { d: 14, name: 'שבועיים', coin: '2<br>שבועות', color: '#2f7d6d' },
  { d: 21, name: '3 שבועות', coin: '3<br>שבועות', color: '#4a8fc2' },
  { d: 30, name: 'חודש', coin: 'חודש', color: '#3c6fb0' },
  { d: 60, name: 'חודשיים', coin: '2<br>חודשים', color: '#6a5bb5' },
  { d: 90, name: '3 חודשים', coin: '90<br>יום', color: '#8a4fb0' },
  { d: 120, name: '4 חודשים', coin: '4<br>חודשים', color: '#b04f9a' },
  { d: 180, name: 'חצי שנה', coin: 'חצי<br>שנה', color: '#c4524a' },
  { d: 270, name: '9 חודשים', coin: '9<br>חודשים', color: '#d4703a' },
  { d: 365, name: 'שנה!', coin: 'שנה', color: '#d9a02b' },
  { d: 545, name: 'שנה וחצי', coin: '1.5<br>שנים', color: '#c9a227' },
  { d: 730, name: 'שנתיים', coin: '2<br>שנים', color: '#b8952a' },
  { d: 1095, name: '3 שנים', coin: '3<br>שנים', color: '#a8892a' },
  { d: 1825, name: '5 שנים', coin: '5<br>שנים', color: '#8f7a2e' },
  { d: 3650, name: '10 שנים', coin: '10<br>שנים', color: '#5e5326' },
];

const HABIT_TOKENS = [
  { id: 'ci1', name: "צ'ק-אין ראשון", coin: '✔️', color: '#3f9a86', test: s => s.checkins >= 1 },
  { id: 'st7', name: "7 צ'ק-אין ברצף", coin: '🔥7', color: '#e8a23a', test: s => s.bestCheckinStreak >= 7 },
  { id: 'st30', name: "30 צ'ק-אין ברצף", coin: '🔥30', color: '#d4703a', test: s => s.bestCheckinStreak >= 30 },
  { id: 'j1', name: 'רשומה ראשונה ביומן', coin: '✍️', color: '#4a8fc2', test: s => s.entries >= 1 },
  { id: 'v1', name: 'קול או וידאו ראשון', coin: '🎙️', color: '#6a5bb5', test: s => s.media >= 1 },
  { id: 'j25', name: '25 רשומות ביומן', coin: '📖25', color: '#8a4fb0', test: s => s.entries >= 25 },
  { id: 'urge', name: 'עמדתי מול דחף חזק', coin: '💪', color: '#c4524a', test: s => s.strongUrgesResisted >= 1 },
  { id: 'urge10', name: '10 דחפים שעברתי', coin: '🦁', color: '#b04f9a', test: s => s.strongUrgesResisted >= 10 },
];

const AFFIRMATIONS = [
  'רק להיום. לא צריך לנצח את כל החיים — רק את היום הזה.',
  'כל יום נקי הוא הוכחה שאת/ה מסוגל/ת.',
  'הדחף הוא גל. הוא עולה, מגיע לשיא — ויורד. את/ה חזק/ה יותר מהגל.',
  'החלמה היא לא קו ישר. היא כיוון.',
  'מותר לבקש עזרה. זה סימן לכוח, לא לחולשה.',
  'הגוף שלך מתחיל להחלים כבר עכשיו, גם אם לא מרגישים את זה.',
  'את/ה לא ההתמכרות שלך. את/ה האדם שבוחר כל יום מחדש.',
  'צעד קטן היום הוא שינוי גדול בעוד שנה.',
  'אתמול נגמר. מחר עוד לא הגיע. יש לך את היום.',
  'אפשר להרגיש רע ועדיין לבחור טוב.',
  'כל פעם שאמרת "לא" — חיזקת את ה"כן" לחיים שלך.',
  'תהיה/י סבלני/ת עם עצמך. ריפוי לוקח זמן.',
  'מה שעשית אתמול לא מגדיר את מה שתעשה/י היום.',
  'יש אנשים שמחכים לגרסה הזאת שלך. וגם את/ה.',
];

const PROMPTS = [
  'מה עזר לך היום להישאר בדרך?',
  'על מה את/ה מודה היום?',
  'מה הרגע הכי קשה היום, ואיך התמודדת איתו?',
  'מה היית אומר/ת לעצמך ביום הראשון?',
  'מה השתנה בך מאז שהתחלת?',
  'מי עזר לך השבוע? מה היית רוצה להגיד לו/לה?',
  'מה מעורר אצלך דחף, ומה אפשר לעשות במקום?',
  'איך את/ה רוצה שהחיים שלך ייראו בעוד שנה?',
  'מה עשית היום רק בשביל עצמך?',
];

const HELPERS = ['פגישה / קבוצת תמיכה', 'שיחה עם חבר/ה', 'ספורט', 'מדיטציה / נשימות', 'עבודה', 'משפחה', 'יצירה / תחביב', 'טבע / הליכה', 'שינה טובה', 'טיפול'];

const QUESTIONS = [
  { k: 'day', q: 'איך עבר היום?', lo: 'קשה מאוד', hi: 'מצוין', emo: ['😣', '😟', '😕', '😐', '🙂', '😊', '😄'] },
  { k: 'craving', q: 'כמה חשבת על {X} היום?', lo: 'בכלל לא', hi: 'כל הזמן', min: 0, emo: ['😌', '🙂', '😐', '😬', '😰', '🥵'] },
  { k: 'energy', q: 'רמת האנרגיה', lo: 'מרוקן/ת', hi: 'מלא/ת אנרגיה', emo: ['🪫', '😴', '😐', '🙂', '⚡'] },
  { k: 'mood', q: 'מצב הרוח', lo: 'עצוב/ה', hi: 'שמח/ה', emo: ['😢', '😕', '😐', '🙂', '😁'] },
  { k: 'sleep', q: 'איכות השינה בלילה', lo: 'גרועה', hi: 'מעולה', emo: ['😵', '🥱', '😐', '🙂', '😴'] },
  { k: 'stress', q: 'רמת הלחץ', lo: 'רגוע/ה', hi: 'לחוץ/ה מאוד', emo: ['😌', '🙂', '😐', '😣', '🤯'] },
];

/* ---------- אחסון ---------- */
const LS = {
  get: (k, def = null) => { try { return JSON.parse(localStorage.getItem('yomanki_' + k)) ?? def; } catch { return def; } },
  set: (k, v) => localStorage.setItem('yomanki_' + k, JSON.stringify(v)),
};

const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('yomanki', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('entries', { keyPath: 'id' });
        d.createObjectStore('checkins', { keyPath: 'date' });
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  req(store, mode, fn) {
    return new Promise((res, rej) => {
      const r = fn(this.db.transaction(store, mode).objectStore(store));
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  },
  put: (s, v) => DB.req(s, 'readwrite', o => o.put(v)),
  get: (s, k) => DB.req(s, 'readonly', o => o.get(k)),
  all: s => DB.req(s, 'readonly', o => o.getAll()),
  del: (s, k) => DB.req(s, 'readwrite', o => o.delete(k)),
  clear: s => DB.req(s, 'readwrite', o => o.clear()),
};

/* ---------- מצב ---------- */
let profile = LS.get('profile');
let tab = 'home';
let clockTimer = null;

const addictionShort = () => (ADDICTIONS[profile?.addiction] || ADDICTIONS.drugs).short;
const cleanStart = () => parseKey(profile.cleanDate).getTime();
const daysClean = () => Math.max(0, Math.floor((Date.now() - cleanStart()) / DAY));
const dayNumberAt = ts => Math.max(0, Math.floor((ts - cleanStart()) / DAY)) + 1;

async function computeStats() {
  const [checkins, entries] = await Promise.all([DB.all('checkins'), DB.all('entries')]);
  const keys = new Set(checkins.map(c => c.date));
  // רצף צ'ק-אין נוכחי (מסתיים היום או אתמול) והרצף הארוך ביותר
  const sorted = [...keys].sort();
  let best = 0, run = 0, prev = null;
  for (const k of sorted) {
    const t = parseKey(k).getTime();
    run = prev !== null && Math.round((t - prev) / DAY) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  let cur = 0;
  const d = new Date();
  if (!keys.has(dkey(d))) d.setDate(d.getDate() - 1);
  while (keys.has(dkey(d))) { cur++; d.setDate(d.getDate() - 1); }
  return {
    checkins: checkins.length, checkinList: checkins, entriesList: entries,
    entries: entries.length, media: entries.filter(e => e.type !== 'text').length,
    currentCheckinStreak: cur, bestCheckinStreak: best,
    strongUrgesResisted: checkins.filter(c => c.craving >= 7 && !c.used).length,
  };
}

function earnedTokenIds(stats) {
  const days = daysClean();
  const ids = MILESTONES.filter(m => days >= m.d).map(m => 'm' + m.d);
  HABIT_TOKENS.forEach(h => { if (h.test(stats)) ids.push(h.id); });
  return ids;
}

/* בודק אם הושגו אסימונים חדשים ומציג חגיגה */
async function checkNewTokens() {
  const stats = await computeStats();
  const seen = new Set(LS.get('seen', []));
  const fresh = earnedTokenIds(stats).filter(id => !seen.has(id));
  if (!fresh.length) return false;
  fresh.forEach(id => seen.add(id));
  LS.set('seen', [...seen]);
  const tokens = fresh.map(tokenById);
  celebrate(tokens);
  return true;
}

function tokenById(id) {
  if (id[0] === 'm' && /^m\d+$/.test(id)) { const m = MILESTONES.find(x => 'm' + x.d === id); return { ...m, id }; }
  return HABIT_TOKENS.find(h => h.id === id);
}

/* ---------- ניווט ---------- */
function go(t) {
  tab = t;
  clearInterval(clockTimer);
  stopRecording(true);
  $$('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  window.scrollTo(0, 0);
  ({ home: renderHome, journal: renderJournal, checkin: renderCheckin, tokens: renderTokens, insights: renderInsights })[t]();
}

function showChrome(on) {
  $('#topbar').hidden = !on; $('#tabbar').hidden = !on; $('#sosBtn').hidden = !on;
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

function openModal(html, onBind) {
  $('#modalCard').innerHTML = html;
  $('#modal').hidden = false;
  onBind && onBind($('#modalCard'));
}
function closeModal() { $('#modal').hidden = true; $('#modalCard').innerHTML = ''; breathing.stop(); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });

/* ---------- הרשמה ---------- */
function renderOnboarding() {
  showChrome(false);
  $('#view').innerHTML = `
  <div class="onb">
    <div class="hero">
      <img class="logo" src="icon.svg" alt="">
      <h1>ברוכים הבאים ליומנקי</h1>
      <p class="muted">היומן האישי שלך לדרך החדשה. כתיבה, קול ווידאו, צ'ק-אין יומי ואסימונים על כל הישג.<br>הכל נשמר רק במכשיר שלך.</p>
    </div>
    <div class="card">
      <label class="field">איך לקרוא לך?
        <input type="text" id="oName" placeholder="שם או כינוי" maxlength="30">
      </label>
      <label class="field">ממה את/ה נגמל/ת?
        <select id="oAdd">
          ${Object.entries(ADDICTIONS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
        </select>
      </label>
      <label class="field">מאיזה תאריך את/ה נקי/ה? <span class="muted">(יום הגמילה)</span>
        <input type="date" id="oDate" value="${dkey()}" max="${dkey()}">
      </label>
      <label class="field">למה את/ה עושה את זה? <span class="muted">(נציג לך את זה ברגעים קשים)</span>
        <textarea id="oWhy" placeholder="בשביל הילדים שלי, בשביל הבריאות, כדי להרגיש שוב חופשי/ה..."></textarea>
      </label>
      <button class="btn block" id="oGo">מתחילים 🌱</button>
    </div>
    <p class="muted small center">יומנקי היא כלי תומך ולא מחליפה טיפול מקצועי. · <a href="privacy.html">מדיניות פרטיות</a></p>
  </div>`;
  $('#oGo').onclick = async () => {
    const name = $('#oName').value.trim();
    if (!name) { $('#oName').focus(); return toast('נשמח לדעת איך לקרוא לך'); }
    profile = {
      name, addiction: $('#oAdd').value, cleanDate: $('#oDate').value || dkey(),
      why: $('#oWhy').value.trim(), contactName: '', contactPhone: '',
      createdAt: Date.now(), relapses: [], bestStreak: 0,
    };
    LS.set('profile', profile);
    start();
  };
}

/* ---------- בית ---------- */
async function renderHome() {
  const stats = await computeStats();
  const days = daysClean();
  const next = MILESTONES.find(m => m.d > days);
  const prevM = [...MILESTONES].reverse().find(m => m.d <= days);
  const from = prevM ? prevM.d : 0;
  const pct = next ? Math.round(((days - from) / (next.d - from)) * 100) : 100;
  const today = stats.checkinList.find(c => c.date === dkey());
  const aff = AFFIRMATIONS[(days + new Date().getDate()) % AFFIRMATIONS.length];
  const hour = new Date().getHours();
  const due = !!(profile.reminderOn || profile.reminderCal) && msUntilReminder() <= 0;
  const hello = hour < 12 ? 'בוקר טוב' : hour < 17 ? 'צהריים טובים' : hour < 21 ? 'ערב טוב' : 'לילה טוב';

  $('#view').innerHTML = `
    <h1>${hello}, ${esc(profile.name)} 👋</h1>
    <div class="card counter">
      <div class="days">${days}</div>
      <div class="label">${days === 1 ? 'יום' : 'ימים'} נקי/ה מ${esc(addictionShort())}</div>
      <div class="clock" id="clock"></div>
      ${next ? `<div class="progress"><div style="width:${pct}%"></div></div>
      <div class="small">עוד ${next.d - days} ${next.d - days === 1 ? 'יום' : 'ימים'} לאסימון "${next.name}"</div>` : '<div class="small">עברת את כל אבני הדרך. אגדה. 👑</div>'}
    </div>

    <div class="card warm">
      <div class="muted small">המחשבה של היום</div>
      <div class="quote">${aff}</div>
    </div>

    ${today ? `
      <div class="card soft">
        <h3>✅ הצ'ק-אין של היום הושלם</h3>
        <div class="muted">יום: ${today.day}/10 · אנרגיה: ${today.energy}/10 · מחשבות על ${esc(addictionShort())}: ${today.craving}/10</div>
        <button class="btn light block" style="margin-top:10px" data-go="checkin">עריכה</button>
      </div>` : `
      <div class="card ${due ? 'warm' : ''}">
        <h3>${due ? "⏰ הגיע הזמן לצ'ק-אין" : '📝 איך היה היום?'}</h3>
        <p class="muted">דקה אחת של צ'ק-אין עוזרת לראות את ההתקדמות לאורך זמן.${stats.currentCheckinStreak ? ` רצף נוכחי: 🔥 ${stats.currentCheckinStreak}` : ''}</p>
        <button class="btn block" data-go="checkin">לצ'ק-אין היומי</button>
        ${!profile.reminderOn && !profile.reminderCal ? '<button class="del" id="setRem" style="margin-top:10px">⏰ להגדיר תזכורת יומית</button>' : ''}
      </div>`}

    <h2 style="margin-top:20px">כתיבה ביומן</h2>
    <div class="grid3">
      <button class="quick" data-compose="text"><span>✍️</span>כתיבה</button>
      <button class="quick" data-compose="audio"><span>🎙️</span>הקלטה</button>
      <button class="quick" data-compose="video"><span>🎥</span>וידאו</button>
    </div>

    ${profile.bestStreak > days ? `<p class="muted center" style="margin-top:18px">השיא שלך: ${profile.bestStreak} ימים. כל יום מקרב אותך אליו 💚</p>` : ''}

    <button class="btn ghost block" id="shareBtn" style="margin-top:22px">💚 שיתוף יומנקי עם מישהו שזה יכול לעזור לו</button>
  `;
  $('#shareBtn').onclick = openShare;
  $('#setRem')?.addEventListener('click', openSettings);
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  $$('[data-compose]').forEach(b => b.onclick = () => { composeMode = b.dataset.compose; go('journal'); });

  const tick = () => {
    if (!profile) return;
    const ms = Date.now() - cleanStart();
    const h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
    const el = $('#clock'); if (el) el.textContent = `${days} ימים · ${pad(h)}:${pad(m)}:${pad(s)}`;
  };
  tick(); clockTimer = setInterval(tick, 1000);
}

/* ---------- צ'ק-אין ---------- */
async function renderCheckin() {
  const existing = await DB.get('checkins', dkey());
  const v = existing || { day: 5, craving: 0, energy: 5, mood: 5, sleep: 5, stress: 5, used: false, helpers: [], proud: '', grateful: '' };
  const emoFor = (q, val) => { const min = q.min ?? 1; const i = Math.round(((val - min) / (10 - min)) * (q.emo.length - 1)); return q.emo[i]; };

  $('#view').innerHTML = `
    <h1>צ'ק-אין יומי</h1>
    <p class="muted">${fmtDate(Date.now())} · יום ${daysClean() + 1} בדרך. אין תשובות נכונות — רק כנות.</p>
    <div class="card">
      ${QUESTIONS.map(q => `
        <div class="q">
          <div class="q-head"><span>${q.q.replace('{X}', esc(addictionShort()))}</span><span class="q-val" id="v_${q.k}">${emoFor(q, v[q.k])} ${v[q.k]}</span></div>
          <input type="range" min="${q.min ?? 1}" max="10" value="${v[q.k]}" data-k="${q.k}">
          <div class="q-scale"><span>${q.lo}</span><span>${q.hi}</span></div>
        </div>`).join('')}
    </div>

    <div class="card">
      <h3>מה עזר לי היום?</h3>
      <div class="chips" id="helpers">
        ${HELPERS.map(h => `<button class="chip ${v.helpers?.includes(h) ? 'on' : ''}">${h}</button>`).join('')}
      </div>
    </div>

    <div class="card">
      <h3>האם השתמשת היום?</h3>
      <p class="muted small">התשובה נשארת רק אצלך. כנות היא חלק מההחלמה, ומעידה היא לא סוף הדרך.</p>
      <div class="seg" id="used">
        <button data-v="0" class="${!v.used ? 'on' : ''}">לא 💚</button>
        <button data-v="1" class="${v.used ? 'on' : ''}">כן</button>
      </div>
    </div>

    <div class="card">
      <label class="field" style="margin-top:0">דבר אחד שאני גאה בו היום
        <input type="text" id="proud" value="${esc(v.proud)}" placeholder="אפילו משהו קטן">
      </label>
      <label class="field">על מה אני מודה היום?
        <input type="text" id="grateful" value="${esc(v.grateful)}" placeholder="אדם, רגע, דבר">
      </label>
    </div>

    <button class="btn block" id="saveCi">שמירה</button>
  `;

  $$('input[type=range]').forEach(r => r.oninput = () => {
    const q = QUESTIONS.find(x => x.k === r.dataset.k);
    $('#v_' + q.k).textContent = `${emoFor(q, +r.value)} ${r.value}`;
  });
  $$('#helpers .chip').forEach(c => c.onclick = () => c.classList.toggle('on'));
  $$('#used button').forEach(b => b.onclick = () => { $$('#used button').forEach(x => x.classList.remove('on')); b.classList.add('on'); });

  $('#saveCi').onclick = async () => {
    const rec = { date: dkey(), savedAt: Date.now() };
    $$('input[type=range]').forEach(r => rec[r.dataset.k] = +r.value);
    rec.helpers = $$('#helpers .chip.on').map(c => c.textContent);
    rec.used = $('#used .on').dataset.v === '1';
    rec.proud = $('#proud').value.trim();
    rec.grateful = $('#grateful').value.trim();
    await DB.put('checkins', rec);
    if (rec.used && !existing?.used) return relapseFlow();
    feedback(rec);
  };
}

function feedback(c) {
  const msgs = [];
  if (c.craving >= 7) msgs.push(`💪 הרגשת דחף חזק ל${addictionShort()} — ובכל זאת עמדת בזה. זה בדיוק הכוח שבונה החלמה.`);
  else if (c.craving >= 4) msgs.push('🌊 היו מחשבות, והן עברו. כל גל שעובר מחליש את הבא.');
  else msgs.push(`😌 יום עם מעט מחשבות על ${addictionShort()}. ככה נראית התקדמות.`);
  if (c.day >= 7) msgs.push('☀️ יום טוב! שווה לכתוב ביומן מה עשה אותו טוב, כדי לחזור לזה.');
  else if (c.day <= 3) msgs.push('🤍 יום קשה — ועדיין עברת אותו. ימים קשים הם חלק מהדרך, לא סימן לכישלון.');
  if (c.energy <= 3) msgs.push('🪫 אנרגיה נמוכה זה טבעי בתהליך. אולי ללכת לישון קצת יותר מוקדם הלילה?');
  if (c.sleep <= 3) msgs.push('😴 השינה לא הייתה טובה. נסה/י לוותר על מסכים שעה לפני השינה.');
  if (c.stress >= 8) msgs.push('🫁 רמת לחץ גבוהה. תרגיל נשימה של 2 דקות יכול לעזור — יש אחד בכפתור "רגע קשה?".');
  if (c.helpers.length) msgs.push(`🧩 מה שעזר לך היום: ${c.helpers.join(', ')}. כדאי לזכור את זה.`);
  if (c.proud) msgs.push(`⭐ גאים בך על: "${esc(c.proud)}"`);

  openModal(`
    <div class="center"><div style="font-size:56px">🌱</div><h2>כל הכבוד על הצ'ק-אין</h2></div>
    ${msgs.map(m => `<div class="card" style="margin:8px 0">${m}</div>`).join('')}
    <button class="btn block" data-close style="margin-top:10px">תודה</button>
  `);
  $('#modalCard [data-close]').addEventListener('click', async () => { setTimeout(async () => { await checkNewTokens(); go('home'); }, 50); });
}

function relapseFlow() {
  const days = daysClean();
  openModal(`
    <div class="center"><div style="font-size:56px">🤍</div><h2>תודה על הכנות</h2></div>
    <p>מעידה היא לא סוף הדרך, והיא לא מוחקת את ${days} הימים שעברת. כל מה שלמדת נשאר איתך.</p>
    <div class="card soft">
      <b>מה עכשיו?</b>
      <ul style="margin:8px 0;padding-inline-start:18px;line-height:1.7">
        <li>לדבר עם מישהו שאת/ה סומך/ת עליו — היום.</li>
        <li>לכתוב ביומן מה קרה לפני: איפה, עם מי, מה הרגשת.</li>
        <li>להיזכר למה התחלת.</li>
      </ul>
    </div>
    ${profile.why ? `<div class="card warm"><div class="muted small">למה התחלת:</div><div class="why">${esc(profile.why)}</div></div>` : ''}
    <button class="btn block" id="rReset">להתחיל ספירה חדשה ממחר 🌱</button>
    <button class="btn ghost block" style="margin-top:8px" data-close>לא לאפס את הספירה</button>
  `, card => {
    $('#rReset', card).onclick = () => {
      profile.bestStreak = Math.max(profile.bestStreak || 0, days);
      profile.relapses.push({ date: dkey(), days });
      const t = new Date(); t.setDate(t.getDate() + 1);
      profile.cleanDate = dkey(t);
      LS.set('profile', profile);
      LS.set('seen', LS.get('seen', []).filter(id => !/^m\d+$/.test(id)));
      closeModal(); toast('הספירה החדשה מתחילה מחר. אנחנו איתך.'); go('home');
    };
  });
}

/* ---------- יומן ---------- */
let composeMode = 'text';
const rec = { stream: null, recorder: null, chunks: [], blob: null, startAt: 0, timer: null, url: null };

async function renderJournal() {
  const entries = (await DB.all('entries')).sort((a, b) => b.createdAt - a.createdAt);
  $('#view').innerHTML = `
    <h1>היומן שלי</h1>
    <div class="card">
      <div class="seg" id="modes">
        <button data-m="text">✍️ כתיבה</button>
        <button data-m="audio">🎙️ קול</button>
        <button data-m="video">🎥 וידאו</button>
      </div>
      <div id="composeBody"></div>
    </div>
    <h2 style="margin-top:22px">רשומות קודמות <span class="muted">(${entries.length})</span></h2>
    <div id="entries">
      ${entries.length ? '' : '<p class="muted center">עוד אין רשומות. הרשומה הראשונה היא הכי חשובה ✨</p>'}
    </div>
  `;
  $$('#modes button').forEach(b => b.onclick = () => { stopRecording(true); composeMode = b.dataset.m; renderComposer(); });
  renderComposer();

  const list = $('#entries');
  entries.forEach(e => {
    const el = document.createElement('div');
    el.className = 'card entry';
    const icon = { text: '✍️', audio: '🎙️', video: '🎥' }[e.type];
    el.innerHTML = `
      <div class="entry-meta">
        <span>${icon} ${fmtDate(e.createdAt)} · ${fmtTime(e.createdAt)}</span>
        <span class="badge">יום ${e.dayNumber}</span>
      </div>
      <div class="media"></div>
      ${e.text ? `<div class="entry-text">${esc(e.text)}</div>` : ''}
      <div style="text-align:left;margin-top:6px"><button class="del">מחיקה</button></div>`;
    if (e.blob) {
      const m = document.createElement(e.type === 'video' ? 'video' : 'audio');
      m.controls = true; m.playsInline = true; m.preload = 'metadata';
      m.src = URL.createObjectURL(e.blob);
      $('.media', el).appendChild(m);
    }
    $('.del', el).onclick = async () => {
      if (!confirm('למחוק את הרשומה? אי אפשר לשחזר.')) return;
      await DB.del('entries', e.id); renderJournal();
    };
    list.appendChild(el);
  });
}

function renderComposer() {
  $$('#modes button').forEach(b => b.classList.toggle('on', b.dataset.m === composeMode));
  const body = $('#composeBody');
  const prompt = PROMPTS[Math.floor(Math.random() * PROMPTS.length)];
  if (composeMode === 'text') {
    body.innerHTML = `
      <p class="muted small" style="margin:14px 0 0">שאלה למחשבה: <b id="prompt">${prompt}</b> <button class="del" id="newPrompt">🔄 אחרת</button></p>
      <textarea id="jText" placeholder="מה עובר עליך היום?"></textarea>
      <button class="btn block" id="jSave" style="margin-top:10px">שמירה ביומן</button>`;
    $('#newPrompt').onclick = () => { $('#prompt').textContent = PROMPTS[Math.floor(Math.random() * PROMPTS.length)]; };
    $('#jSave').onclick = async () => {
      const text = $('#jText').value.trim();
      if (!text) return toast('כתוב/כתבי משהו קודם');
      await saveEntry({ type: 'text', text });
    };
    return;
  }
  const isVideo = composeMode === 'video';
  body.innerHTML = `
    <div class="rec-area">
      <p class="muted small" style="margin:14px 0 6px">${isVideo ? 'דברי/דבר אל המצלמה — אל עצמך של היום או של העתיד.' : 'ספר/י בקול מה עובר עליך. לפעמים קל יותר לדבר מלכתוב.'}</p>
      <p class="small"><b>${prompt}</b></p>
      ${isVideo ? '<video id="live" muted playsinline autoplay hidden></video>' : ''}
      <div class="rec-timer" id="recTimer">00:00</div>
      <button class="btn rec" id="recBtn">${isVideo ? '🎥' : '🎙️'} התחלת הקלטה</button>
      <div id="recResult"></div>
    </div>`;
  $('#recBtn').onclick = () => rec.recorder?.state === 'recording' ? stopRecording() : startRecording(isVideo);
}

async function startRecording(isVideo) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('הדפדפן הזה לא תומך בהקלטה');
  try {
    rec.stream = await navigator.mediaDevices.getUserMedia(isVideo ? { video: { facingMode: 'user', width: { ideal: 720 } }, audio: true } : { audio: true });
  } catch (err) {
    return toast('אין גישה ל' + (isVideo ? 'מצלמה' : 'מיקרופון') + ' — צריך לאשר בהגדרות הדפדפן');
  }
  $('#recResult').innerHTML = '';
  if (isVideo) { const live = $('#live'); live.srcObject = rec.stream; live.hidden = false; }
  rec.chunks = [];
  rec.recorder = new MediaRecorder(rec.stream);
  rec.recorder.ondataavailable = e => e.data.size && rec.chunks.push(e.data);
  rec.recorder.onstop = () => onRecorded(isVideo);
  rec.recorder.start(1000);
  rec.startAt = Date.now();
  const btn = $('#recBtn');
  btn.innerHTML = '<span class="rec-dot"></span> עצירה';
  rec.timer = setInterval(() => {
    const s = Math.floor((Date.now() - rec.startAt) / 1000);
    const t = $('#recTimer'); if (t) t.textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
    if (s >= (isVideo ? 300 : 900)) stopRecording();
  }, 250);
}

function stopRecording(discard = false) {
  clearInterval(rec.timer);
  if (rec.recorder && rec.recorder.state !== 'inactive') {
    if (discard) rec.recorder.onstop = null;
    rec.recorder.stop();
  }
  rec.stream?.getTracks().forEach(t => t.stop());
  rec.stream = null;
  if (discard) rec.recorder = null;
}

function onRecorded(isVideo) {
  const type = rec.recorder.mimeType || (isVideo ? 'video/webm' : 'audio/webm');
  rec.blob = new Blob(rec.chunks, { type });
  rec.recorder = null;
  if (rec.url) URL.revokeObjectURL(rec.url);
  rec.url = URL.createObjectURL(rec.blob);
  const live = $('#live'); if (live) { live.srcObject = null; live.hidden = true; }
  const btn = $('#recBtn'); if (btn) btn.innerHTML = `${isVideo ? '🎥' : '🎙️'} הקלטה מחדש`;
  const res = $('#recResult'); if (!res) return;
  res.innerHTML = `
    ${isVideo ? `<video src="${rec.url}" controls playsinline></video>` : `<audio src="${rec.url}" controls></audio>`}
    <input type="text" id="recCaption" placeholder="כותרת או הערה (לא חובה)">
    <div class="row" style="margin-top:10px">
      <button class="btn" id="recSave">שמירה ביומן</button>
      <button class="btn ghost" id="recDiscard">מחיקה</button>
    </div>`;
  $('#recSave').onclick = () => saveEntry({ type: isVideo ? 'video' : 'audio', blob: rec.blob, text: $('#recCaption').value.trim() });
  $('#recDiscard').onclick = () => { rec.blob = null; res.innerHTML = ''; $('#recTimer').textContent = '00:00'; };
}

async function saveEntry({ type, text = '', blob = null }) {
  const now = Date.now();
  await DB.put('entries', { id: now + '-' + Math.random().toString(36).slice(2, 7), type, text, blob, createdAt: now, dayNumber: dayNumberAt(now) });
  rec.blob = null;
  toast('נשמר ביומן 💚');
  composeMode = 'text';
  await renderJournal();
  checkNewTokens();
}

/* ---------- אסימונים ---------- */
async function renderTokens() {
  const stats = await computeStats();
  const days = daysClean();
  const earned = new Set(earnedTokenIds(stats));
  const coin = (t, on) => `<div class="coin ${on ? '' : 'locked'}" style="background:${t.color}">${on ? t.coin : '🔒'}</div>`;
  $('#view').innerHTML = `
    <h1>האסימונים שלי</h1>
    <p class="muted">${earned.size} אסימונים נאספו. כל אחד מהם הוא הוכחה.</p>
    <div class="card">
      <h2>ימים נקיים</h2>
      <div class="tokens">
        ${MILESTONES.map(m => {
          const on = days >= m.d;
          return `<div class="token">${coin(m, on)}<div class="name">${m.name}</div>
            <div class="when">${on ? fmtDate(cleanStart() + m.d * DAY) : `בעוד ${m.d - days} ימים`}</div></div>`;
        }).join('')}
      </div>
    </div>
    <div class="card">
      <h2>הרגלים טובים</h2>
      <div class="tokens">
        ${HABIT_TOKENS.map(h => `<div class="token">${coin(h, earned.has(h.id))}<div class="name">${h.name}</div></div>`).join('')}
      </div>
    </div>`;
}

/* ---------- תובנות ---------- */
async function renderInsights() {
  const stats = await computeStats();
  const cis = stats.checkinList.sort((a, b) => a.date.localeCompare(b.date));
  const byKey = Object.fromEntries(cis.map(c => [c.date, c]));
  const N = 14;
  const days = [];
  for (let i = N - 1; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(dkey(d)); }
  const avg = (arr, k) => arr.length ? arr.reduce((s, c) => s + c[k], 0) / arr.length : null;
  const last7 = days.slice(7).map(k => byKey[k]).filter(Boolean);
  const prev7 = days.slice(0, 7).map(k => byKey[k]).filter(Boolean);
  const cNow = avg(last7, 'craving'), cPrev = avg(prev7, 'craving');
  let trend = '';
  if (cNow !== null && cPrev !== null && cPrev > 0) {
    const ch = Math.round(((cNow - cPrev) / cPrev) * 100);
    trend = ch < 0 ? `📉 המחשבות על ${addictionShort()} ירדו ב-${-ch}% לעומת השבוע הקודם. מדהים!`
      : ch > 0 ? `📈 המחשבות על ${addictionShort()} עלו השבוע. זה קורה — שווה לבדוק ביומן מה השתנה, ולדבר עם מישהו.`
        : '➖ המחשבות נשארו יציבות לעומת השבוע הקודם.';
  }
  const helperCount = {};
  cis.forEach(c => (c.helpers || []).forEach(h => helperCount[h] = (helperCount[h] || 0) + 1));
  const topHelpers = Object.entries(helperCount).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const f = n => n === null ? '—' : n.toFixed(1);

  const series = [
    { k: 'day', name: 'איך עבר היום', color: '#2f7d6d' },
    { k: 'craving', name: `מחשבות על ${addictionShort()}`, color: '#c4524a' },
    { k: 'energy', name: 'אנרגיה', color: '#e8a23a' },
  ];
  const W = 340, H = 170, P = 22;
  const xr = i => P + (i * (W - 2 * P)) / (N - 1);
  const y = v => H - P - (v / 10) * (H - 2 * P);
  const lines = series.map(s => {
    const pts = days.map((k, i) => byKey[k] ? `${xr(i)},${y(byKey[k][s.k])}` : null).filter(Boolean);
    const dots = days.map((k, i) => byKey[k] ? `<circle cx="${xr(i)}" cy="${y(byKey[k][s.k])}" r="3" fill="${s.color}"/>` : '').join('');
    return `<polyline points="${pts.join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round"/>${dots}`;
  }).join('');
  const grid = [0, 5, 10].map(v => `<line x1="${P}" x2="${W - P}" y1="${y(v)}" y2="${y(v)}" stroke="#e6e1d8"/><text x="4" y="${y(v) + 4}" font-size="10" fill="#6b7478">${v}</text>`).join('');
  const xl = [0, 7, 13].map(i => `<text x="${xr(i)}" y="${H - 4}" font-size="10" fill="#6b7478" text-anchor="middle">${i === 13 ? 'היום' : parseKey(days[i]).getDate() + '/' + (parseKey(days[i]).getMonth() + 1)}</text>`).join('');

  $('#view').innerHTML = `
    <h1>התובנות שלי</h1>
    <div class="stats">
      <div class="stat"><b>${daysClean()}</b><span class="muted">ימים נקיים</span></div>
      <div class="stat"><b>🔥 ${stats.currentCheckinStreak}</b><span class="muted">רצף צ'ק-אין</span></div>
      <div class="stat"><b>${stats.entries}</b><span class="muted">רשומות ביומן</span></div>
      <div class="stat"><b>${stats.strongUrgesResisted}</b><span class="muted">דחפים חזקים שעברת</span></div>
    </div>
    ${trend ? `<div class="card warm">${trend}</div>` : ''}
    <div class="card">
      <h2>14 הימים האחרונים</h2>
      ${cis.length ? `<svg class="chart" viewBox="0 0 ${W} ${H}" direction="ltr">${grid}${lines}${xl}</svg>
      <div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>`
      : '<p class="muted">אחרי כמה צ\'ק-אינים יופיע כאן גרף.</p>'}
    </div>
    <div class="card">
      <h2>ממוצע 7 ימים</h2>
      <div class="muted" style="line-height:1.9">
        איך עבר היום: <b>${f(avg(last7, 'day'))}</b> · אנרגיה: <b>${f(avg(last7, 'energy'))}</b> · מצב רוח: <b>${f(avg(last7, 'mood'))}</b><br>
        שינה: <b>${f(avg(last7, 'sleep'))}</b> · לחץ: <b>${f(avg(last7, 'stress'))}</b> · מחשבות על ${esc(addictionShort())}: <b>${f(cNow)}</b>
      </div>
    </div>
    ${topHelpers.length ? `<div class="card soft"><h3>🧩 מה הכי עוזר לך</h3>${topHelpers.map(([h, n]) => `<div>${h} <span class="muted">(${n} פעמים)</span></div>`).join('')}</div>` : ''}
  `;
}

/* ---------- רגע קשה (SOS) ---------- */
const breathing = {
  t: null,
  start(el) {
    const steps = [['שאיפה', 4000, 1], ['החזקה', 4000, 1], ['נשיפה', 6000, .6]];
    let i = 0;
    const run = () => {
      const [txt, ms, sc] = steps[i % 3];
      el.textContent = txt; el.style.transitionDuration = ms + 'ms'; el.style.transform = `scale(${sc})`;
      i++; this.t = setTimeout(run, ms);
    };
    run();
  },
  stop() { clearTimeout(this.t); },
};

function openSOS() {
  openModal(`
    <div class="center"><h2>את/ה לא לבד 🤍</h2>
    <p class="muted">דחפים עולים, מגיעים לשיא, ויורדים. בוא/י ננשום יחד כמה דקות.</p></div>
    <div class="breath" id="breath">שאיפה</div>
    ${profile.why ? `<div class="card warm"><div class="muted small">למה התחלת:</div><div class="why">${esc(profile.why)}</div></div>` : ''}
    <div class="card soft"><b>${daysClean()} ימים</b> שעברת. הם שלך, ושווים הכל.</div>
    <h3>לדבר עם מישהו עכשיו</h3>
    ${profile.contactPhone ? `<a class="call" href="tel:${esc(profile.contactPhone)}"><span>📞 ${esc(profile.contactName || 'איש קשר')}</span><span>התקשר/י</span></a>` : '<p class="muted small">אפשר להוסיף איש קשר אישי בהגדרות ⚙️</p>'}
    <a class="call" href="tel:1201"><span>💬 ער"ן — עזרה ראשונה נפשית</span><span>1201</span></a>
    <a class="call" href="tel:101"><span>🚑 מד"א — מצב חירום</span><span>101</span></a>
    <h3 style="margin-top:16px">עוד דברים שיכולים לעזור</h3>
    <ul style="line-height:1.8;padding-inline-start:18px;margin-top:4px">
      <li>לצאת מהמקום שבו את/ה נמצא/ת — אפילו להליכה של 10 דקות</li>
      <li>לשתות כוס מים קרים, לשטוף פנים</li>
      <li>להקליט לעצמך ביומן מה את/ה מרגיש/ה עכשיו</li>
      <li>לחכות 20 דקות לפני כל החלטה</li>
    </ul>
    <div class="row" style="margin-top:10px">
      <button class="btn light" id="sosRec">🎙️ להקליט ביומן</button>
      <button class="btn" data-close>אני בסדר עכשיו</button>
    </div>
  `, card => {
    breathing.start($('#breath', card));
    $('#sosRec', card).onclick = () => { closeModal(); composeMode = 'audio'; go('journal'); };
  });
}

/* ---------- הגדרות ---------- */
function openSettings() {
  openModal(`
    <h2>הגדרות</h2>
    <label class="field">שם<input type="text" id="sName" value="${esc(profile.name)}"></label>
    <label class="field">ממה את/ה נגמל/ת?
      <select id="sAdd">${Object.entries(ADDICTIONS).map(([k, v]) => `<option value="${k}" ${k === profile.addiction ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
    </label>
    <label class="field">תאריך תחילת הניקיון<input type="date" id="sDate" value="${profile.cleanDate}" max="${dkey()}"></label>
    <label class="field">למה התחלתי<textarea id="sWhy">${esc(profile.why)}</textarea></label>
    <label class="field">איש קשר לרגעים קשים <span class="muted">(ספונסר, חבר/ה, מטפל/ת)</span>
      <input type="text" id="sCName" value="${esc(profile.contactName)}" placeholder="שם">
      <input type="tel" id="sCPhone" value="${esc(profile.contactPhone)}" placeholder="טלפון" dir="ltr">
    </label>
    <button class="btn block" id="sSave">שמירה</button>
    <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
    <h3>⏰ תזכורת יומית לצ'ק-אין</h3>
    <label class="field">שעת התזכורת<input type="time" id="sRemTime" value="${reminderTime()}"></label>
    <label class="check"><input type="checkbox" id="sRemDiscreet" ${profile.reminderDiscreet ? 'checked' : ''}> נוסח דיסקרטי <span class="muted">(בלי שם האפליקציה, אם אחרים רואים את הטלפון)</span></label>
    <button class="btn block" id="sRemCal" style="margin-top:12px">📅 הוספת תזכורת ליומן של הטלפון</button>
    <p class="muted small">הדרך הכי אמינה: היומן של הטלפון יזכיר לך כל יום בשעה שבחרת, גם כשהאפליקציה סגורה. אם שינית שעה, אפשר למחוק את האירוע הקודם מהיומן ולהוסיף מחדש.</p>
    <button class="btn light block" id="sRemNotif">🔔 ${profile.reminderOn ? 'כיבוי התראות מהאפליקציה' : 'הפעלת התראות מהאפליקציה'}</button>
    <p class="muted small">התראות מהאפליקציה מגיעות כשהיא פתוחה או ברקע (באנדרואיד לפעמים גם כשהיא סגורה). באייפון צריך קודם להתקין אותה למסך הבית.</p>
    <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
    <h3>🔒 נעילה בקוד</h3>
    ${lockCfg() ? `
      <p class="muted small">הנעילה פעילה. האפליקציה תבקש את הקוד בכל פתיחה ובכל חזרה מהרקע.</p>
      <label>נעילה כשיוצאים מהאפליקציה
        <select id="sLockAfter">
          ${[[0, 'מיד'], [60, 'אחרי דקה'], [300, 'אחרי 5 דקות']].map(([v, t]) => `<option value="${v}" ${(lockCfg().after ?? 0) === v ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </label>
      <div class="row"><button class="btn light" id="sPinChange">שינוי קוד</button><button class="btn ghost" id="sPinOff">ביטול הנעילה</button></div>
      <div id="bioRow"></div>` : `
      <p class="muted small">קוד בן 4 ספרות שיידרש בכל פתיחה, כדי שמי שלוקח את הטלפון לא יוכל לקרוא את היומן. שימו לב: המידע נשמר רק בטלפון, ולכן אין דרך לשחזר קוד שנשכח.</p>
      <button class="btn light block" id="sPinOn">הפעלת נעילה</button>`}
    <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
    <h3>המידע שלך</h3>
    <p class="muted small">כל המידע נשמר רק במכשיר הזה ולא נשלח לשום מקום. מחיקת נתוני הדפדפן תמחק גם אותו — כדאי לגבות מדי פעם.</p>
    <button class="btn light block" id="sExport">⬇️ גיבוי (קובץ JSON, בלי קבצי קול/וידאו)</button>
    <button class="btn danger block" id="sWipe" style="margin-top:8px">מחיקת כל המידע</button>
    <button class="btn ghost block" data-close style="margin-top:8px">סגירה</button>
    <p class="muted small center" style="margin-top:16px">יומנקי היא כלי תומך לתיעוד אישי ולא מחליפה טיפול מקצועי. במצב חירום: מד"א 101, ער"ן 1201.<br><a href="privacy.html">מדיניות פרטיות</a></p>
  `, card => {
    $('#sSave', card).onclick = () => {
      const newDate = $('#sDate', card).value || profile.cleanDate;
      if (newDate !== profile.cleanDate) LS.set('seen', LS.get('seen', []).filter(id => !/^m\d+$/.test(id)));
      Object.assign(profile, {
        name: $('#sName', card).value.trim() || profile.name, addiction: $('#sAdd', card).value,
        cleanDate: newDate, why: $('#sWhy', card).value.trim(),
        contactName: $('#sCName', card).value.trim(), contactPhone: $('#sCPhone', card).value.trim(),
      });
      LS.set('profile', profile);
      closeModal(); toast('נשמר'); go(tab);
    };
    const readReminderForm = () => {
      profile.reminderTime = $('#sRemTime', card).value || '21:00';
      profile.reminderDiscreet = $('#sRemDiscreet', card).checked;
      LS.set('profile', profile);
      syncReminderConfig(); scheduleReminder();
    };
    $('#sRemTime', card).onchange = readReminderForm;
    $('#sRemDiscreet', card).onchange = readReminderForm;
    $('#sRemCal', card).onclick = () => {
      readReminderForm();
      downloadICS();
      profile.reminderCal = true; LS.set('profile', profile);
      toast('פתח/י את הקובץ ואשר/י הוספה ליומן');
    };
    $('#sRemNotif', card).onclick = async () => {
      readReminderForm();
      if (profile.reminderOn) {
        profile.reminderOn = false;
      } else {
        if (!('Notification' in window) || !navigator.serviceWorker) return toast('הדפדפן לא תומך בהתראות. אפשר להשתמש בתזכורת ביומן 📅');
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') return toast('ההתראות לא אושרו. אפשר לאשר בהגדרות הטלפון');
        profile.reminderOn = true;
        registerPeriodic();
        notify('התראות הופעלו ✓', `נזכיר לך כל יום ב-${reminderTime()}.`);
      }
      LS.set('profile', profile);
      syncReminderConfig(); scheduleReminder();
      $('#sRemNotif', card).textContent = '🔔 ' + (profile.reminderOn ? 'כיבוי התראות מהאפליקציה' : 'הפעלת התראות מהאפליקציה');
      toast(profile.reminderOn ? 'התראות הופעלו' : 'התראות כובו');
    };
    $('#sExport', card).onclick = async () => {
      const entries = (await DB.all('entries')).map(({ blob, ...e }) => e);
      const data = { app: 'yomanki', exportedAt: new Date().toISOString(), profile, checkins: await DB.all('checkins'), entries };
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      a.download = `yomanki-backup-${dkey()}.json`; a.click();
    };
    $('#sWipe', card).onclick = async () => {
      if (!confirm('למחוק את כל המידע ביומנקי? כולל היומן, ההקלטות והצ\'ק-אינים. אי אפשר לשחזר.')) return;
      await wipeAll(); closeModal(); renderOnboarding();
    };
    $('#sPinOn', card)?.addEventListener('click', setupPin);
    renderBioRow($('#bioRow', card));
    $('#sLockAfter', card)?.addEventListener('change', e => { LS.set('lock', { ...lockCfg(), after: +e.target.value }); toast('נשמר'); });
    $('#sPinChange', card)?.addEventListener('click', () => verifyPinThen('הקלד/י את הקוד הנוכחי', setupPin));
    $('#sPinOff', card)?.addEventListener('click', () => verifyPinThen('הקלד/י את הקוד כדי לבטל את הנעילה', () => {
      localStorage.removeItem('yomanki_lock'); closeModal(); toast('הנעילה בוטלה');
    }));
  });
}

async function wipeAll() {
  await DB.clear('entries'); await DB.clear('checkins');
  Object.keys(localStorage).filter(k => k.startsWith('yomanki_')).forEach(k => localStorage.removeItem(k));
  if ('caches' in window) await caches.delete('yomanki-config');
  clearTimeout(reminderTimer);
  profile = null;
}

/* ---------- נעילה בקוד ---------- */
const lockCfg = () => LS.get('lock');
const lockAfterMs = () => (lockCfg()?.after ?? 0) * 1000; // 0 = ננעל מיד כשהאפליקציה יוצאת לרקע
let hiddenAt = 0;
// חלון זיהוי הפנים/האצבע של המערכת יכול להסתיר את הדף לרגע, ואז לא נועלים.
// מוגבל בזמן: באייפון בקשה שלא הוצגה יכולה להישאר תלויה ולא להסתיים לעולם.
let bioCall = null; // { ctrl, at }
let bioDoneAt = 0;
const bioBusy = () => (bioCall && Date.now() - bioCall.at < 20000) || Date.now() - bioDoneAt < 800;
function bioStart() { bioCall?.ctrl.abort(); bioCall = { ctrl: new AbortController(), at: Date.now() }; return bioCall.ctrl.signal; }
function bioEnd() { bioCall?.ctrl.abort(); bioCall = null; bioDoneAt = Date.now(); }
let activePad = null;

async function hashPin(pin, salt) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const newSalt = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

/* מקלדת קוד: 4 ספרות. onComplete מחזיר true אם הקוד התקבל */
function pinPad(el, { title, sub, footer = '', onComplete, onCancel }) {
  let pin = '', busy = false;
  el.innerHTML = `
    <div class="pin">
      <img src="icon.svg" class="pin-logo" alt="">
      <h2>${title}</h2>
      <p class="muted" id="pinSub">${sub}</p>
      <div class="pin-dots">${'<i></i>'.repeat(4)}</div>
      <div class="pin-keys">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}
        <button data-x="cancel" ${onCancel ? '' : 'style="visibility:hidden"'}>ביטול</button>
        <button data-n="0">0</button>
        <button data-x="back" aria-label="מחיקה">⌫</button>
      </div>
      ${footer}
    </div>`;
  const dots = $('.pin-dots', el);
  const paint = () => $$('i', dots).forEach((d, i) => d.classList.toggle('on', i < pin.length));
  const press = async k => {
    if (busy) return;
    if (k === 'cancel') return onCancel?.();
    if (k === 'back') pin = pin.slice(0, -1);
    else if (pin.length < 4) pin += k;
    paint();
    if (pin.length < 4) return;
    busy = true;
    const ok = await onComplete(pin);
    if (ok) { pin = ''; busy = false; return; }
    dots.classList.add('shake');
    setTimeout(() => { dots.classList.remove('shake'); pin = ''; paint(); busy = false; }, 450);
  };
  $$('.pin-keys button', el).forEach(b => b.onclick = () => press(b.dataset.n ?? b.dataset.x));
  activePad = { el, press };
}
document.addEventListener('keydown', e => {
  if (!activePad?.el.isConnected) return;
  if (/^\d$/.test(e.key)) activePad.press(e.key);
  else if (e.key === 'Backspace') activePad.press('back');
});

function showLock(onUnlock) {
  if ($('#lock')) return;
  closeModal(); stopRecording(true);
  const el = document.createElement('div');
  el.id = 'lock'; el.className = 'lock';
  document.body.appendChild(el);
  const unlock = () => {
    LS.set('lockFails', { n: 0, until: 0 });
    if (bioCall) bioEnd(); // מבטל בקשת זיהוי שעדיין תלויה
    el.remove(); activePad = null;
    onUnlock?.();
  };
  const tryBio = async () => { if (await bioVerify()) unlock(); };
  const render = () => {
    const st = LS.get('lockFails', { n: 0, until: 0 });
    const wait = Math.ceil((st.until - Date.now()) / 1000);
    pinPad(el, {
      title: 'יומנקי נעולה 🔒',
      sub: wait > 0 ? `יותר מדי ניסיונות. אפשר לנסות שוב בעוד ${wait} שניות.` : 'הקלד/י את הקוד שלך',
      footer: (lockCfg()?.bio ? '<button class="btn light block" id="bioBtn" style="margin-top:22px">👆 פתיחה בטביעת אצבע/זיהוי פנים</button>' : '')
        + '<button class="del" id="forgot" style="margin-top:18px">שכחתי את הקוד</button>',
      onComplete: async pin => {
        const s = LS.get('lockFails', { n: 0, until: 0 });
        if (Date.now() < s.until) { render(); return false; }
        const cfg = lockCfg();
        if (await hashPin(pin, cfg.salt) === cfg.hash) { unlock(); return true; }
        s.n++;
        if (s.n >= 5) { s.n = 0; s.until = Date.now() + 30000; LS.set('lockFails', s); setTimeout(render, 460); }
        else { LS.set('lockFails', s); $('#pinSub', el).textContent = `קוד שגוי. נשארו ${5 - s.n} ניסיונות לפני המתנה קצרה.`; }
        return false;
      },
    });
    $('#forgot', el).onclick = () => forgotPin(el, render);
    $('#bioBtn', el)?.addEventListener('click', tryBio);
  };
  render();
  if (lockCfg()?.bio) setTimeout(tryBio, 300); // ניסיון אוטומטי; אם הדפדפן דורש לחיצה, יש כפתור
}

function forgotPin(el, back) {
  activePad = null;
  el.innerHTML = `
    <div class="pin">
      <div style="font-size:52px">🤔</div>
      <h2>שכחת את הקוד?</h2>
      <p>כל המידע ביומנקי נשמר רק בטלפון שלך, ואין לנו עותק שלו. לכן אין דרך לשחזר את הקוד.</p>
      <p>האפשרות היחידה היא למחוק את כל המידע ולהתחיל מחדש: היומן, ההקלטות והצ'ק-אינים יימחקו לצמיתות.</p>
      <button class="btn ghost block" id="fBack">חזרה, אולי אזכר</button>
      <button class="btn danger block" id="fWipe" style="margin-top:10px">מחיקת הכל והתחלה מחדש</button>
    </div>`;
  $('#fBack', el).onclick = back;
  $('#fWipe', el).onclick = async () => {
    if (!confirm('בטוח/ה? כל המידע ביומנקי יימחק לצמיתות ואי אפשר לבטל את זה.')) return;
    await wipeAll(); el.remove(); renderOnboarding();
  };
}

function setupPin() {
  openModal('<div id="pinHost"></div>', card => {
    const host = $('#pinHost', card);
    let first = null;
    const step1 = () => pinPad(host, {
      title: 'בחירת קוד', sub: 'בחר/י קוד בן 4 ספרות שקל לך לזכור', onCancel: closeModal,
      onComplete: async pin => { first = pin; step2(); return true; },
    });
    const step2 = () => pinPad(host, {
      title: 'אימות הקוד', sub: 'הקלד/י את אותו קוד שוב', onCancel: closeModal,
      onComplete: async pin => {
        if (pin !== first) { toast('הקודים לא תואמים. מתחילים מחדש'); step1(); return true; }
        const salt = newSalt();
        LS.set('lock', { ...(lockCfg() || {}), salt, hash: await hashPin(pin, salt), setAt: Date.now() });
        closeModal(); toast('הנעילה הופעלה 🔒');
        return true;
      },
    });
    step1();
  });
}

function verifyPinThen(sub, action) {
  openModal('<div id="pinHost"></div>', card => pinPad($('#pinHost', card), {
    title: 'הקוד הנוכחי', sub, onCancel: closeModal,
    onComplete: async pin => {
      const c = lockCfg();
      if (await hashPin(pin, c.salt) !== c.hash) return false;
      action(); return true;
    },
  }));
}

/* ---------- טביעת אצבע / זיהוי פנים (WebAuthn, מקומי בלבד) ---------- */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function bioAvailable() {
  try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); }
  catch { return false; }
}

async function bioEnroll() {
  const signal = bioStart();
  try {
    const cred = await navigator.credentials.create({ signal, publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'יומנקי', id: location.hostname },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'yomanki', displayName: 'יומנקי' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      attestation: 'none', timeout: 60000,
    } });
    LS.set('lock', { ...lockCfg(), bio: b64u(cred.rawId) });
    return true;
  } catch (e) {
    console.warn('bio enroll failed', e);
    return false;
  } finally { bioEnd(); }
}

/* מבקש אימות מהמכשיר ובודק שהאתגר שלנו חזר ושבוצע אימות ביומטרי (דגל UV) */
async function bioVerify() {
  const id = lockCfg()?.bio;
  if (!id) return false;
  const signal = bioStart();
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const a = await navigator.credentials.get({ signal, publicKey: {
      challenge, rpId: location.hostname, userVerification: 'required', timeout: 60000,
      allowCredentials: [{ type: 'public-key', id: unb64u(id), transports: ['internal'] }],
    } });
    const client = JSON.parse(new TextDecoder().decode(a.response.clientDataJSON));
    const flags = new Uint8Array(a.response.authenticatorData)[32];
    return client.type === 'webauthn.get' && client.challenge === b64u(challenge) && (flags & 0x04) !== 0;
  } catch {
    return false;
  } finally { bioEnd(); }
}

async function renderBioRow(host) {
  if (!host) return;
  if (!(await bioAvailable())) {
    host.innerHTML = '<p class="muted small" style="margin-top:10px">פתיחה בטביעת אצבע/זיהוי פנים לא זמינה במכשיר או בדפדפן הזה.</p>';
    return;
  }
  const on = !!lockCfg()?.bio;
  host.innerHTML = `<button class="btn ${on ? 'ghost' : 'light'} block" id="sBio" style="margin-top:10px">👆 ${on ? 'ביטול פתיחה בטביעת אצבע/זיהוי פנים' : 'הפעלת פתיחה בטביעת אצבע/זיהוי פנים'}</button>
    <p class="muted small">${on ? 'אפשר לפתוח בטביעת אצבע או בזיהוי פנים. הקוד תמיד נשאר כגיבוי.' : 'במקום להקליד קוד בכל פעם. הקוד נשאר כגיבוי.'}</p>`;
  $('#sBio', host).onclick = async () => {
    if (on) {
      const { bio, ...rest } = lockCfg(); LS.set('lock', rest);
      toast('פתיחה בטביעת אצבע/זיהוי פנים בוטלה');
    } else if (await bioEnroll()) {
      toast('פתיחה בטביעת אצבע/זיהוי פנים הופעלה 👆');
    } else {
      return toast('לא הצלחנו להפעיל. נסה/י שוב');
    }
    renderBioRow(host);
  };
}

function onLeave() {
  if (!profile || !lockCfg() || bioBusy() || $('#lock')) return;
  hiddenAt = Date.now();
  if (lockAfterMs() === 0) showLock(); // נועל מיד, כך שגם תמונת המצב במחליף האפליקציות מוסתרת
}
function onReturn() {
  if (!profile || !lockCfg() || bioBusy()) return;
  if (hiddenAt && Date.now() - hiddenAt >= lockAfterMs()) showLock();
  hiddenAt = 0;
}
document.addEventListener('visibilitychange', () => document.hidden ? onLeave() : onReturn());
window.addEventListener('pagehide', onLeave);
window.addEventListener('pageshow', e => { if (e.persisted) onReturn(); });

/* ---------- תזכורת יומית ---------- */
const APP_URL = location.origin + location.pathname.replace(/index\.html$/, '');
let reminderTimer = null;
const reminderTime = () => profile?.reminderTime || '21:00';
const reminderText = () => profile?.reminderDiscreet
  ? { title: 'זמן ליומן ✍️', body: 'כמה דקות לעצמך.' }
  : { title: "יומנקי · צ'ק-אין יומי 📝", body: "איך עבר היום? דקה אחת של צ'ק-אין." };
const msUntilReminder = () => {
  const [h, m] = reminderTime().split(':').map(Number);
  const t = new Date(); t.setHours(h, m, 0, 0);
  return t - Date.now();
};

/* ההגדרות נשמרות גם ב-Cache כדי שה-Service Worker יוכל לקרוא אותן */
async function syncReminderConfig(patch = {}) {
  if (!('caches' in window)) return;
  const c = await caches.open('yomanki-config');
  const old = await c.match('reminder').then(r => r ? r.json() : {}).catch(() => ({}));
  const cfg = { ...old, on: !!profile?.reminderOn, time: reminderTime(), ...reminderText(), url: APP_URL + '?tab=checkin', ...patch };
  await c.put('reminder', new Response(JSON.stringify(cfg)));
}

async function notify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker?.getRegistration();
  const opts = { body, icon: 'icon.svg', badge: 'icon.svg', tag: 'daily-checkin', data: { url: APP_URL + '?tab=checkin' } };
  if (reg) reg.showNotification(title, opts); else new Notification(title, opts);
}

/* בזמן שהאפליקציה פתוחה או ברקע — טיימר לשעת התזכורת הבאה */
function scheduleReminder() {
  clearTimeout(reminderTimer);
  if (!profile?.reminderOn) return;
  let ms = msUntilReminder();
  if (ms <= 0) ms += DAY;
  reminderTimer = setTimeout(async () => {
    const done = await DB.get('checkins', dkey());
    const cfg = await caches.open('yomanki-config').then(c => c.match('reminder')).then(r => r?.json()).catch(() => null);
    if (!done && cfg?.lastNotified !== dkey()) {
      const { title, body } = reminderText();
      await notify(title, body);
      syncReminderConfig({ lastNotified: dkey() });
    }
    scheduleReminder();
  }, Math.min(ms, 2 ** 31 - 1));
}

/* אנדרואיד (Chrome, אפליקציה מותקנת): בדיקה תקופתית ברקע גם כשהאפליקציה סגורה */
async function registerPeriodic() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!('periodicSync' in reg)) return;
    const st = await navigator.permissions.query({ name: 'periodic-background-sync' });
    if (st.state === 'granted') await reg.periodicSync.register('daily-checkin', { minInterval: 60 * 60 * 1000 });
  } catch { /* לא נתמך */ }
}

/* אירוע חוזר ביומן הטלפון — עובד באייפון ובאנדרואיד בלי שרת */
function downloadICS() {
  const [h, m] = reminderTime().split(':');
  const d = new Date();
  const ds = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const { title, body } = reminderText();
  const icsEsc = s => s.replace(/([,;\\])/g, '\\$1');
  const url = APP_URL + '?tab=checkin';
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yomanki//HE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:yomanki-daily-${Date.now()}@yomanki`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
    `DTSTART:${ds}T${h}${m}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY',
    `SUMMARY:${icsEsc(title)}`, `DESCRIPTION:${icsEsc(body)}\\n${url}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(title)}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'yomanki-reminder.ics';
  document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- שיתוף ---------- */
const SHARE_TEXT = "יומנקי: יומן החלמה אישי עם כתיבה, קול ווידאו, צ'ק-אין יומי ואסימונים על כל הישג. חינם, וכל המידע נשאר רק בטלפון 🌱";
function openShare() {
  const full = `${SHARE_TEXT}\n${APP_URL}`;
  openModal(`
    <div class="center"><div style="font-size:48px">💚</div><h2>שיתוף יומנקי</h2>
    <p class="muted">מכירים מישהו שזה יכול לעזור לו? שלחו לו את הקישור.<br>המידע שלך לא נשלח, רק הקישור לאפליקציה.</p></div>
    <a class="call" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(full)}"><span>🟢 וואטסאפ</span><span>שליחה</span></a>
    <a class="call" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(APP_URL)}&text=${encodeURIComponent(SHARE_TEXT)}"><span>✈️ טלגרם</span><span>שליחה</span></a>
    ${navigator.share ? '<button class="btn light block" id="shNative" style="margin-top:8px">📤 אפליקציה אחרת…</button>' : ''}
    <button class="btn ghost block" id="shCopy" style="margin-top:8px">🔗 העתקת הקישור</button>
    <button class="btn block" data-close style="margin-top:8px">סגירה</button>
  `, card => {
    $('#shNative', card)?.addEventListener('click', () => navigator.share({ title: 'יומנקי', text: SHARE_TEXT, url: APP_URL }).catch(() => {}));
    $('#shCopy', card).onclick = async () => {
      try { await navigator.clipboard.writeText(full); toast('הקישור הועתק'); } catch { prompt('העתיקו את הקישור:', APP_URL); }
    };
  });
}

/* ---------- חגיגה ---------- */
function celebrate(tokens) {
  const main = tokens.filter(t => t.d).sort((a, b) => b.d - a.d)[0] || tokens[0];
  const isMilestone = !!main.d;
  openModal(`
    <div class="center">
      <p class="muted">${isMilestone ? 'אסימון חדש!' : 'הישג חדש!'}</p>
      <div class="coin big" style="background:${main.color}">${main.coin}</div>
      <h1>${main.name}</h1>
      <p>${isMilestone ? `${main.d} ${main.d === 1 ? 'יום' : 'ימים'} נקיים. זה לא מזל — זו בחירה שעשית כל יום מחדש. 🎉` : 'כל הרגל טוב הוא לבנה בבית החדש שאת/ה בונה. 🎉'}</p>
      ${tokens.length > 1 ? `<p class="muted small">ועוד: ${tokens.filter(t => t !== main).map(t => t.name).join(' · ')}</p>` : ''}
      <button class="btn block" id="celebOk">יש! 💚</button>
    </div>`, card => {
    $('#celebOk', card).onclick = () => {
      closeModal();
      if (isMilestone && main.d >= 7 && shouldAskRating()) setTimeout(askRating, 500);
    };
  });
  confetti();
}

/* ---------- בקשה לדרג בחנות ---------- */
// מוצגת רק למי שהתקין מ-Google Play, פעם אחת אחרי אסימון של שבוע (ושוב לכל היותר פעם אחת אם ביקשו "אחר כך").
const PLAY_ID = 'io.github.nirdahan76_creator.yomanki';
const PLAY_URL = `https://play.google.com/store/apps/details?id=${PLAY_ID}`;
if (document.referrer.startsWith('android-app://' + PLAY_ID)) LS.set('src', 'play');
const fromPlay = () => LS.get('src') === 'play';
function shouldAskRating() {
  const r = LS.get('rate', { state: 'new', later: 0 });
  return fromPlay() && r.state === 'new';
}
function askRating() {
  const r = LS.get('rate', { state: 'new', later: 0 });
  openModal(`
    <div class="center">
      <div style="font-size:48px">⭐</div>
      <h2>עוד אבן דרך. כל הכבוד!</h2>
      <p>אם יומנקי עוזר לך, דירוג קצר בחנות יעזור לאנשים נוספים בדרך למצוא אותו. זה לוקח פחות מדקה.</p>
      <button class="btn block" id="rateGo">⭐ לדרג בחנות</button>
      <button class="btn light block" id="rateLater" style="margin-top:10px">אולי אחר כך</button>
      <button class="del" id="rateNo" style="margin-top:14px">לא, תודה</button>
      <p class="muted small" style="margin-top:14px">שימו לב: ביקורות ב-Google Play מוצגות עם השם של חשבון הגוגל שלך. אפשר לתת דירוג בכוכבים בלי לכתוב כלום.</p>
    </div>`, card => {
    $('#rateGo', card).onclick = () => { LS.set('rate', { ...r, state: 'done' }); closeModal(); window.open(PLAY_URL, '_blank'); };
    $('#rateLater', card).onclick = () => { LS.set('rate', { state: r.later >= 1 ? 'no' : 'new', later: r.later + 1 }); closeModal(); };
    $('#rateNo', card).onclick = () => { LS.set('rate', { ...r, state: 'no' }); closeModal(); };
  });
}

function confetti() {
  const c = $('#confetti'), ctx = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight;
  const colors = ['#2f7d6d', '#e8a23a', '#c4524a', '#4a8fc2', '#8a4fb0', '#f3c56b'];
  const ps = Array.from({ length: 140 }, () => ({
    x: Math.random() * c.width, y: -20 - Math.random() * c.height * .5,
    vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4, r: 4 + Math.random() * 5,
    a: Math.random() * 6, va: (Math.random() - .5) * .3, col: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  const frame = now => {
    ctx.clearRect(0, 0, c.width, c.height);
    ps.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.a += p.va; p.vy += .03;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.col;
      ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.6); ctx.restore();
    });
    if (now - t0 < 3500) requestAnimationFrame(frame); else ctx.clearRect(0, 0, c.width, c.height);
  };
  requestAnimationFrame(frame);
}

/* ---------- הפעלה ---------- */
$$('.tabbar button').forEach(b => b.onclick = () => go(b.dataset.tab));
$('#settingsBtn').onclick = openSettings;
$('#sosBtn').onclick = openSOS;

async function start() {
  showChrome(true);
  const want = new URLSearchParams(location.search).get('tab');
  if (want) history.replaceState(null, '', location.pathname);
  go(['home', 'journal', 'checkin', 'tokens', 'insights'].includes(want) ? want : 'home');
  setTimeout(checkNewTokens, 600);
  syncReminderConfig();
  scheduleReminder();
  if (profile.reminderOn) registerPeriodic();
}

(async () => {
  await DB.open();
  if (!profile) renderOnboarding();
  else if (lockCfg()) showLock(start);
  else start();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
