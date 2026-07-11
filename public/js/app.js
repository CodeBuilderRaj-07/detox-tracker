const API = '/api';
let token = null, usr = null, day = new Date().toISOString().split('T')[0], data = null,
  tmr = null, tmrS = 25 * 60, tmrTot = 25 * 60, tmrR = false, curSched = null,
  loading = false, prevPct = -1, journalTimer = null;

const $ = id => document.getElementById(id);
const q = (s, p) => (p || document).querySelector(s);
const qa = (s, p) => [...(p || document).querySelectorAll(s)];

async function api(ep, m = 'GET', b = null) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h['Authorization'] = `Bearer ${token}`;
  try {
    const r = await fetch(`${API}${ep}`, { method: m, headers: h, body: b ? JSON.stringify(b) : null });
    const t = await r.text();
    let j;
    try { j = JSON.parse(t) } catch { j = { error: t || 'Error' } }
    if (!r.ok) {
      if (r.status === 401) { token = null; localStorage.clear(); location.reload() }
      throw new Error(j.error || `E${r.status}`);
    }
    return j;
  } catch (e) {
    if (e.name === 'TypeError') throw new Error('Network error');
    throw e;
  }
}

function toast(msg, type = 'i') {
  const c = $('toasts'), t = document.createElement('div');
  t.className = `t ${type}`;
  t.innerHTML = `<span>${msg}</span>`;
  c.appendChild(t);
  setTimeout(() => {
    t.style.opacity = '0';
    t.style.transform = 'translateX(40px)';
    setTimeout(() => t.remove(), 300);
  }, 3500);
}

// ===== CONFETTI CELEBRATION =====
function confetti() {
  const colors = ['#7c3aed', '#ec4899', '#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#a78bfa'];
  const count = 80;
  const container = document.body;
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.style.cssText = `
      position:fixed;width:${6 + Math.random() * 6}px;height:${6 + Math.random() * 6}px;
      background:${colors[Math.floor(Math.random() * colors.length)]};
      left:${Math.random() * 100}vw;top:-10px;border-radius:${Math.random() > 0.5 ? '50%' : '2px'};
      z-index:9999;pointer-events:none;
      animation:confettiFall ${2 + Math.random() * 2}s ease-out forwards;
      animation-delay:${Math.random() * 0.5}s;
      transform:rotate(${Math.random() * 360}deg);
    `;
    container.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }

  // Vibrate on mobile
  try { if (navigator.vibrate) navigator.vibrate(50) } catch { }
}

// ===== TIMER SOUND =====
let audioCtx = null;
function beep() {
  try {
    if (!audioCtx) audioCtx = new(window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.value = 800;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 0.3);

    // Second beep
    const osc2 = audioCtx.createOscillator();
    const gain2 = audioCtx.createGain();
    osc2.connect(gain2);
    gain2.connect(audioCtx.destination);
    osc2.frequency.value = 1000;
    osc2.type = 'sine';
    gain2.gain.setValueAtTime(0.3, audioCtx.currentTime + 0.3);
    gain2.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.6);
    osc2.start(audioCtx.currentTime + 0.3);
    osc2.stop(audioCtx.currentTime + 0.6);

    try { if (navigator.vibrate) navigator.vibrate([100, 100, 200]) } catch { }
  } catch { }
}

let authMode = 'in';

function getErr() {
  return authMode === 'in' ? $('a-err-in') || $('av-in').querySelector('.a-err') : $('a-err-up') || $('av-up').querySelector('.a-err');
}

function swAuth(v) {
  authMode = v;
  qa('.a-tab').forEach((t, i) => t.classList.toggle('act', v === 'in' ? i === 0 : i === 1));
  $('av-in').classList.toggle('act', v === 'in');
  $('av-up').classList.toggle('act', v === 'up');

  // Update bottom button
  const btn = $('auth-btn');
  if (v === 'in') {
    btn.innerHTML = '<span>Sign In</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>';
    btn.onclick = login;
  } else {
    btn.innerHTML = '<span>Create Account</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>';
    btn.onclick = register;
  }

  const er = getErr();
  if (er) er.textContent = '';
}

async function login() {
  const e = $('li-email').value.trim(), p = $('li-pass').value, er = getErr();
  if (er) er.textContent = '';
  if (!e || !p) { if (er) er.textContent = 'Fill in all fields'; return }
  $('auth-btn').disabled = true;
  $('auth-btn').innerHTML = '<span class="auth-loading"></span>';
  try {
    const d = await api('/auth/login', 'POST', { email: e, password: p });
    token = d.token; usr = d.user;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(usr));
    enterApp();
  } catch (x) {
    if (er) er.textContent = x.message;
    $('auth-btn').disabled = false;
    $('auth-btn').innerHTML = '<span>Sign In</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>';
  }
}

async function register() {
  const u = $('re-uname').value.trim(), e = $('re-email').value.trim(), p = $('re-pass').value, er = getErr();
  if (er) er.textContent = '';
  if (!u || !e || !p) { if (er) er.textContent = 'Fill in all fields'; return }
  if (p.length < 6) { if (er) er.textContent = 'Password must be 6+'; return }
  $('auth-btn').disabled = true;
  $('auth-btn').innerHTML = '<span class="auth-loading"></span>';
  try {
    const d = await api('/auth/register', 'POST', { username: u, email: e, password: p });
    token = d.token; usr = d.user;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(usr));
    enterApp();
  } catch (x) {
    if (er) er.textContent = x.message;
    $('auth-btn').disabled = false;
    $('auth-btn').innerHTML = '<span>Create Account</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>';
  }
}

function logout() {
  token = null; usr = null; localStorage.clear();
  $('app-view').classList.remove('active');
  $('auth-view').classList.add('active');
}

async function enterApp() {
  try { await api('/auth/me') } catch { token = null; localStorage.clear(); toast('Session expired', 'e'); return }
  $('auth-view').classList.remove('active');
  $('app-view').classList.add('active');
  $('uname').textContent = usr.username || 'User';
  $('av').textContent = (usr.username || 'U')[0].toUpperCase();
  const h = new Date().getHours();
  $('greet').textContent = h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening';

  // Onboarding check
  const seen = localStorage.getItem('onboarded');
  if (!seen) {
    setTimeout(() => {
      toast('Tap the schedule banner to set up your day!', 'i');
      localStorage.setItem('onboarded', '1');
    }, 1500);
  }

  loadAll();
}

function shiftDay(d) {
  const dt = new Date(day);
  dt.setDate(dt.getDate() + d);
  day = dt.toISOString().split('T')[0];
  refreshDate();
  loadAll();
}

function refreshDate() {
  const t = new Date().toISOString().split('T')[0];
  $('dd-day').textContent = day === t ? 'Today' : new Date(day + 'T12:00').toLocaleDateString('en-US', { weekday: 'short' });
  $('dd-full').textContent = new Date(day + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
}

const QUOTES = [
  'The secret of getting ahead is getting started. — Mark Twain',
  'We are what we repeatedly do. Excellence is a habit. — Aristotle',
  'The only way to do great work is to love what you do. — Jobs',
  'Discipline is choosing between what you want now and what you want most. — Lincoln',
  'Suffer the pain of discipline or suffer the pain of regret. — Jim Rohn',
  'Your future is created by what you do today, not tomorrow. — Kiyosaki',
  'It is not the mountain we conquer, but ourselves. — Hillary',
  'The mind is everything. What you think you become. — Buddha',
  'The best time to plant a tree was 20 years ago. The second best time is now.',
  'Don\'t trade your soul for cheap dopamine. Stay strong.',
  'Every urge you resist makes you stronger. Every win compounds.',
  'Gold is tested by fire, men by adversity.',
  'Small daily improvements over time lead to stunning results.',
  'You have power over your mind, not outside events.',
  'First they ignore you, then they laugh at you, then they hate you, then you win.',
  'The pain you feel today is the strength you feel tomorrow.',
  'Be the CEO of your own life. No days off.',
  'Fortune favors the disciplined.',
];

let loadQueue = 0;
async function loadAll() {
  if (loading) return;
  loading = true;
  loadQueue = 4;
  try {
    const [d, sched] = await Promise.all([
      api(`/tracking/daily/${day}`),
      api('/schedules/active')
    ]);
    data = d;
    curSched = sched;
    if (sched && sched.items && sched.items.length) {
      $('sched-name').textContent = sched.name;
      $('sched-b-sub').textContent = sched.items.length + ' activities';
    } else {
      $('sched-name').textContent = 'No schedule set';
      $('sched-b-sub').textContent = 'Tap to choose a template';
    }

    loadToday();
    loadAvoid();
    loadHabits();
    loadJournal();
    loadTrades();
    loadStats();
  } catch (e) {
    console.error(e);
    toast('Failed to load data, pull to refresh', 'e');
  } finally {
    loading = false;
  }
}

async function loadStats() {
  try {
    const s = await api('/tracking/stats');
    $('dash-streak').textContent = s.currentStreak;
    const pct = Math.min(100, s.todayCompletion || 0);
    $('dash-pct').textContent = pct + '%';
    const circum = 106.8;
    const ring = $('dash-ring');
    if (ring) ring.style.strokeDashoffset = circum - (circum * pct / 100);

    let xp = 0;
    if (data && data.completedTasks) xp += data.completedTasks.filter(t => t.completed).length * 10;
    xp += s.currentStreak * 5;
    if (s.todayCompletion >= 80) xp += 25;
    if (s.todayCompletion === 100) xp += 50;

    const lvl = Math.floor(xp / 100) + 1;
    const lvlXp = xp % 100;
    $('xp-lvl').textContent = `Lvl ${lvl}`;
    $('xp-pts').textContent = `${xp} XP`;
    $('xp-bar').style.width = Math.min(100, lvlXp) + '%';

    const qIdx = new Date().getDate() % QUOTES.length;
    $('quote-txt').textContent = QUOTES[qIdx];

    // Confetti on 100% day
    if (pct === 100 && prevPct !== 100 && day === new Date().toISOString().split('T')[0]) {
      setTimeout(confetti, 300);
      toast('Perfect day!', 's');
    }
    prevPct = pct;
  } catch { }
}

function renderTimeline(containerId, showNext) {
  const list = $(containerId);
  if (!curSched || !curSched.items || !curSched.items.length) {
    list.innerHTML = '<div class="empty"><div class="e-ic">📅</div>No schedule. Tap the banner to set one up.</div>';
    return;
  }
  const done = {};
  if (data && data.completedTasks) data.completedTasks.forEach(t => { done[t.task_id] = t.completed === 1 });

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let nextFound = false, nTime = '', nName = '';
  let firstCurId = null;

  list.innerHTML = curSched.items.map((item, idx) => {
    const [h, m] = item.time.split(':').map(Number);
    const iMin = h * 60 + m;
    let cur = false;
    if (!nextFound && iMin >= nowMin) { cur = true; nextFound = true; nTime = item.time; nName = item.name; firstCurId = containerId + '-' + idx }
    const key = `schedule_${item.time}`;
    const d = done[key];
    return `<div class="tl-item ${cur ? 'cur' : ''} ${d ? 'done' : ''}" id="${containerId}-${idx}">
      <span class="tl-time">${fmtT(item.time)}</span>
      <div class="tl-info"><div class="tl-name ${d ? 'done' : ''}">${item.name}</div><div class="tl-desc">${item.description || ''}</div></div>
      <div class="tl-check ${d ? 'done' : ''}" onclick='toggleH("${key}",${JSON.stringify(item.name)},${!d})'><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></div>
    </div>`;
  }).join('');

  if (showNext) {
    $('next-time').textContent = nTime ? fmtT(nTime) : '✓';
    $('next-name').textContent = nName || 'All done!';
  }

  if (firstCurId) {
    setTimeout(() => {
      const el = $(firstCurId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  }
}

function fmtT(t) {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

async function toggleH(key, name, completed) {
  try {
    await api('/tracking/complete-task', 'POST', { date: day, taskId: key, completed, notes: name });
    loadAll();
    toast(completed ? 'Done!' : 'Undone', completed ? 's' : 'i');
  } catch (e) { toast(e.message, 'e') }
}

function loadToday() {
  renderTimeline('timeline', true);
  const cnt = data && data.avoidedHabits ? data.avoidedHabits.filter(h => h.avoided).length : 0;
  const tot = data && data.avoidedHabits ? data.avoidedHabits.length : 0;
  $('avoid-ct').textContent = `${cnt}/${tot}`;
}

function loadAvoid() {
  const list = $('avoid-grid');
  if (!data || !data.avoidedHabits) { list.innerHTML = ''; return }
  const cnt = data.avoidedHabits.filter(h => h.avoided).length;
  $('avoid-ct').textContent = `${cnt}/${data.avoidedHabits.length}`;
  list.innerHTML = data.avoidedHabits.map(h =>
    `<div class="avoid-it">
      <div class="avoid-ic">🚫</div>
      <div class="avoid-txt"><div class="avoid-n">${h.habit_name}</div>
      <div class="avoid-u">${Array(5).fill(0).map((_, i) => `<span class="u-dot ${i < h.urge_strength ? 'f' : ''}"></span>`).join('')}</div></div>
      <div class="avoid-cb ${h.avoided ? 'done' : ''}" onclick="toggleAvoid(${JSON.stringify(h.habit_name)},${!h.avoided},${h.urge_strength})"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></div>
    </div>`
  ).join('');
}

async function toggleAvoid(n, av, ur) {
  try {
    await api('/tracking/avoid-habit', 'POST', { date: day, habitName: n, avoided: av, urgeStrength: av ? 0 : Math.min(5, ur + 1) });
    loadAll();
    toast(av ? 'Resisted!' : 'Noted', 's');
  } catch (e) { toast(e.message, 'e') }
}

const HABIT_DEFAULTS = [
  { id: 'med', name: 'Meditate', ic: '🧘' },
  { id: 'ex', name: 'Exercise', ic: '💪' },
  { id: 'cold', name: 'Cold Shower', ic: '🚿' },
  { id: 'journ', name: 'Journal', ic: '📝' },
  { id: 'read', name: 'Read', ic: '📖' },
  { id: 'h2o', name: 'Water 8x', ic: '💧' },
  { id: 'nat', name: 'Nature', ic: '🌳' },
  { id: 'slp', name: 'Sleep 10PM', ic: '😴' }
];

function loadHabits() {
  const g = $('habits-g');
  if (!data) return;
  const all = [...HABIT_DEFAULTS, ...(data.customHabits || [])];
  const done = {};
  if (data.completedTasks) data.completedTasks.forEach(t => done[t.task_id] = t.completed === 1);
  g.innerHTML = all.map(h =>
    `<div class="hab-c ${done[h.id] ? 'done' : ''}" onclick="toggleH('${h.id}',${JSON.stringify(h.name)},${!done[h.id]})">
      <span class="hab-ic">${h.ic || h.icon}</span>
      <span class="hab-n">${h.name}</span>
    </div>`
  ).join('');
}

function loadJournal() {
  if (!data || !data.dailyLog) {
    $('j-txt').value = '';
    qa('.emoji-r button, .energy-r button').forEach(b => b.classList.remove('sel'));
    return;
  }
  $('j-txt').value = data.dailyLog.journal || '';
  const m = data.dailyLog.mood, e = data.dailyLog.energy;
  qa('#mood-r button').forEach(b => b.classList.toggle('sel', parseInt(b.dataset.v) === m));
  qa('#energy-r button').forEach(b => b.classList.toggle('sel', parseInt(b.dataset.v) === e));
}

function setMood(v) {
  qa('#mood-r button').forEach(b => b.classList.toggle('sel', parseInt(b.dataset.v) === v));
  api('/tracking/mood', 'POST', { date: day, mood: v }).then(() => toast('Mood saved', 's')).catch(() => { });
}

function setEnergy(v) {
  qa('#energy-r button').forEach(b => b.classList.toggle('sel', parseInt(b.dataset.v) === v));
  api('/tracking/mood', 'POST', { date: day, energy: v }).then(() => toast('Energy saved', 's')).catch(() => { });
}

function debounce(fn, ms) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms) };
}

const autoSaveJournal = debounce(async () => {
  try {
    await api('/tracking/journal', 'POST', { date: day, journal: $('j-txt').value });
  } catch { }
}, 1500);

function setupJournalAutoSave() {
  $('j-txt').addEventListener('input', autoSaveJournal);
}

async function saveJournal() {
  try {
    await api('/tracking/journal', 'POST', { date: day, journal: $('j-txt').value });
    toast('Journal saved', 's');
  } catch (e) { toast(e.message, 'e') }
}

// ===== TRADES =====
function loadTrades() {
  const l = $('trades-l');
  if (!data || !data.trades || !data.trades.length) {
    l.innerHTML = '<div class="empty"><div class="e-ic">📈</div>No trades today</div>';
    return;
  }
  const totalPnl = data.trades.reduce((s, t) => s + (t.profit_loss || 0), 0);
  l.innerHTML = data.trades.map((t, i) =>
    `<div class="trade-c" data-idx="${i}" data-trade-id="${t.id || ''}">
      <div class="trade-top">
        <span class="trade-p">${t.pair}</span>
        <span class="trade-d ${t.direction}">${t.direction || '—'}</span>
        <span class="trade-pnl ${(t.profit_loss || 0) >= 0 ? 'p' : 'n'}">${(t.profit_loss || 0) >= 0 ? '+' : ''}${(t.profit_loss || 0).toFixed(2)}</span>
      </div>
      <div class="trade-m">
        <span>Entry: ${t.entry_price || '-'}</span>
        <span>Exit: ${t.exit_price || '-'}</span>
        <span>${t.emotion || ''}</span>
      </div>
      <div class="trade-swipe-del">Delete</div>
    </div>`
  ).join('');

  // Swipe-to-delete on trades
  qa('.trade-c').forEach(el => {
    let startX = 0, currentX = 0, dragging = false;
    el.addEventListener('touchstart', e => {
      startX = e.touches[0].clientX;
      dragging = true;
    }, { passive: true });
    el.addEventListener('touchmove', e => {
      if (!dragging) return;
      currentX = e.touches[0].clientX;
      const diff = startX - currentX;
      if (diff > 0) el.style.transform = `translateX(${-Math.min(diff, 80)}px)`;
    }, { passive: true });
    el.addEventListener('touchend', () => {
      dragging = false;
      const diff = startX - currentX;
      if (diff > 60) {
        el.style.transform = 'translateX(-80px)';
        el.classList.add('swiping');
      } else {
        el.style.transform = '';
        el.classList.remove('swiping');
      }
    }, { passive: true });
    el.addEventListener('click', e => {
      if (el.classList.contains('swiping')) {
        e.stopPropagation();
        el.classList.remove('swiping');
        el.style.transform = '';
      }
    });
    // Delete swipe handler
    const delBtn = el.querySelector('.trade-swipe-del');
    if (delBtn) {
      delBtn.addEventListener('click', async e => {
        e.stopPropagation();
        const id = el.dataset.tradeId;
        if (!id || !confirm('Delete this trade?')) return;
        try {
          await api(`/tracking/trading/${id}`, 'DELETE');
          el.style.transform = 'translateX(100%)';
          el.style.opacity = '0';
          setTimeout(() => loadAll(), 300);
          toast('Trade deleted', 's');
        } catch (e) { toast(e.message, 'e') }
      });
    }
  });
}

// ===== SWIPE NAVIGATION =====
let touchStartX = 0, touchStartY = 0;
const PAGES = ['today', 'schedule', 'habits', 'journal', 'trades'];

function setupSwipeNav() {
  const pages = $('pages');
  pages.addEventListener('touchstart', e => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  pages.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 1.5) return;

    const cur = qa('.nav-item.act');
    if (!cur.length) return;
    const curPage = cur[0].dataset.page;
    const idx = PAGES.indexOf(curPage);
    if (idx === -1) return;

    if (dx < 0 && idx < PAGES.length - 1) goPage(PAGES[idx + 1]);
    if (dx > 0 && idx > 0) goPage(PAGES[idx - 1]);
  }, { passive: true });
}

function goPage(p) {
  qa('.nav-item').forEach(n => n.classList.toggle('act', n.dataset.page === p));
  qa('.page').forEach(n => n.classList.toggle('act', n.id === `pg-${p}`));
  if (p === 'schedule') renderTimeline('sched-tl', false);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setTmr(m, el) {
  tmrS = m * 60; tmrTot = m * 60; updTmr();
  qa('.tmr-m').forEach(b => b.classList.remove('act'));
  el.classList.add('act');
}

function updTmr() {
  const m = Math.floor(tmrS / 60), s = tmrS % 60;
  $('tmr-t').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  const pct = 1 - (tmrS / tmrTot);
  $('tmr-fg').style.strokeDashoffset = 339.292 * (1 - pct);
  $('tmr-l').textContent = tmrR ? 'Focusing...' : tmrS === tmrTot ? 'Ready' : 'Paused';
}

function toggleTmr() {
  if (tmrR) {
    clearInterval(tmr); tmrR = false;
    $('tmr-btn').innerHTML = '<span>Resume</span>';
  } else {
    tmr = setInterval(() => {
      if (tmrS > 0) { tmrS--; updTmr() } else {
        clearInterval(tmr); tmrR = false;
        $('tmr-btn').innerHTML = '<span>Start</span>';
        beep();
        toast('Focus complete!', 's');
        try {
          if (Notification.permission === 'granted') new Notification('Focus complete!');
        } catch { }
        try { if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]) } catch { }
      }
    }, 1000);
    tmrR = true;
    $('tmr-btn').innerHTML = '<span>Pause</span>';
  }
}

function resetTmr() {
  clearInterval(tmr); tmrR = false; tmrS = tmrTot; updTmr();
  $('tmr-btn').innerHTML = '<span>Start</span>';
}

function openModal(t, html) {
  $('modal-t').textContent = t;
  $('modal-b').innerHTML = html;
  $('modal').classList.add('act');
}

function closeModal() { $('modal').classList.remove('act') }

function openScheds() {
  openModal('Schedule', '<div class="loading"><div class="spinner"></div></div>');
  loadTpls();
}

async function loadTpls() {
  try {
    const [tpls, scheds] = await Promise.all([
      api('/schedules/templates'),
      api('/schedules')
    ]);
    const act = scheds.find(s => s.is_active);
    let h = '<div style="margin-bottom:12px">';
    tpls.forEach(t => {
      const isA = act && act.template_key === t.key;
      h += `<div class="tpl-c ${isA ? 'act' : ''}">
        <div class="tpl-top"><span class="tpl-ic">${t.icon}</span><span class="tpl-n">${t.name}</span></div>
        <div class="tpl-d">${t.description}</div>
        <div class="tpl-m"><span>${t.items.length} items</span>${isA ? '<span class="act-bd">Active</span>' : ''}</div>
        <div class="tpl-acts"><button class="glow-btn" style="font-size:13px;padding:10px 20px;width:auto" onclick="useTpl('${t.key}')">${isA ? 'Active' : 'Use'}</button></div>
      </div>`;
    });
    h += '</div>';
    h += `<div style="border-top:1px solid var(--bd);padding-top:14px">
      <div class="pg-head"><h3 style="font-size:15px">Custom</h3><button class="icn" onclick="openCreateSched()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button></div>`;
    if (scheds.length) {
      scheds.forEach(s => {
        const isA = s.is_active;
        h += `<div class="tpl-c ${isA ? 'act' : ''}" style="margin-bottom:6px">
          <div class="tpl-top"><span class="tpl-ic">${isA ? '📅' : '📋'}</span><span class="tpl-n">${s.name}</span></div>
          <div class="tpl-acts">${isA ? '<span style="color:var(--gr);font-size:12px;font-weight:600">Active</span>' : `<button class="ghost-btn" style="font-size:12px;padding:6px 14px" onclick="actSched('${s.id}')">Activate</button>`}<button class="ghost-btn" style="font-size:12px;padding:6px 14px;color:var(--rd)" onclick="delSched('${s.id}')">×</button></div>
        </div>`;
      });
    } else {
      h += '<p style="color:var(--tx4);font-size:13px;text-align:center;padding:12px">No custom schedules</p>';
    }
    h += '</div>';
    $('tpl-c').innerHTML = h;
  } catch {
    $('tpl-c').innerHTML = '<p style="color:var(--rd);text-align:center">Failed to load</p>';
  }
}

async function useTpl(k) {
  try {
    await api('/schedules/from-template', 'POST', { templateKey: k });
    closeModal(); loadAll(); toast('Schedule activated!', 's');
  } catch (e) { toast(e.message, 'e') }
}

async function actSched(id) {
  try {
    await api(`/schedules/${id}/activate`, 'PUT');
    closeModal(); loadAll(); toast('Activated!', 's');
  } catch (e) { toast(e.message, 'e') }
}

async function delSched(id) {
  if (!confirm('Delete this schedule?')) return;
  try {
    await api(`/schedules/${id}`, 'DELETE');
    closeModal(); loadTpls(); loadAll(); toast('Deleted', 's');
  } catch (e) { toast(e.message, 'e') }
}

function openCreateSched() {
  openModal('Create Schedule',
    `<label>Name</label><input type="text" id="cs-n" placeholder="My Schedule">
    <label>Activities</label><div class="ed-r" id="cs-ed">
      <div class="ed-row"><input type="time" value="06:00"><input type="text" placeholder="Activity"><button class="rm-btn" onclick="this.parentElement.remove()">×</button></div>
      <div class="ed-row"><input type="time" value="07:00"><input type="text" placeholder="Activity"><button class="rm-btn" onclick="this.parentElement.remove()">×</button></div></div>
    <button class="ghost-btn" style="width:100%;margin:12px 0" onclick="addCS()">+ Add</button>
    <button class="glow-btn" onclick="saveCS()"><span>Save</span></button>`
  );
}

function addCS() {
  const ed = $('cs-ed');
  const r = document.createElement('div');
  r.className = 'ed-row';
  r.innerHTML = '<input type="time" value="08:00"><input type="text" placeholder="Activity"><button class="rm-btn" onclick="this.parentElement.remove()">×</button>';
  ed.appendChild(r);
}

async function saveCS() {
  const n = $('cs-n').value.trim();
  if (!n) { toast('Enter a name', 'e'); return }
  const items = [];
  qa('#cs-ed .ed-row').forEach(r => {
    const t = r.querySelector('input[type="time"]').value;
    const na = r.querySelector('input[type="text"]').value;
    if (t && na) items.push({ time: t, name: na, description: '', category: 'custom' });
  });
  if (!items.length) { toast('Add at least one activity', 'e'); return }
  try {
    await api('/schedules', 'POST', { name: n, items });
    closeModal(); loadAll(); toast('Created!', 's');
  } catch (e) { toast(e.message, 'e') }
}

function openAddHabit() {
  openModal('Add Habit',
    '<label>Name</label><input type="text" id="ah-n" placeholder="e.g., No sugar"><label>Icon</label><input type="text" id="ah-ic" value="✓" maxlength="4"><button class="glow-btn" onclick="addHabit()"><span>Add</span></button>'
  );
}

async function addHabit() {
  const n = $('ah-n').value.trim(), i = $('ah-ic').value || '✓';
  if (!n) { toast('Enter name', 'e'); return }
  try {
    await api('/tracking/custom-habit', 'POST', { name: n, icon: i });
    closeModal(); loadAll(); toast('Habit added!', 's');
  } catch (e) { toast(e.message, 'e') }
}

function openAddTrade() {
  openModal('Log Trade',
    `<label>Pair</label><select id="at-p"><option>XAUUSD</option><option>EURUSD</option><option>GBPUSD</option><option>USDJPY</option><option>BTCUSD</option><option>ETHUSD</option><option>OTHER</option></select>
    <label>Direction</label><select id="at-d"><option value="buy">Buy (Long)</option><option value="sell">Sell (Short)</option></select>
    <label>Entry</label><input type="number" id="at-en" step="any" placeholder="0.00">
    <label>Exit</label><input type="number" id="at-ex" step="any" placeholder="0.00">
    <label>P/L ($)</label><input type="number" id="at-pnl" step="any" placeholder="0.00">
    <label>Emotion</label><select id="at-em"><option value="">Select...</option><option>Confident</option><option>Calm</option><option>FOMO</option><option>Fearful</option><option>Greedy</option><option>Revenge</option><option>Neutral</option></select>
    <label>Notes</label><textarea id="at-nt" rows="2" placeholder="What happened..."></textarea>
    <button class="glow-btn" onclick="saveTrade()"><span>Save</span></button>`
  );
}

async function saveTrade() {
  const t = {
    date: day, pair: $('at-p').value, direction: $('at-d').value,
    entryPrice: parseFloat($('at-en').value) || null,
    exitPrice: parseFloat($('at-ex').value) || null,
    profitLoss: parseFloat($('at-pnl').value) || null,
    emotion: $('at-em').value, notes: $('at-nt').value
  };
  try {
    await api('/tracking/trading', 'POST', t);
    closeModal(); loadAll(); toast('Trade logged!', 's');
  } catch (e) { toast(e.message, 'e') }
}

// ===== STREAK HEATMAP =====
function renderHeatmap(s) {
  const today = new Date();
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let html = '<div style="font-size:11px;color:var(--tx3);margin-bottom:8px">Daily completion (last 12 weeks)</div>';
  html += '<div style="display:flex;gap:3px;flex-wrap:wrap;justify-content:center">';

  // Generate ~84 days of placeholder heatmap data from streak data
  const days = [];
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const isToday = i === 0;
    const dayStr = d.toISOString().split('T')[0];
    days.push({ date: dayStr, day: d.getDay(), label: d.getDate() === 1 ? MONTHS[d.getMonth()] : '', isToday });
  }

  days.forEach(d => {
    // Color based on whether this date is "active" in the streak
    const isActive = s.heatmap && s.heatmap[d.date];
    let color = 'var(--s4)';
    if (d.isToday && data && data.completedTasks && data.completedTasks.filter(t => t.completed).length > 0) color = 'var(--gr)';
    else if (isActive) {
      const val = Math.min(s.heatmap[d.date], 100);
      if (val >= 80) color = 'var(--gr)';
      else if (val >= 50) color = '#059669';
      else if (val >= 20) color = '#065f46';
      else color = '#022c22';
    }
    const title = `${d.date}${d.isToday ? ' (Today)' : ''}`;
    html += `<span style="width:12px;height:12px;border-radius:2px;background:${color};${d.label ? 'position:relative' : ''}" title="${title}">${d.label ? `<span style="position:absolute;top:-14px;left:0;font-size:8px;color:var(--tx4)">${d.label}</span>` : ''}</span>`;
    if (d.day === 6) html += '<br>';
  });

  html += '</div>';
  html += `<div style="display:flex;align-items:center;gap:6px;justify-content:center;margin-top:10px;font-size:10px;color:var(--tx4)">
    <span>Less</span>
    <span style="width:10px;height:10px;border-radius:2px;background:var(--s4)"></span>
    <span style="width:10px;height:10px;border-radius:2px;background:#022c22"></span>
    <span style="width:10px;height:10px;border-radius:2px;background:#065f46"></span>
    <span style="width:10px;height:10px;border-radius:2px;background:#059669"></span>
    <span style="width:10px;height:10px;border-radius:2px;background:var(--gr)"></span>
    <span>More</span>
  </div>`;
  return html;
}

function showStats() {
  api('/tracking/stats').then(s => {
    openModal('Stats',
      `<div style="text-align:center;padding:20px 0 16px">
        <div style="font-size:56px;margin-bottom:8px">🔥</div>
        <div style="font-size:44px;font-weight:900;background:linear-gradient(135deg,var(--yw),var(--rd));-webkit-background-clip:text;-webkit-text-fill-color:transparent">${s.currentStreak}</div>
        <div style="color:var(--tx2);font-size:14px">Day Streak</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px">
        <div style="text-align:center;padding:12px;background:var(--bg);border-radius:var(--rs)"><div style="font-size:22px;font-weight:800">${s.totalDays}</div><div style="font-size:10px;color:var(--tx3)">Total Days</div></div>
        <div style="text-align:center;padding:12px;background:var(--bg);border-radius:var(--rs)"><div style="font-size:22px;font-weight:800;color:var(--ac)">${s.todayCompletion}%</div><div style="font-size:10px;color:var(--tx3)">Today</div></div>
        <div style="text-align:center;padding:12px;background:var(--bg);border-radius:var(--rs)"><div style="font-size:22px;font-weight:800">${s.trading ? s.trading.totalTrades : 0}</div><div style="font-size:10px;color:var(--tx3)">Trades</div></div>
        <div style="text-align:center;padding:12px;background:var(--bg);border-radius:var(--rs)"><div style="font-size:22px;font-weight:800;color:${(s.trading ? s.trading.totalPnL : 0) >= 0 ? 'var(--gr)' : 'var(--rd)'}">$${((s.trading ? s.trading.totalPnL : 0) || 0).toFixed(0)}</div><div style="font-size:10px;color:var(--tx3)">P&L</div></div>
      </div>
      <div style="background:var(--bg);border-radius:var(--rs);padding:16px">${renderHeatmap(s)}</div>`
    );
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const p = new URLSearchParams(location.search),
    ot = p.get('token'),
    ou = p.get('user');
  if (ot && ou) {
    token = ot;
    try { usr = JSON.parse(decodeURIComponent(ou)) } catch { }
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(usr));
    history.replaceState({}, '', '/');
    enterApp();
  } else {
    const st = localStorage.getItem('token'), su = localStorage.getItem('user');
    if (st && su) { token = st; try { usr = JSON.parse(su) } catch { } enterApp() }
  }
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission() } catch { }
  refreshDate();
  updTmr();
  setupJournalAutoSave();
  setupSwipeNav();

  // Enter key submits auth form
  $('li-pass').addEventListener('keydown', e => { if (e.key === 'Enter') login() });
  $('re-pass').addEventListener('keydown', e => { if (e.key === 'Enter') register() });
});
