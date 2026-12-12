'use strict';
/* יומנקי — יומן החלמה. כל המידע נשמר מקומית במכשיר (localStorage + IndexedDB). */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const DAY = 86400000;
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- שפה ----------
   עברית היא ברירת המחדל. אנגלית רק אם המשתמש בחר בה בהגדרות, או אם שפת הטלפון היא אנגלית. */
const LANG = (() => {
  try { const v = JSON.parse(localStorage.getItem('yomanki_lang')); if (v === 'he' || v === 'en') return v; } catch { /* אין בחירה שמורה */ }
  return /^en\b/i.test(navigator.language || '') ? 'en' : 'he';
})();
const HE = LANG === 'he';
const L = (he, en) => HE ? he : en;
const LOCALE = HE ? 'he-IL' : (/^en\b/i.test(navigator.language || '') ? navigator.language : 'en-US');
const IN_ISRAEL = HE || (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Jerusalem'; } catch { return false; } })();
const PRIVACY_URL = HE ? 'privacy.html' : 'privacy-en.html';
const nDays = n => HE ? (n === 1 ? 'יום' : 'ימים') : (n === 1 ? 'day' : 'days');
document.documentElement.lang = LANG;
document.documentElement.dir = HE ? 'rtl' : 'ltr';

const fmtDate = d => new Date(d).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });
const fmtTime = d => new Date(d).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

/* ---------- תוכן ---------- */
const ADDICTIONS = HE ? {
  drugs: { label: 'סמים', short: 'סמים' },
  alcohol: { label: 'אלכוהול', short: 'אלכוהול' },
  smoking: { label: 'עישון', short: 'עישון' },
  gambling: { label: 'הימורים', short: 'הימורים' },
  other: { label: 'התמכרות אחרת', short: 'ההתמכרות' },
} : {
  drugs: { label: 'Drugs', short: 'drugs' },
  alcohol: { label: 'Alcohol', short: 'alcohol' },
  smoking: { label: 'Smoking', short: 'smoking' },
  gambling: { label: 'Gambling', short: 'gambling' },
  other: { label: 'Another addiction', short: 'the addiction' },
};

const MILESTONES = [
  { d: 1, name: L('יום ראשון', 'First day'), coin: L('24<br>שעות', '24<br>hours'), color: '#7fb3a6' },
  { d: 3, name: L('3 ימים', '3 days'), coin: L('3<br>ימים', '3<br>days'), color: '#5aa58f' },
  { d: 7, name: L('שבוע', 'One week'), coin: L('שבוע', '1<br>week'), color: '#3f9a86' },
  { d: 14, name: L('שבועיים', 'Two weeks'), coin: L('2<br>שבועות', '2<br>weeks'), color: '#2f7d6d' },
  { d: 21, name: L('3 שבועות', '3 weeks'), coin: L('3<br>שבועות', '3<br>weeks'), color: '#4a8fc2' },
  { d: 30, name: L('חודש', 'One month'), coin: L('חודש', '1<br>month'), color: '#3c6fb0' },
  { d: 60, name: L('חודשיים', 'Two months'), coin: L('2<br>חודשים', '2<br>months'), color: '#6a5bb5' },
  { d: 90, name: L('3 חודשים', '3 months'), coin: L('90<br>יום', '90<br>days'), color: '#8a4fb0' },
  { d: 120, name: L('4 חודשים', '4 months'), coin: L('4<br>חודשים', '4<br>months'), color: '#b04f9a' },
  { d: 180, name: L('חצי שנה', 'Six months'), coin: L('חצי<br>שנה', '6<br>months'), color: '#c4524a' },
  { d: 270, name: L('9 חודשים', '9 months'), coin: L('9<br>חודשים', '9<br>months'), color: '#d4703a' },
  { d: 365, name: L('שנה!', 'One year!'), coin: L('שנה', '1<br>year'), color: '#d9a02b' },
  { d: 545, name: L('שנה וחצי', 'A year and a half'), coin: L('1.5<br>שנים', '1.5<br>years'), color: '#c9a227' },
  { d: 730, name: L('שנתיים', 'Two years'), coin: L('2<br>שנים', '2<br>years'), color: '#b8952a' },
  { d: 1095, name: L('3 שנים', '3 years'), coin: L('3<br>שנים', '3<br>years'), color: '#a8892a' },
  { d: 1825, name: L('5 שנים', '5 years'), coin: L('5<br>שנים', '5<br>years'), color: '#8f7a2e' },
  { d: 3650, name: L('10 שנים', '10 years'), coin: L('10<br>שנים', '10<br>years'), color: '#5e5326' },
];

const HABIT_TOKENS = [
  { id: 'ci1', name: L("צ'ק-אין ראשון", 'First check-in'), coin: '✔️', color: '#3f9a86', test: s => s.checkins >= 1 },
  { id: 'st7', name: L("7 צ'ק-אין ברצף", '7 check-ins in a row'), coin: '🔥7', color: '#e8a23a', test: s => s.bestCheckinStreak >= 7 },
  { id: 'st30', name: L("30 צ'ק-אין ברצף", '30 check-ins in a row'), coin: '🔥30', color: '#d4703a', test: s => s.bestCheckinStreak >= 30 },
  { id: 'j1', name: L('רשומה ראשונה ביומן', 'First journal entry'), coin: '✍️', color: '#4a8fc2', test: s => s.entries >= 1 },
  { id: 'v1', name: L('קול או וידאו ראשון', 'First voice or video'), coin: '🎙️', color: '#6a5bb5', test: s => s.media >= 1 },
  { id: 'j25', name: L('25 רשומות ביומן', '25 journal entries'), coin: '📖25', color: '#8a4fb0', test: s => s.entries >= 25 },
  { id: 'urge', name: L('עמדתי מול דחף חזק', 'Rode out a strong urge'), coin: '💪', color: '#c4524a', test: s => s.strongUrgesResisted >= 1 },
  { id: 'urge10', name: L('10 דחפים שעברתי', '10 urges overcome'), coin: '🦁', color: '#b04f9a', test: s => s.strongUrgesResisted >= 10 },
];

const AFFIRMATIONS = HE ? [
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
] : [
  'Just for today. You don\'t have to win your whole life — only this day.',
  'Every clean day is proof that you can.',
  'An urge is a wave. It rises, peaks — and falls. You are stronger than the wave.',
  'Recovery isn\'t a straight line. It\'s a direction.',
  'It\'s okay to ask for help. That\'s strength, not weakness.',
  'Your body is already starting to heal, even if you can\'t feel it yet.',
  'You are not your addiction. You are the person who chooses again every day.',
  'A small step today is a big change a year from now.',
  'Yesterday is over. Tomorrow isn\'t here yet. You have today.',
  'You can feel bad and still choose well.',
  'Every time you said "no", you strengthened the "yes" to your life.',
  'Be patient with yourself. Healing takes time.',
  'What you did yesterday doesn\'t define what you\'ll do today.',
  'There are people waiting for this version of you. And so are you.',
];

const PROMPTS = HE ? [
  'מה עזר לך היום להישאר בדרך?',
  'על מה את/ה מודה היום?',
  'מה הרגע הכי קשה היום, ואיך התמודדת איתו?',
  'מה היית אומר/ת לעצמך ביום הראשון?',
  'מה השתנה בך מאז שהתחלת?',
  'מי עזר לך השבוע? מה היית רוצה להגיד לו/לה?',
  'מה מעורר אצלך דחף, ומה אפשר לעשות במקום?',
  'איך את/ה רוצה שהחיים שלך ייראו בעוד שנה?',
  'מה עשית היום רק בשביל עצמך?',
] : [
  'What helped you stay on track today?',
  'What are you grateful for today?',
  'What was the hardest moment today, and how did you handle it?',
  'What would you tell yourself on day one?',
  'What has changed in you since you started?',
  'Who helped you this week? What would you like to tell them?',
  'What triggers an urge for you, and what could you do instead?',
  'How do you want your life to look a year from now?',
  'What did you do today just for yourself?',
];

/* הערכים נשמרים בעברית (כך נשמרו תמיד), והתווית מוצגת בשפת הממשק */
const HELPERS = ['פגישה / קבוצת תמיכה', 'שיחה עם חבר/ה', 'ספורט', 'מדיטציה / נשימות', 'עבודה', 'משפחה', 'יצירה / תחביב', 'טבע / הליכה', 'שינה טובה', 'טיפול'];
const HELPERS_EN = ['Meeting / support group', 'Talking to a friend', 'Exercise', 'Meditation / breathing', 'Work', 'Family', 'Creativity / hobby', 'Nature / a walk', 'Good sleep', 'Therapy'];
const helperLabel = h => { if (HE) return h; const i = HELPERS.indexOf(h); return i < 0 ? h : HELPERS_EN[i]; };

const QUESTIONS = HE ? [
  { k: 'day', q: 'איך עבר היום?', lo: 'קשה מאוד', hi: 'מצוין', emo: ['😣', '😟', '😕', '😐', '🙂', '😊', '😄'] },
  { k: 'craving', q: 'כמה חשבת על {X} היום?', lo: 'בכלל לא', hi: 'כל הזמן', min: 0, emo: ['😌', '🙂', '😐', '😬', '😰', '🥵'] },
  { k: 'energy', q: 'רמת האנרגיה', lo: 'מרוקן/ת', hi: 'מלא/ת אנרגיה', emo: ['🪫', '😴', '😐', '🙂', '⚡'] },
  { k: 'mood', q: 'מצב הרוח', lo: 'עצוב/ה', hi: 'שמח/ה', emo: ['😢', '😕', '😐', '🙂', '😁'] },
  { k: 'sleep', q: 'איכות השינה בלילה', lo: 'גרועה', hi: 'מעולה', emo: ['😵', '🥱', '😐', '🙂', '😴'] },
  { k: 'stress', q: 'רמת הלחץ', lo: 'רגוע/ה', hi: 'לחוץ/ה מאוד', emo: ['😌', '🙂', '😐', '😣', '🤯'] },
] : [
  { k: 'day', q: 'How was your day?', lo: 'Very hard', hi: 'Great', emo: ['😣', '😟', '😕', '😐', '🙂', '😊', '😄'] },
  { k: 'craving', q: 'How much did you think about {X} today?', lo: 'Not at all', hi: 'All the time', min: 0, emo: ['😌', '🙂', '😐', '😬', '😰', '🥵'] },
  { k: 'energy', q: 'Energy level', lo: 'Drained', hi: 'Full of energy', emo: ['🪫', '😴', '😐', '🙂', '⚡'] },
  { k: 'mood', q: 'Mood', lo: 'Sad', hi: 'Happy', emo: ['😢', '😕', '😐', '🙂', '😁'] },
  { k: 'sleep', q: 'Sleep quality last night', lo: 'Poor', hi: 'Excellent', emo: ['😵', '🥱', '😐', '🙂', '😴'] },
  { k: 'stress', q: 'Stress level', lo: 'Calm', hi: 'Very stressed', emo: ['😌', '🙂', '😐', '😣', '🤯'] },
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
const validCleanDate = k => /^\d{4}-\d{2}-\d{2}$/.test(k) && k >= '1930-01-01' && k <= dkey();
/* אישור מיידי מתחת לשדה התאריך, כדי שיהיה ברור ממתי סופרים */
const cleanDateHint = k => {
  if (!validCleanDate(k)) return '';
  const n = Math.max(0, Math.floor((Date.now() - parseKey(k).getTime()) / DAY));
  const date = parseKey(k).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });
  return L(`✓ סופרים מ־${date}: ${n.toLocaleString(LOCALE)} ${nDays(n)}`, `✓ Counting from ${date}: ${n.toLocaleString(LOCALE)} ${nDays(n)}`);
};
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
      <h1>${L('ברוכים הבאים ליומנקי', 'Welcome to Yomanaki')}</h1>
      <p class="muted">${L("היומן האישי שלך לדרך החדשה. כתיבה, קול ווידאו, צ'ק-אין יומי ואסימונים על כל הישג.<br>הכל נשמר רק במכשיר שלך.", 'Your personal journal for the road ahead. Writing, voice and video, a daily check-in and tokens for every milestone.<br>Everything stays on your device.')}</p>
    </div>
    <div class="card">
      <label class="field">${L('איך לקרוא לך?', 'What should we call you?')}
        <input type="text" id="oName" placeholder="${L('שם או כינוי', 'Name or nickname')}" maxlength="30">
      </label>
      <label class="field">${L('ממה את/ה נגמל/ת?', 'What are you recovering from?')}
        <select id="oAdd">
          ${Object.entries(ADDICTIONS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
        </select>
      </label>
      <label class="field">${L('מאיזה תאריך את/ה נקי/ה? <span class="muted">(יום הגמילה)</span>', 'Since what date have you been clean? <span class="muted">(your quit date)</span>')}
        <input type="date" id="oDate" max="${dkey()}">
        <span class="muted" id="oDateHint" aria-live="polite">${L('אפשר לבחור גם תאריך מלפני שנים. בלוח השנה, לחיצה על השנה מחליפה שנה.', 'It can be years ago. In the calendar, tap the year to change it.')}</span>
      </label>
      <button type="button" class="btn light" id="oToday">${L('התחלתי היום', 'I started today')}</button>
      <label class="field">${L('למה את/ה עושה את זה? <span class="muted">(נציג לך את זה ברגעים קשים)</span>', 'Why are you doing this? <span class="muted">(we\'ll show it to you in hard moments)</span>')}
        <textarea id="oWhy" placeholder="${L('בשביל הילדים שלי, בשביל הבריאות, כדי להרגיש שוב חופשי/ה...', 'For my kids, for my health, to feel free again...')}"></textarea>
      </label>
      <button class="btn block" id="oGo">${L('מתחילים 🌱', "Let's begin 🌱")}</button>
    </div>
    <p class="muted small center">${L('יומנקי היא כלי תומך ולא מחליפה טיפול מקצועי.', 'Yomanaki is a support tool and does not replace professional care.')} · <a href="${PRIVACY_URL}">${L('מדיניות פרטיות', 'Privacy policy')}</a></p>
  </div>`;
  const showHint = () => { const h = cleanDateHint($('#oDate').value); if (h) $('#oDateHint').textContent = h; };
  $('#oDate').onchange = showHint;
  $('#oToday').onclick = () => { $('#oDate').value = dkey(); showHint(); };
  $('#oGo').onclick = async () => {
    const name = $('#oName').value.trim();
    if (!name) { $('#oName').focus(); return toast(L('נשמח לדעת איך לקרוא לך', "We'd love to know what to call you")); }
    const cleanDate = $('#oDate').value;
    if (!validCleanDate(cleanDate)) { $('#oDate').focus(); return toast(L('צריך לבחור מאיזה תאריך לספור', 'Please choose the date to count from')); }
    profile = {
      name, addiction: $('#oAdd').value, cleanDate,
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
  const hello = HE ? (hour < 12 ? 'בוקר טוב' : hour < 17 ? 'צהריים טובים' : hour < 21 ? 'ערב טוב' : 'לילה טוב')
    : (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : hour < 21 ? 'Good evening' : 'Good night');
  const left = next ? next.d - days : 0;

  $('#view').innerHTML = `
    <h1>${hello}, ${esc(profile.name)} 👋</h1>
    <div class="card counter">
      <div class="days">${days}</div>
      <div class="label">${HE ? `${nDays(days)} נקי/ה מ${esc(addictionShort())}` : `${nDays(days)} free from ${esc(addictionShort())}`}</div>
      <div class="clock" id="clock"></div>
      ${next ? `<div class="progress"><div style="width:${pct}%"></div></div>
      <div class="small">${L(`עוד ${left} ${nDays(left)} לאסימון "${next.name}"`, `${left} more ${nDays(left)} to the "${next.name}" token`)}</div>` : `<div class="small">${L('עברת את כל אבני הדרך. אגדה. 👑', "You've passed every milestone. Legend. 👑")}</div>`}
    </div>

    <div class="card warm">
      <div class="muted small">${L('המחשבה של היום', "Today's thought")}</div>
      <div class="quote">${aff}</div>
    </div>

    ${today ? `
      <div class="card soft">
        <h3>${L("✅ הצ'ק-אין של היום הושלם", "✅ Today's check-in is done")}</h3>
        <div class="muted">${L(`יום: ${today.day}/10 · אנרגיה: ${today.energy}/10 · מחשבות על ${esc(addictionShort())}: ${today.craving}/10`, `Day: ${today.day}/10 · Energy: ${today.energy}/10 · Thoughts about ${esc(addictionShort())}: ${today.craving}/10`)}</div>
        <button class="btn light block" style="margin-top:10px" data-go="checkin">${L('עריכה', 'Edit')}</button>
      </div>` : `
      <div class="card ${due ? 'warm' : ''}">
        <h3>${due ? L("⏰ הגיע הזמן לצ'ק-אין", '⏰ Time for your check-in') : L('📝 איך היה היום?', '📝 How was your day?')}</h3>
        <p class="muted">${L("דקה אחת של צ'ק-אין עוזרת לראות את ההתקדמות לאורך זמן.", 'One minute of check-in helps you see your progress over time.')}${stats.currentCheckinStreak ? ` ${L('רצף נוכחי:', 'Current streak:')} 🔥 ${stats.currentCheckinStreak}` : ''}</p>
        <button class="btn block" data-go="checkin">${L("לצ'ק-אין היומי", 'Daily check-in')}</button>
        ${!profile.reminderOn && !profile.reminderCal ? `<button class="del" id="setRem" style="margin-top:10px">${L('⏰ להגדיר תזכורת יומית', '⏰ Set a daily reminder')}</button>` : ''}
      </div>`}

    <h2 style="margin-top:20px">${L('כתיבה ביומן', 'Journal')}</h2>
    <div class="grid3">
      <button class="quick" data-compose="text"><span>✍️</span>${L('כתיבה', 'Write')}</button>
      <button class="quick" data-compose="audio"><span>🎙️</span>${L('הקלטה', 'Voice')}</button>
      <button class="quick" data-compose="video"><span>🎥</span>${L('וידאו', 'Video')}</button>
    </div>

    ${profile.bestStreak > days ? `<p class="muted center" style="margin-top:18px">${L(`השיא שלך: ${profile.bestStreak} ימים. כל יום מקרב אותך אליו 💚`, `Your record: ${profile.bestStreak} days. Every day brings you closer 💚`)}</p>` : ''}

    <button class="btn ghost block" id="shareBtn" style="margin-top:22px">${L('💚 שיתוף יומנקי עם מישהו שזה יכול לעזור לו', '💚 Share Yomanaki with someone it could help')}</button>
  `;
  $('#shareBtn').onclick = openShare;
  $('#setRem')?.addEventListener('click', openSettings);
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  $$('[data-compose]').forEach(b => b.onclick = () => { composeMode = b.dataset.compose; go('journal'); });

  const tick = () => {
    if (!profile) return;
    const ms = Date.now() - cleanStart();
    const h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
    const el = $('#clock'); if (el) el.textContent = `${days} ${L('ימים', 'days')} · ${pad(h)}:${pad(m)}:${pad(s)}`;
  };
  tick(); clockTimer = setInterval(tick, 1000);
}

/* ---------- צ'ק-אין ---------- */
async function renderCheckin() {
  const existing = await DB.get('checkins', dkey());
  const v = existing || { day: 5, craving: 0, energy: 5, mood: 5, sleep: 5, stress: 5, used: false, helpers: [], proud: '', grateful: '' };
  const emoFor = (q, val) => { const min = q.min ?? 1; const i = Math.round(((val - min) / (10 - min)) * (q.emo.length - 1)); return q.emo[i]; };

  $('#view').innerHTML = `
    <h1>${L("צ'ק-אין יומי", 'Daily check-in')}</h1>
    <p class="muted">${fmtDate(Date.now())} · ${L(`יום ${daysClean() + 1} בדרך. אין תשובות נכונות — רק כנות.`, `Day ${daysClean() + 1} of the journey. There are no right answers — just honesty.`)}</p>
    <div class="card">
      ${QUESTIONS.map(q => `
        <div class="q">
          <div class="q-head"><span>${q.q.replace('{X}', esc(addictionShort()))}</span><span class="q-val" id="v_${q.k}">${emoFor(q, v[q.k])} ${v[q.k]}</span></div>
          <input type="range" min="${q.min ?? 1}" max="10" value="${v[q.k]}" data-k="${q.k}">
          <div class="q-scale"><span>${q.lo}</span><span>${q.hi}</span></div>
        </div>`).join('')}
    </div>

    <div class="card">
      <h3>${L('מה עזר לי היום?', 'What helped me today?')}</h3>
      <div class="chips" id="helpers">
        ${HELPERS.map(h => `<button class="chip ${v.helpers?.includes(h) ? 'on' : ''}" data-h="${esc(h)}">${helperLabel(h)}</button>`).join('')}
      </div>
    </div>

    <div class="card">
      <h3>${L('האם השתמשת היום?', 'Did you use today?')}</h3>
      <p class="muted small">${L('התשובה נשארת רק אצלך. כנות היא חלק מההחלמה, ומעידה היא לא סוף הדרך.', 'Your answer stays only with you. Honesty is part of recovery, and a slip is not the end of the road.')}</p>
      <div class="seg" id="used">
        <button data-v="0" class="${!v.used ? 'on' : ''}">${L('לא 💚', 'No 💚')}</button>
        <button data-v="1" class="${v.used ? 'on' : ''}">${L('כן', 'Yes')}</button>
      </div>
    </div>

    <div class="card">
      <label class="field" style="margin-top:0">${L('דבר אחד שאני גאה בו היום', "One thing I'm proud of today")}
        <input type="text" id="proud" value="${esc(v.proud)}" placeholder="${L('אפילו משהו קטן', 'Even something small')}">
      </label>
      <label class="field">${L('על מה אני מודה היום?', 'What am I grateful for today?')}
        <input type="text" id="grateful" value="${esc(v.grateful)}" placeholder="${L('אדם, רגע, דבר', 'A person, a moment, a thing')}">
      </label>
    </div>

    <button class="btn block" id="saveCi">${L('שמירה', 'Save')}</button>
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
    rec.helpers = $$('#helpers .chip.on').map(c => c.dataset.h);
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
  const x = addictionShort();
  if (c.craving >= 7) msgs.push(L(`💪 הרגשת דחף חזק ל${x} — ובכל זאת עמדת בזה. זה בדיוק הכוח שבונה החלמה.`, `💪 You felt a strong urge for ${x} — and you still held on. That's exactly the strength that builds recovery.`));
  else if (c.craving >= 4) msgs.push(L('🌊 היו מחשבות, והן עברו. כל גל שעובר מחליש את הבא.', '🌊 The thoughts came, and they passed. Every wave that passes weakens the next one.'));
  else msgs.push(L(`😌 יום עם מעט מחשבות על ${x}. ככה נראית התקדמות.`, `😌 A day with few thoughts about ${x}. This is what progress looks like.`));
  if (c.day >= 7) msgs.push(L('☀️ יום טוב! שווה לכתוב ביומן מה עשה אותו טוב, כדי לחזור לזה.', '☀️ A good day! Worth writing in your journal what made it good, so you can come back to it.'));
  else if (c.day <= 3) msgs.push(L('🤍 יום קשה — ועדיין עברת אותו. ימים קשים הם חלק מהדרך, לא סימן לכישלון.', "🤍 A hard day — and you still got through it. Hard days are part of the road, not a sign of failure."));
  if (c.energy <= 3) msgs.push(L('🪫 אנרגיה נמוכה זה טבעי בתהליך. אולי ללכת לישון קצת יותר מוקדם הלילה?', '🪫 Low energy is natural in this process. Maybe go to bed a little earlier tonight?'));
  if (c.sleep <= 3) msgs.push(L('😴 השינה לא הייתה טובה. נסה/י לוותר על מסכים שעה לפני השינה.', "😴 Sleep wasn't great. Try skipping screens for an hour before bed."));
  if (c.stress >= 8) msgs.push(L('🫁 רמת לחץ גבוהה. תרגיל נשימה של 2 דקות יכול לעזור — יש אחד בכפתור "רגע קשה?".', '🫁 High stress. A 2-minute breathing exercise can help — there\'s one behind the "Hard moment?" button.'));
  if (c.helpers.length) msgs.push(L(`🧩 מה שעזר לך היום: ${c.helpers.join(', ')}. כדאי לזכור את זה.`, `🧩 What helped you today: ${c.helpers.map(helperLabel).join(', ')}. Worth remembering.`));
  if (c.proud) msgs.push(L(`⭐ גאים בך על: "${esc(c.proud)}"`, `⭐ Proud of you for: "${esc(c.proud)}"`));

  openModal(`
    <div class="center"><div style="font-size:56px">🌱</div><h2>${L("כל הכבוד על הצ'ק-אין", 'Well done on your check-in')}</h2></div>
    ${msgs.map(m => `<div class="card" style="margin:8px 0">${m}</div>`).join('')}
    <button class="btn block" data-close style="margin-top:10px">${L('תודה', 'Thanks')}</button>
  `);
  $('#modalCard [data-close]').addEventListener('click', async () => { setTimeout(async () => { await checkNewTokens(); go('home'); }, 50); });
}

function relapseFlow() {
  const days = daysClean();
  openModal(`
    <div class="center"><div style="font-size:56px">🤍</div><h2>${L('תודה על הכנות', 'Thank you for your honesty')}</h2></div>
    <p>${L(`מעידה היא לא סוף הדרך, והיא לא מוחקת את ${days} הימים שעברת. כל מה שלמדת נשאר איתך.`, `A slip is not the end of the road, and it doesn't erase the ${days} ${nDays(days)} you've been through. Everything you've learned stays with you.`)}</p>
    <div class="card soft">
      <b>${L('מה עכשיו?', 'What now?')}</b>
      <ul style="margin:8px 0;padding-inline-start:18px;line-height:1.7">
        <li>${L('לדבר עם מישהו שאת/ה סומך/ת עליו — היום.', 'Talk to someone you trust — today.')}</li>
        <li>${L('לכתוב ביומן מה קרה לפני: איפה, עם מי, מה הרגשת.', 'Write in your journal what happened before: where, with whom, what you felt.')}</li>
        <li>${L('להיזכר למה התחלת.', 'Remember why you started.')}</li>
      </ul>
    </div>
    ${profile.why ? `<div class="card warm"><div class="muted small">${L('למה התחלת:', 'Why you started:')}</div><div class="why">${esc(profile.why)}</div></div>` : ''}
    <button class="btn block" id="rReset">${L('להתחיל ספירה חדשה ממחר 🌱', 'Start a new count from tomorrow 🌱')}</button>
    <button class="btn ghost block" style="margin-top:8px" data-close>${L('לא לאפס את הספירה', "Don't reset the count")}</button>
  `, card => {
    $('#rReset', card).onclick = () => {
      profile.bestStreak = Math.max(profile.bestStreak || 0, days);
      profile.relapses.push({ date: dkey(), days });
      const t = new Date(); t.setDate(t.getDate() + 1);
      profile.cleanDate = dkey(t);
      LS.set('profile', profile);
      LS.set('seen', LS.get('seen', []).filter(id => !/^m\d+$/.test(id)));
      closeModal(); toast(L('הספירה החדשה מתחילה מחר. אנחנו איתך.', "Your new count starts tomorrow. We're with you.")); go('home');
    };
  });
}

/* ---------- יומן ---------- */
let composeMode = 'text';
const rec = { stream: null, recorder: null, chunks: [], blob: null, startAt: 0, timer: null, url: null };

async function renderJournal() {
  const entries = (await DB.all('entries')).sort((a, b) => b.createdAt - a.createdAt);
  $('#view').innerHTML = `
    <h1>${L('היומן שלי', 'My journal')}</h1>
    <div class="card">
      <div class="seg" id="modes">
        <button data-m="text">${L('✍️ כתיבה', '✍️ Write')}</button>
        <button data-m="audio">${L('🎙️ קול', '🎙️ Voice')}</button>
        <button data-m="video">${L('🎥 וידאו', '🎥 Video')}</button>
      </div>
      <div id="composeBody"></div>
    </div>
    <h2 style="margin-top:22px">${L('רשומות קודמות', 'Past entries')} <span class="muted">(${entries.length})</span></h2>
    <div id="entries">
      ${entries.length ? '' : `<p class="muted center">${L('עוד אין רשומות. הרשומה הראשונה היא הכי חשובה ✨', 'No entries yet. The first one matters most ✨')}</p>`}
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
        <span class="badge">${L('יום', 'Day')} ${e.dayNumber}</span>
      </div>
      <div class="media"></div>
      ${e.text ? `<div class="entry-text">${esc(e.text)}</div>` : ''}
      <div style="text-align:end;margin-top:6px"><button class="del">${L('מחיקה', 'Delete')}</button></div>`;
    if (e.blob) {
      const m = document.createElement(e.type === 'video' ? 'video' : 'audio');
      m.controls = true; m.playsInline = true; m.preload = 'metadata';
      m.src = URL.createObjectURL(e.blob);
      $('.media', el).appendChild(m);
    }
    $('.del', el).onclick = async () => {
      if (!confirm(L('למחוק את הרשומה? אי אפשר לשחזר.', "Delete this entry? This can't be undone."))) return;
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
      <p class="muted small" style="margin:14px 0 0">${L('שאלה למחשבה:', 'Something to think about:')} <b id="prompt">${prompt}</b> <button class="del" id="newPrompt">${L('🔄 אחרת', '🔄 Another')}</button></p>
      <textarea id="jText" placeholder="${L('מה עובר עליך היום?', "What's going on with you today?")}"></textarea>
      <button class="btn block" id="jSave" style="margin-top:10px">${L('שמירה ביומן', 'Save to journal')}</button>`;
    $('#newPrompt').onclick = () => { $('#prompt').textContent = PROMPTS[Math.floor(Math.random() * PROMPTS.length)]; };
    $('#jSave').onclick = async () => {
      const text = $('#jText').value.trim();
      if (!text) return toast(L('כתוב/כתבי משהו קודם', 'Write something first'));
      await saveEntry({ type: 'text', text });
    };
    return;
  }
  const isVideo = composeMode === 'video';
  body.innerHTML = `
    <div class="rec-area">
      <p class="muted small" style="margin:14px 0 6px">${isVideo ? L('דברי/דבר אל המצלמה — אל עצמך של היום או של העתיד.', 'Talk to the camera — to yourself today, or in the future.') : L('ספר/י בקול מה עובר עליך. לפעמים קל יותר לדבר מלכתוב.', "Say out loud what you're going through. Sometimes talking is easier than writing.")}</p>
      <p class="small"><b>${prompt}</b></p>
      ${isVideo ? '<video id="live" muted playsinline autoplay hidden></video>' : ''}
      <div class="rec-timer" id="recTimer">00:00</div>
      <button class="btn rec" id="recBtn">${isVideo ? '🎥' : '🎙️'} ${L('התחלת הקלטה', 'Start recording')}</button>
      <div id="recResult"></div>
    </div>`;
  $('#recBtn').onclick = () => rec.recorder?.state === 'recording' ? stopRecording() : startRecording(isVideo);
}

async function startRecording(isVideo) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast(L('הדפדפן הזה לא תומך בהקלטה', "This browser doesn't support recording"));
  try {
    rec.stream = await navigator.mediaDevices.getUserMedia(isVideo ? { video: { facingMode: 'user', width: { ideal: 720 } }, audio: true } : { audio: true });
  } catch (err) {
    return toast(HE ? 'אין גישה ל' + (isVideo ? 'מצלמה' : 'מיקרופון') + ' — צריך לאשר בהגדרות הדפדפן'
      : 'No access to the ' + (isVideo ? 'camera' : 'microphone') + ' — allow it in your browser settings');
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
  btn.innerHTML = `<span class="rec-dot"></span> ${L('עצירה', 'Stop')}`;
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
  const btn = $('#recBtn'); if (btn) btn.innerHTML = `${isVideo ? '🎥' : '🎙️'} ${L('הקלטה מחדש', 'Record again')}`;
  const res = $('#recResult'); if (!res) return;
  res.innerHTML = `
    ${isVideo ? `<video src="${rec.url}" controls playsinline></video>` : `<audio src="${rec.url}" controls></audio>`}
    <input type="text" id="recCaption" placeholder="${L('כותרת או הערה (לא חובה)', 'Title or note (optional)')}">
    <div class="row" style="margin-top:10px">
      <button class="btn" id="recSave">${L('שמירה ביומן', 'Save to journal')}</button>
      <button class="btn ghost" id="recDiscard">${L('מחיקה', 'Delete')}</button>
    </div>`;
  $('#recSave').onclick = () => saveEntry({ type: isVideo ? 'video' : 'audio', blob: rec.blob, text: $('#recCaption').value.trim() });
  $('#recDiscard').onclick = () => { rec.blob = null; res.innerHTML = ''; $('#recTimer').textContent = '00:00'; };
}

async function saveEntry({ type, text = '', blob = null }) {
  const now = Date.now();
  await DB.put('entries', { id: now + '-' + Math.random().toString(36).slice(2, 7), type, text, blob, createdAt: now, dayNumber: dayNumberAt(now) });
  rec.blob = null;
  toast(L('נשמר ביומן 💚', 'Saved to your journal 💚'));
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
    <h1>${L('האסימונים שלי', 'My tokens')}</h1>
    <p class="muted">${L(`${earned.size} אסימונים נאספו. כל אחד מהם הוא הוכחה.`, `${earned.size} tokens collected. Each one is proof.`)}</p>
    <div class="card">
      <h2>${L('ימים נקיים', 'Clean days')}</h2>
      <div class="tokens">
        ${MILESTONES.map(m => {
          const on = days >= m.d;
          return `<div class="token">${coin(m, on)}<div class="name">${m.name}</div>
            <div class="when">${on ? fmtDate(cleanStart() + m.d * DAY) : L(`בעוד ${m.d - days} ימים`, `in ${m.d - days} ${nDays(m.d - days)}`)}</div></div>`;
        }).join('')}
      </div>
    </div>
    <div class="card">
      <h2>${L('הרגלים טובים', 'Good habits')}</h2>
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
    const x = addictionShort();
    trend = ch < 0 ? L(`📉 המחשבות על ${x} ירדו ב-${-ch}% לעומת השבוע הקודם. מדהים!`, `📉 Thoughts about ${x} dropped ${-ch}% compared to last week. Amazing!`)
      : ch > 0 ? L(`📈 המחשבות על ${x} עלו השבוע. זה קורה — שווה לבדוק ביומן מה השתנה, ולדבר עם מישהו.`, `📈 Thoughts about ${x} went up this week. It happens — worth checking your journal for what changed, and talking to someone.`)
        : L('➖ המחשבות נשארו יציבות לעומת השבוע הקודם.', '➖ Your thoughts stayed steady compared to last week.');
  }
  const helperCount = {};
  cis.forEach(c => (c.helpers || []).forEach(h => helperCount[h] = (helperCount[h] || 0) + 1));
  const topHelpers = Object.entries(helperCount).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const f = n => n === null ? '—' : n.toFixed(1);

  const series = [
    { k: 'day', name: L('איך עבר היום', 'How the day went'), color: '#2f7d6d' },
    { k: 'craving', name: L(`מחשבות על ${addictionShort()}`, `Thoughts about ${addictionShort()}`), color: '#c4524a' },
    { k: 'energy', name: L('אנרגיה', 'Energy'), color: '#e8a23a' },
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
  const xl = [0, 7, 13].map(i => `<text x="${xr(i)}" y="${H - 4}" font-size="10" fill="#6b7478" text-anchor="middle">${i === 13 ? L('היום', 'Today') : HE ? parseKey(days[i]).getDate() + '/' + (parseKey(days[i]).getMonth() + 1) : parseKey(days[i]).toLocaleDateString(LOCALE, { day: 'numeric', month: 'numeric' })}</text>`).join('');

  $('#view').innerHTML = `
    <h1>${L('התובנות שלי', 'My insights')}</h1>
    <div class="stats">
      <div class="stat"><b>${daysClean()}</b><span class="muted">${L('ימים נקיים', 'Clean days')}</span></div>
      <div class="stat"><b>🔥 ${stats.currentCheckinStreak}</b><span class="muted">${L("רצף צ'ק-אין", 'Check-in streak')}</span></div>
      <div class="stat"><b>${stats.entries}</b><span class="muted">${L('רשומות ביומן', 'Journal entries')}</span></div>
      <div class="stat"><b>${stats.strongUrgesResisted}</b><span class="muted">${L('דחפים חזקים שעברת', 'Strong urges overcome')}</span></div>
    </div>
    ${trend ? `<div class="card warm">${trend}</div>` : ''}
    <div class="card">
      <h2>${L('14 הימים האחרונים', 'Last 14 days')}</h2>
      ${cis.length ? `<svg class="chart" viewBox="0 0 ${W} ${H}" direction="ltr">${grid}${lines}${xl}</svg>
      <div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>`
      : `<p class="muted">${L("אחרי כמה צ'ק-אינים יופיע כאן גרף.", 'A chart will appear here after a few check-ins.')}</p>`}
    </div>
    <div class="card">
      <h2>${L('ממוצע 7 ימים', '7-day average')}</h2>
      <div class="muted" style="line-height:1.9">
        ${L('איך עבר היום', 'Day')}: <b>${f(avg(last7, 'day'))}</b> · ${L('אנרגיה', 'Energy')}: <b>${f(avg(last7, 'energy'))}</b> · ${L('מצב רוח', 'Mood')}: <b>${f(avg(last7, 'mood'))}</b><br>
        ${L('שינה', 'Sleep')}: <b>${f(avg(last7, 'sleep'))}</b> · ${L('לחץ', 'Stress')}: <b>${f(avg(last7, 'stress'))}</b> · ${L('מחשבות על', 'Thoughts about')} ${esc(addictionShort())}: <b>${f(cNow)}</b>
      </div>
    </div>
    ${topHelpers.length ? `<div class="card soft"><h3>${L('🧩 מה הכי עוזר לך', '🧩 What helps you most')}</h3>${topHelpers.map(([h, n]) => `<div>${esc(helperLabel(h))} <span class="muted">(${L(`${n} פעמים`, `${n} ${n === 1 ? 'time' : 'times'}`)})</span></div>`).join('')}</div>` : ''}
  `;
}

/* ---------- רגע קשה (SOS) ---------- */
const breathing = {
  t: null,
  start(el) {
    const steps = [[L('שאיפה', 'Breathe in'), 4000, 1], [L('החזקה', 'Hold'), 4000, 1], [L('נשיפה', 'Breathe out'), 6000, .6]];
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
    <div class="center"><h2>${L('את/ה לא לבד 🤍', "You're not alone 🤍")}</h2>
    <p class="muted">${L('דחפים עולים, מגיעים לשיא, ויורדים. בוא/י ננשום יחד כמה דקות.', "Urges rise, peak, and fall. Let's breathe together for a few minutes.")}</p></div>
    <div class="breath" id="breath">${L('שאיפה', 'Breathe in')}</div>
    ${profile.why ? `<div class="card warm"><div class="muted small">${L('למה התחלת:', 'Why you started:')}</div><div class="why">${esc(profile.why)}</div></div>` : ''}
    <div class="card soft">${L(`<b>${daysClean()} ימים</b> שעברת. הם שלך, ושווים הכל.`, `<b>${daysClean()} ${nDays(daysClean())}</b> behind you. They're yours, and they're worth everything.`)}</div>
    <h3>${L('לדבר עם מישהו עכשיו', 'Talk to someone now')}</h3>
    ${profile.contactPhone ? `<a class="call" href="tel:${esc(profile.contactPhone)}"><span>📞 ${esc(profile.contactName || L('איש קשר', 'Contact'))}</span><span>${L('התקשר/י', 'Call')}</span></a>` : `<p class="muted small">${L('אפשר להוסיף איש קשר אישי בהגדרות ⚙️', 'You can add a personal contact in settings ⚙️')}</p>`}
    ${IN_ISRAEL ? `
    <a class="call" href="tel:1201"><span>💬 ${L('ער"ן — עזרה ראשונה נפשית', 'ERAN — emotional first aid (Israel)')}</span><span>1201</span></a>
    <a class="call" href="tel:101"><span>🚑 ${L('מד"א — מצב חירום', 'Magen David Adom — emergency')}</span><span>101</span></a>` : `
    <a class="call" target="_blank" rel="noopener" href="https://findahelpline.com"><span>💬 Find a free helpline in your country</span><span>findahelpline.com</span></a>
    <p class="muted small">In an emergency, call your local emergency number (for example 911 in the US, 112 in Europe, 999 in the UK).</p>`}
    <h3 style="margin-top:16px">${L('עוד דברים שיכולים לעזור', 'Other things that can help')}</h3>
    <ul style="line-height:1.8;padding-inline-start:18px;margin-top:4px">
      <li>${L('לצאת מהמקום שבו את/ה נמצא/ת — אפילו להליכה של 10 דקות', "Leave the place you're in — even for a 10-minute walk")}</li>
      <li>${L('לשתות כוס מים קרים, לשטוף פנים', 'Drink a glass of cold water, wash your face')}</li>
      <li>${L('להקליט לעצמך ביומן מה את/ה מרגיש/ה עכשיו', "Record in your journal what you're feeling right now")}</li>
      <li>${L('לחכות 20 דקות לפני כל החלטה', 'Wait 20 minutes before any decision')}</li>
    </ul>
    <div class="row" style="margin-top:10px">
      <button class="btn light" id="sosRec">${L('🎙️ להקליט ביומן', '🎙️ Record in journal')}</button>
      <button class="btn" data-close>${L('אני בסדר עכשיו', "I'm okay now")}</button>
    </div>
  `, card => {
    breathing.start($('#breath', card));
    $('#sosRec', card).onclick = () => { closeModal(); composeMode = 'audio'; go('journal'); };
  });
}

/* ---------- הגדרות ---------- */
function openSettings() {
  openModal(`
    <h2>${L('הגדרות', 'Settings')}</h2>
    <label class="field">${L('שם', 'Name')}<input type="text" id="sName" value="${esc(profile.name)}"></label>
    <label class="field">${L('ממה את/ה נגמל/ת?', 'What are you recovering from?')}
      <select id="sAdd">${Object.entries(ADDICTIONS).map(([k, v]) => `<option value="${k}" ${k === profile.addiction ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
    </label>
    <label class="field">${L('תאריך תחילת הניקיון', 'Clean since')}<input type="date" id="sDate" value="${profile.cleanDate}" max="${dkey()}">
      <span class="muted" id="sDateHint" aria-live="polite">${cleanDateHint(profile.cleanDate)}</span></label>
    <label class="field">${L('למה התחלתי', 'Why I started')}<textarea id="sWhy">${esc(profile.why)}</textarea></label>
    <label class="field">${L('איש קשר לרגעים קשים <span class="muted">(ספונסר, חבר/ה, מטפל/ת)</span>', 'Contact for hard moments <span class="muted">(sponsor, friend, therapist)</span>')}
      <input type="text" id="sCName" value="${esc(profile.contactName)}" placeholder="${L('שם', 'Name')}">
      <input type="tel" id="sCPhone" value="${esc(profile.contactPhone)}" placeholder="${L('טלפון', 'Phone')}" dir="ltr">
    </label>
    <button class="btn block" id="sSave">${L('שמירה', 'Save')}</button>
    <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
    <label class="field" style="margin-top:0">🌐 ${L('שפה / Language', 'Language / שפה')}
      <select id="sLang"><option value="he" ${HE ? 'selected' : ''}>עברית</option><option value="en" ${HE ? '' : 'selected'}>English</option></select>
    </label>
    <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
    <h3>${L("⏰ תזכורת יומית לצ'ק-אין", '⏰ Daily check-in reminder')}</h3>
    <label class="field">${L('שעת התזכורת', 'Reminder time')}<input type="time" id="sRemTime" value="${reminderTime()}"></label>
    <label class="check"><input type="checkbox" id="sRemDiscreet" ${profile.reminderDiscreet ? 'checked' : ''}> ${L('נוסח דיסקרטי <span class="muted">(בלי שם האפליקציה, אם אחרים רואים את הטלפון)</span>', 'Discreet wording <span class="muted">(without the app name, in case others see your phone)</span>')}</label>
    <button class="btn block" id="sRemCal" style="margin-top:12px">${L('📅 הוספת תזכורת ליומן של הטלפון', "📅 Add a reminder to your phone's calendar")}</button>
    <p class="muted small">${L('הדרך הכי אמינה: היומן של הטלפון יזכיר לך כל יום בשעה שבחרת, גם כשהאפליקציה סגורה. אם שינית שעה, אפשר למחוק את האירוע הקודם מהיומן ולהוסיף מחדש.', "The most reliable way: your phone's calendar will remind you every day at the time you chose, even when the app is closed. If you change the time, delete the old event from your calendar and add it again.")}</p>
    <button class="btn light block" id="sRemNotif">🔔 ${profile.reminderOn ? L('כיבוי התראות מהאפליקציה', 'Turn off app notifications') : L('הפעלת התראות מהאפליקציה', 'Turn on app notifications')}</button>
    <p class="muted small">${L('התראות מהאפליקציה מגיעות כשהיא פתוחה או ברקע (באנדרואיד לפעמים גם כשהיא סגורה). באייפון צריך קודם להתקין אותה למסך הבית.', "App notifications arrive while it's open or in the background (on Android sometimes even when closed). On iPhone, add it to your home screen first.")}</p>
    <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
    <h3>${L('🔒 נעילה בקוד', '🔒 Passcode lock')}</h3>
    ${lockCfg() ? `
      <p class="muted small">${L('הנעילה פעילה. האפליקציה תבקש את הקוד בכל פתיחה ובכל חזרה מהרקע.', 'The lock is on. The app will ask for your code every time it opens or returns from the background.')}</p>
      <label>${L('נעילה כשיוצאים מהאפליקציה', 'Lock when leaving the app')}
        <select id="sLockAfter">
          ${[[0, L('מיד', 'Immediately')], [60, L('אחרי דקה', 'After 1 minute')], [300, L('אחרי 5 דקות', 'After 5 minutes')]].map(([v, t]) => `<option value="${v}" ${(lockCfg().after ?? 0) === v ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </label>
      <div class="row"><button class="btn light" id="sPinChange">${L('שינוי קוד', 'Change code')}</button><button class="btn ghost" id="sPinOff">${L('ביטול הנעילה', 'Turn off lock')}</button></div>
      <div id="bioRow"></div>` : `
      <p class="muted small">${L('קוד בן 4 ספרות שיידרש בכל פתיחה, כדי שמי שלוקח את הטלפון לא יוכל לקרוא את היומן. שימו לב: המידע נשמר רק בטלפון, ולכן אין דרך לשחזר קוד שנשכח.', "A 4-digit code required every time the app opens, so someone holding your phone can't read your journal. Note: your data is stored only on this phone, so a forgotten code can't be recovered.")}</p>
      <button class="btn light block" id="sPinOn">${L('הפעלת נעילה', 'Turn on lock')}</button>`}
    <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
    <h3>${L('המידע שלך', 'Your data')}</h3>
    <p class="muted small">${L('כל המידע נשמר רק במכשיר הזה ולא נשלח לשום מקום. מחיקת נתוני הדפדפן תמחק גם אותו — כדאי לגבות מדי פעם.', "All your data is stored only on this device and is never sent anywhere. Clearing your browser data will delete it too — it's worth backing up now and then.")}</p>
    <button class="btn light block" id="sExport">${L('⬇️ גיבוי (קובץ JSON, בלי קבצי קול/וידאו)', '⬇️ Backup (JSON file, without voice/video)')}</button>
    <button class="btn danger block" id="sWipe" style="margin-top:8px">${L('מחיקת כל המידע', 'Delete all data')}</button>
    <button class="btn ghost block" data-close style="margin-top:8px">${L('סגירה', 'Close')}</button>
    <p class="muted small center" style="margin-top:16px">${L('יומנקי היא כלי תומך לתיעוד אישי ולא מחליפה טיפול מקצועי. במצב חירום: מד"א 101, ער"ן 1201.', 'Yomanaki is a support tool for personal journaling and does not replace professional care. In an emergency, call your local emergency number.')}<br><a href="${PRIVACY_URL}">${L('מדיניות פרטיות', 'Privacy policy')}</a></p>
  `, card => {
    $('#sLang', card).onchange = e => { LS.set('lang', e.target.value); location.reload(); };
    /* התאריך נשמר מיד עם הבחירה, גם אם סוגרים את ההגדרות בלי "שמירה" */
    const saveDate = () => {
      const k = $('#sDate', card).value;
      if (k === profile.cleanDate || !validCleanDate(k)) return;
      LS.set('seen', LS.get('seen', []).filter(id => !/^m\d+$/.test(id)));
      profile.cleanDate = k;
      LS.set('profile', profile);
      $('#sDateHint', card).textContent = cleanDateHint(k);
      if (tab !== 'journal' && tab !== 'checkin') go(tab); // לא מוחקים טיוטה שעוד לא נשמרה
    };
    $('#sDate', card).onchange = saveDate;
    $('#sSave', card).onclick = () => {
      saveDate();
      Object.assign(profile, {
        name: $('#sName', card).value.trim() || profile.name, addiction: $('#sAdd', card).value,
        why: $('#sWhy', card).value.trim(),
        contactName: $('#sCName', card).value.trim(), contactPhone: $('#sCPhone', card).value.trim(),
      });
      LS.set('profile', profile);
      closeModal(); toast(L('נשמר', 'Saved')); go(tab);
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
      toast(L('פתח/י את הקובץ ואשר/י הוספה ליומן', 'Open the file and confirm adding it to your calendar'));
    };
    $('#sRemNotif', card).onclick = async () => {
      readReminderForm();
      if (profile.reminderOn) {
        profile.reminderOn = false;
      } else {
        if (!('Notification' in window) || !navigator.serviceWorker) return toast(L('הדפדפן לא תומך בהתראות. אפשר להשתמש בתזכורת ביומן 📅', "This browser doesn't support notifications. You can use a calendar reminder 📅"));
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') return toast(L('ההתראות לא אושרו. אפשר לאשר בהגדרות הטלפון', "Notifications weren't allowed. You can allow them in your phone settings"));
        profile.reminderOn = true;
        registerPeriodic();
        notify(L('התראות הופעלו ✓', 'Notifications on ✓'), L(`נזכיר לך כל יום ב-${reminderTime()}.`, `We'll remind you every day at ${reminderTime()}.`));
      }
      LS.set('profile', profile);
      syncReminderConfig(); scheduleReminder();
      $('#sRemNotif', card).textContent = '🔔 ' + (profile.reminderOn ? L('כיבוי התראות מהאפליקציה', 'Turn off app notifications') : L('הפעלת התראות מהאפליקציה', 'Turn on app notifications'));
      toast(profile.reminderOn ? L('התראות הופעלו', 'Notifications on') : L('התראות כובו', 'Notifications off'));
    };
    $('#sExport', card).onclick = async () => {
      const entries = (await DB.all('entries')).map(({ blob, ...e }) => e);
      const data = { app: 'yomanki', exportedAt: new Date().toISOString(), profile, checkins: await DB.all('checkins'), entries };
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      a.download = `yomanki-backup-${dkey()}.json`; a.click();
    };
    $('#sWipe', card).onclick = async () => {
      if (!confirm(L("למחוק את כל המידע ביומנקי? כולל היומן, ההקלטות והצ'ק-אינים. אי אפשר לשחזר.", "Delete all your Yomanaki data? Including your journal, recordings and check-ins. This can't be undone."))) return;
      await wipeAll(); closeModal(); renderOnboarding();
    };
    $('#sPinOn', card)?.addEventListener('click', setupPin);
    renderBioRow($('#bioRow', card));
    $('#sLockAfter', card)?.addEventListener('change', e => { LS.set('lock', { ...lockCfg(), after: +e.target.value }); toast(L('נשמר', 'Saved')); });
    $('#sPinChange', card)?.addEventListener('click', () => verifyPinThen(L('הקלד/י את הקוד הנוכחי', 'Enter your current code'), setupPin));
    $('#sPinOff', card)?.addEventListener('click', () => verifyPinThen(L('הקלד/י את הקוד כדי לבטל את הנעילה', 'Enter your code to turn off the lock'), () => {
      localStorage.removeItem('yomanki_lock'); closeModal(); toast(L('הנעילה בוטלה', 'Lock turned off'));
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
        <button data-x="cancel" ${onCancel ? '' : 'style="visibility:hidden"'}>${L('ביטול', 'Cancel')}</button>
        <button data-n="0">0</button>
        <button data-x="back" aria-label="${L('מחיקה', 'Delete')}">⌫</button>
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
      title: L('יומנקי נעולה 🔒', 'Yomanaki is locked 🔒'),
      sub: wait > 0 ? L(`יותר מדי ניסיונות. אפשר לנסות שוב בעוד ${wait} שניות.`, `Too many attempts. Try again in ${wait} seconds.`) : L('הקלד/י את הקוד שלך', 'Enter your code'),
      footer: (lockCfg()?.bio ? `<button class="btn light block" id="bioBtn" style="margin-top:22px">${L('👆 פתיחה בטביעת אצבע/זיהוי פנים', '👆 Unlock with fingerprint / face')}</button>` : '')
        + `<button class="del" id="forgot" style="margin-top:18px">${L('שכחתי את הקוד', 'I forgot my code')}</button>`,
      onComplete: async pin => {
        const s = LS.get('lockFails', { n: 0, until: 0 });
        if (Date.now() < s.until) { render(); return false; }
        const cfg = lockCfg();
        if (await hashPin(pin, cfg.salt) === cfg.hash) { unlock(); return true; }
        s.n++;
        if (s.n >= 5) { s.n = 0; s.until = Date.now() + 30000; LS.set('lockFails', s); setTimeout(render, 460); }
        else { LS.set('lockFails', s); $('#pinSub', el).textContent = L(`קוד שגוי. נשארו ${5 - s.n} ניסיונות לפני המתנה קצרה.`, `Wrong code. ${5 - s.n} ${5 - s.n === 1 ? 'attempt' : 'attempts'} left before a short wait.`); }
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
      <h2>${L('שכחת את הקוד?', 'Forgot your code?')}</h2>
      <p>${L('כל המידע ביומנקי נשמר רק בטלפון שלך, ואין לנו עותק שלו. לכן אין דרך לשחזר את הקוד.', "All your Yomanaki data is stored only on your phone, and we have no copy of it. So there's no way to recover the code.")}</p>
      <p>${L("האפשרות היחידה היא למחוק את כל המידע ולהתחיל מחדש: היומן, ההקלטות והצ'ק-אינים יימחקו לצמיתות.", 'The only option is to delete all data and start over: your journal, recordings and check-ins will be permanently deleted.')}</p>
      <button class="btn ghost block" id="fBack">${L('חזרה, אולי אזכר', "Back — maybe I'll remember")}</button>
      <button class="btn danger block" id="fWipe" style="margin-top:10px">${L('מחיקת הכל והתחלה מחדש', 'Delete everything and start over')}</button>
    </div>`;
  $('#fBack', el).onclick = back;
  $('#fWipe', el).onclick = async () => {
    if (!confirm(L('בטוח/ה? כל המידע ביומנקי יימחק לצמיתות ואי אפשר לבטל את זה.', "Are you sure? All your Yomanaki data will be permanently deleted and this can't be undone."))) return;
    await wipeAll(); el.remove(); renderOnboarding();
  };
}

function setupPin() {
  openModal('<div id="pinHost"></div>', card => {
    const host = $('#pinHost', card);
    let first = null;
    const step1 = () => pinPad(host, {
      title: L('בחירת קוד', 'Choose a code'), sub: L('בחר/י קוד בן 4 ספרות שקל לך לזכור', 'Choose a 4-digit code that is easy for you to remember'), onCancel: closeModal,
      onComplete: async pin => { first = pin; step2(); return true; },
    });
    const step2 = () => pinPad(host, {
      title: L('אימות הקוד', 'Confirm code'), sub: L('הקלד/י את אותו קוד שוב', 'Enter the same code again'), onCancel: closeModal,
      onComplete: async pin => {
        if (pin !== first) { toast(L('הקודים לא תואמים. מתחילים מחדש', "The codes don't match. Let's start over")); step1(); return true; }
        const salt = newSalt();
        LS.set('lock', { ...(lockCfg() || {}), salt, hash: await hashPin(pin, salt), setAt: Date.now() });
        closeModal(); toast(L('הנעילה הופעלה 🔒', 'Lock turned on 🔒'));
        return true;
      },
    });
    step1();
  });
}

function verifyPinThen(sub, action) {
  openModal('<div id="pinHost"></div>', card => pinPad($('#pinHost', card), {
    title: L('הקוד הנוכחי', 'Current code'), sub, onCancel: closeModal,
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
      rp: { name: L('יומנקי', 'Yomanaki'), id: location.hostname },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'yomanki', displayName: L('יומנקי', 'Yomanaki') },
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
    host.innerHTML = `<p class="muted small" style="margin-top:10px">${L('פתיחה בטביעת אצבע/זיהוי פנים לא זמינה במכשיר או בדפדפן הזה.', "Fingerprint / face unlock isn't available on this device or browser.")}</p>`;
    return;
  }
  const on = !!lockCfg()?.bio;
  host.innerHTML = `<button class="btn ${on ? 'ghost' : 'light'} block" id="sBio" style="margin-top:10px">👆 ${on ? L('ביטול פתיחה בטביעת אצבע/זיהוי פנים', 'Turn off fingerprint / face unlock') : L('הפעלת פתיחה בטביעת אצבע/זיהוי פנים', 'Turn on fingerprint / face unlock')}</button>
    <p class="muted small">${on ? L('אפשר לפתוח בטביעת אצבע או בזיהוי פנים. הקוד תמיד נשאר כגיבוי.', 'You can unlock with your fingerprint or face. Your code always stays as a backup.') : L('במקום להקליד קוד בכל פעם. הקוד נשאר כגיבוי.', 'Instead of typing your code every time. Your code stays as a backup.')}</p>`;
  $('#sBio', host).onclick = async () => {
    if (on) {
      const { bio, ...rest } = lockCfg(); LS.set('lock', rest);
      toast(L('פתיחה בטביעת אצבע/זיהוי פנים בוטלה', 'Fingerprint / face unlock turned off'));
    } else if (await bioEnroll()) {
      toast(L('פתיחה בטביעת אצבע/זיהוי פנים הופעלה 👆', 'Fingerprint / face unlock turned on 👆'));
    } else {
      return toast(L('לא הצלחנו להפעיל. נסה/י שוב', "We couldn't turn it on. Please try again"));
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
  ? { title: L('זמן ליומן ✍️', 'Journal time ✍️'), body: L('כמה דקות לעצמך.', 'A few minutes for yourself.') }
  : { title: L("יומנקי · צ'ק-אין יומי 📝", 'Yomanaki · Daily check-in 📝'), body: L("איך עבר היום? דקה אחת של צ'ק-אין.", 'How was your day? One minute of check-in.') };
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
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yomanaki//HE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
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
const SHARE_TEXT = L("יומנקי: יומן החלמה אישי עם כתיבה, קול ווידאו, צ'ק-אין יומי ואסימונים על כל הישג. חינם, וכל המידע נשאר רק בטלפון 🌱", 'Yomanaki: a personal recovery journal with writing, voice and video, a daily check-in and tokens for every milestone. Free, and everything stays on your phone 🌱');
function openShare() {
  const full = `${SHARE_TEXT}\n${APP_URL}`;
  openModal(`
    <div class="center"><div style="font-size:48px">💚</div><h2>${L('שיתוף יומנקי', 'Share Yomanaki')}</h2>
    <p class="muted">${L('מכירים מישהו שזה יכול לעזור לו? שלחו לו את הקישור.<br>המידע שלך לא נשלח, רק הקישור לאפליקציה.', 'Know someone it could help? Send them the link.<br>Your data is never sent — only the link to the app.')}</p></div>
    <a class="call" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(full)}"><span>🟢 ${L('וואטסאפ', 'WhatsApp')}</span><span>${L('שליחה', 'Send')}</span></a>
    <a class="call" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(APP_URL)}&text=${encodeURIComponent(SHARE_TEXT)}"><span>✈️ ${L('טלגרם', 'Telegram')}</span><span>${L('שליחה', 'Send')}</span></a>
    ${navigator.share ? `<button class="btn light block" id="shNative" style="margin-top:8px">${L('📤 אפליקציה אחרת…', '📤 Another app…')}</button>` : ''}
    <button class="btn ghost block" id="shCopy" style="margin-top:8px">${L('🔗 העתקת הקישור', '🔗 Copy link')}</button>
    <button class="btn block" data-close style="margin-top:8px">${L('סגירה', 'Close')}</button>
  `, card => {
    $('#shNative', card)?.addEventListener('click', () => navigator.share({ title: L('יומנקי', 'Yomanaki'), text: SHARE_TEXT, url: APP_URL }).catch(() => {}));
    $('#shCopy', card).onclick = async () => {
      try { await navigator.clipboard.writeText(full); toast(L('הקישור הועתק', 'Link copied')); } catch { prompt(L('העתיקו את הקישור:', 'Copy the link:'), APP_URL); }
    };
  });
}

/* ---------- חגיגה ---------- */
function celebrate(tokens) {
  const main = tokens.filter(t => t.d).sort((a, b) => b.d - a.d)[0] || tokens[0];
  const isMilestone = !!main.d;
  openModal(`
    <div class="center">
      <p class="muted">${isMilestone ? L('אסימון חדש!', 'New token!') : L('הישג חדש!', 'New achievement!')}</p>
      <div class="coin big" style="background:${main.color}">${main.coin}</div>
      <h1>${main.name}</h1>
      <p>${isMilestone ? L(`${main.d} ${nDays(main.d)} נקיים. זה לא מזל — זו בחירה שעשית כל יום מחדש. 🎉`, `${main.d} clean ${nDays(main.d)}. That's not luck — it's a choice you made again every day. 🎉`) : L('כל הרגל טוב הוא לבנה בבית החדש שאת/ה בונה. 🎉', "Every good habit is a brick in the new home you're building. 🎉")}</p>
      ${tokens.length > 1 ? `<p class="muted small">${L('ועוד:', 'Also:')} ${tokens.filter(t => t !== main).map(t => t.name).join(' · ')}</p>` : ''}
      <button class="btn block" id="celebOk">${L('יש! 💚', 'Yes! 💚')}</button>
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
      <h2>${L('עוד אבן דרך. כל הכבוד!', 'Another milestone. Well done!')}</h2>
      <p>${L('אם יומנקי עוזר לך, דירוג קצר בחנות יעזור לאנשים נוספים בדרך למצוא אותו. זה לוקח פחות מדקה.', 'If Yomanaki helps you, a quick rating in the store will help others on the same road find it. It takes less than a minute.')}</p>
      <button class="btn block" id="rateGo">${L('⭐ לדרג בחנות', '⭐ Rate in the store')}</button>
      <button class="btn light block" id="rateLater" style="margin-top:10px">${L('אולי אחר כך', 'Maybe later')}</button>
      <button class="del" id="rateNo" style="margin-top:14px">${L('לא, תודה', 'No, thanks')}</button>
      <p class="muted small" style="margin-top:14px">${L('שימו לב: ביקורות ב-Google Play מוצגות עם השם של חשבון הגוגל שלך. אפשר לתת דירוג בכוכבים בלי לכתוב כלום.', 'Note: Google Play reviews are shown with your Google account name. You can give a star rating without writing anything.')}</p>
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
if (!HE) {
  document.title = 'Yomanaki';
  const tabNames = { home: 'Home', journal: 'Journal', checkin: 'Check-in', tokens: 'Tokens', insights: 'Insights' };
  $$('.tabbar button').forEach(b => { const ic = b.querySelector('span'); b.textContent = tabNames[b.dataset.tab]; b.prepend(ic); });
  $('#sosBtn').textContent = 'Hard moment? 🤍';
  $('#settingsBtn').setAttribute('aria-label', 'Settings');
  $('.brand span').textContent = 'Yomanaki';
}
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
