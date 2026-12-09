const C = TimerCore;
let state = null, offset = 0; // offset: コントロール側時計との差
const ch = new BroadcastChannel('schedule-timer');
const $ = (id) => document.getElementById(id);
ch.onmessage = (e) => { if (e.data.type === 'state') { state = e.data.state; offset = e.data.now - Date.now(); applySettings(); } };
ch.postMessage({ type: 'hello' });
try { const s = JSON.parse(localStorage.getItem('schedule-timer-state')); if (s) { state = s; applySettings(); } } catch (e) {}

function applySettings() {
  const st = state.settings, r = document.documentElement.style;
  r.setProperty('--bg', st.bgColor); r.setProperty('--fg', st.textColor); r.setProperty('--accent', st.accentColor);
  r.setProperty('--warn', st.warnColor); r.setProperty('--alert', st.alertColor); r.setProperty('--over', st.overColor);
  document.body.style.fontFamily = st.font;
  document.body.style.backgroundImage = st.bgImage ? `url("${st.bgImage}")` : 'none';
  const logo = $('logo'); logo.hidden = !st.logo; logo.src = st.logo || '';
  logo.style.height = st.logoSize + 'px';
  logo.className = st.logoPos;
  $('clock').hidden = !st.showClock; $('next').hidden = !st.showNext; $('schedule').hidden = !st.showSchedule;
  const list = $('schedule'); list.innerHTML = '';
  state.items.forEach((it, i) => {
    const li = document.createElement('li');
    li.textContent = `${i + 1}. ${it.title}${it.presenter ? ' / ' + it.presenter : ''}  ${C.fmt(it.durationSec * 1000)}`;
    if (i === state.idx) li.className = 'cur'; else if (i < state.idx) li.className = 'done';
    list.appendChild(li);
  });
}
const hm = (t) => new Date(t).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
function tick() {
  requestAnimationFrame(tick);
  $('clock').textContent = new Date().toLocaleTimeString('ja-JP');
  if (!state) return;
  const v = C.view(state, Date.now() + offset);
  if (v.empty) { $('time').textContent = '--:--'; return; }
  document.body.dataset.phase = v.phase; document.body.dataset.status = v.status;
  $('title').textContent = v.item.title; $('presenter').textContent = v.item.presenter;
  $('time').textContent = v.text;
  $('bar').style.width = (v.progress * 100) + '%';
  $('count').textContent = `${v.idx + 1} / ${v.total}`;
  $('next').textContent = v.next ? `次: ${v.next.title}${v.next.presenter ? ' / ' + v.next.presenter : ''}` : '次: なし(最後)';
  const d = Math.round(v.drift / 1000);
  $('drift').textContent = d === 0 ? '' : (d > 0 ? `累計 +${C.fmt(d * 1000)} 遅れ` : `累計 ${C.fmt(-d * 1000)} 巻き`);
  $('end').textContent = '終了見込 ' + hm(v.endsAt);
}
tick();
function toggleFs() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }
document.addEventListener('keydown', (e) => { if (e.key === 'f' || e.key === 'F') toggleFs(); });
document.addEventListener('dblclick', toggleFs);
document.addEventListener('click', () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); }, { once: true });
document.addEventListener('fullscreenchange', () => { $('hint').hidden = !!document.fullscreenElement; });
