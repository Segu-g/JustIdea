const C = TimerCore, KEY = 'schedule-timer-state';
const $ = (id) => document.getElementById(id);
let state;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!state || !state.items) state = C.initialState();
state.settings = Object.assign({}, C.DEFAULT_SETTINGS, state.settings);
const ch = new BroadcastChannel('schedule-timer');
let disp = null, lastPhase = null, lastIdx = null;

function publish() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { alert('保存できませんでした(画像が大きすぎる可能性)'); }
  ch.postMessage({ type: 'state', state, now: Date.now() });
}
function set(s) { const idxChanged = s.idx !== state.idx; state = s; publish(); if (idxChanged) renderRows(); }
ch.onmessage = (e) => { if (e.data.type === 'hello') ch.postMessage({ type: 'state', state, now: Date.now() }); };
setInterval(() => ch.postMessage({ type: 'state', state, now: Date.now() }), 2000);

// --- 操作 ---
const act = (f) => () => set(f(state, Date.now()));
$('btnToggle').onclick = () => set(state.status === 'running' ? C.pause(state, Date.now()) : C.start(state, Date.now()));
$('btnNext').onclick = act(C.next); $('btnPrev').onclick = act(C.prev);
$('btnReset').onclick = () => set(C.reset(state));
document.addEventListener('keydown', (e) => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.code === 'Space') { e.preventDefault(); $('btnToggle').click(); }
  if (e.key === 'ArrowRight') $('btnNext').click(); if (e.key === 'ArrowLeft') $('btnPrev').click();
});

// --- 表示ウインドウ ---
$('btnOpen').onclick = async () => {
  let feat = 'popup,width=1280,height=720';
  try {
    if (window.getScreenDetails) {
      const d = await getScreenDetails();
      const o = d.screens.find((s) => s !== d.currentScreen) || d.currentScreen;
      feat = `popup,left=${o.availLeft},top=${o.availTop},width=${o.availWidth},height=${o.availHeight}`;
    }
  } catch (e) { /* 許可されなければ通常配置 */ }
  disp = window.open('display.html', 'schedule-timer-display', feat);
};

// --- ベル音 ---
let actx;
function beep(n, hz) {
  if (!$('sound').checked) return;
  actx = actx || new (window.AudioContext || window.webkitAudioContext)();
  for (let i = 0; i < n; i++) {
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.35;
    o.frequency.value = hz; o.connect(g); g.connect(actx.destination);
    g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.start(t); o.stop(t + 0.3);
  }
}

// --- 描画 ---
function tick() {
  const v = C.view(state, Date.now());
  if (!v.empty) {
    $('curTitle').textContent = `${v.idx + 1}/${v.total} ${v.item.title}`; $('curSub').textContent = v.item.presenter;
    $('curTime').textContent = v.text; $('curTime').className = 'big ' + v.phase;
    $('btnToggle').textContent = v.status === 'running' ? '一時停止 (Space)' : '開始 (Space)';
    const d = Math.round(v.drift / 1000);
    $('drift').textContent = d ? `累計 ${d > 0 ? '+' + C.fmt(d * 1000) + ' 遅れ' : C.fmt(-d * 1000) + ' 巻き'}` : '';
    if (v.status === 'running' && lastIdx === v.idx && lastPhase !== v.phase) beep(v.phase === 'bell1' ? 1 : v.phase === 'bell2' ? 2 : 3, 880);
    lastPhase = v.phase; lastIdx = v.idx;
  }
}
setInterval(tick, 100);

function renderRows() {
  const tb = $('rows'); tb.innerHTML = '';
  state.items.forEach((it, i) => {
    const tr = document.createElement('tr'); if (i === state.idx) tr.className = 'cur';
    const cell = (child) => { const td = document.createElement('td'); td.append(child); tr.append(td); return td; };
    const inp = (type, val, cb) => { const e = document.createElement('input'); e.type = type; e.value = val; if (type === 'number') { e.min = 0; e.step = 0.5; } e.onchange = () => cb(e.value); return e; };
    const btn = (t, cb) => { const b = document.createElement('button'); b.textContent = t; b.onclick = cb; return b; };
    const upd = (k, v) => { const n = JSON.parse(JSON.stringify(state)); n.items[i][k] = v; set(n); };
    const min = (k) => (v) => upd(k, Math.max(0, Math.round(parseFloat(v || 0) * 60)));
    cell(btn('▶', () => set(C.goto(state, i, Date.now()))));
    cell(inp('text', it.title, (v) => upd('title', v)));
    cell(inp('text', it.presenter, (v) => upd('presenter', v)));
    cell(inp('number', it.durationSec / 60, min('durationSec')));
    cell(inp('number', it.bell1Sec / 60, min('bell1Sec')));
    cell(inp('number', it.bell2Sec / 60, min('bell2Sec')));
    const ops = cell(btn('↑', () => move(i, -1))); ops.append(btn('↓', () => move(i, 1)), btn('✕', () => remove(i)));
    tb.append(tr);
  });
}
function move(i, d) {
  const j = i + d; if (j < 0 || j >= state.items.length) return;
  const n = JSON.parse(JSON.stringify(state)); [n.items[i], n.items[j]] = [n.items[j], n.items[i]];
  [n.actualMs[i], n.actualMs[j]] = [n.actualMs[j], n.actualMs[i]];
  if (n.idx === i) n.idx = j; else if (n.idx === j) n.idx = i;
  state = n; publish(); renderRows();
}
function remove(i) {
  if (state.items.length <= 1) return;
  const n = JSON.parse(JSON.stringify(state)); n.items.splice(i, 1); n.actualMs.splice(i, 1);
  if (n.idx > i || n.idx >= n.items.length) { n.idx = Math.max(0, n.idx - (n.idx >= n.items.length || n.idx > i ? 1 : 0)); }
  else if (n.idx === i) { n.accMs = 0; n.startedAt = Date.now(); }
  state = n; publish(); renderRows();
}
$('addRow').onclick = () => { const n = JSON.parse(JSON.stringify(state)); n.items.push(C.newItem({ title: '発表' + (n.items.length + 1) })); state = n; publish(); renderRows(); };

// --- デザイン ---
const FIELDS = [
  ['bgColor', '背景色', 'color'], ['textColor', '文字色', 'color'], ['accentColor', 'タイマー色', 'color'],
  ['warnColor', 'ベル1 色', 'color'], ['alertColor', 'ベル2 色', 'color'], ['overColor', '超過色', 'color'],
  ['font', 'フォント', 'select', [['system-ui, sans-serif', 'ゴシック(標準)'], ['"Hiragino Mincho ProN","Yu Mincho",serif', '明朝'], ['ui-monospace,Menlo,Consolas,monospace', '等幅'], ['"Arial Black",Impact,sans-serif', '太字']]],
  ['logoPos', 'ロゴ位置', 'select', [['top-right', '右上'], ['top-left', '左上'], ['bottom-right', '右下'], ['bottom-left', '左下']]],
  ['logoSize', 'ロゴの高さ(px)', 'number'],
  ['showClock', '現在時刻を表示', 'check'], ['showNext', '次の項目を表示', 'check'], ['showSchedule', 'スケジュール一覧を表示', 'check'],
  ['bgImage', '背景画像', 'file'], ['logo', 'ロゴ画像', 'file'],
];
function setSetting(k, v) { const n = JSON.parse(JSON.stringify(state)); n.settings[k] = v; state = n; publish(); }
function readImage(file, max) {
  return new Promise((res) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85));
    };
    img.src = url;
  });
}
FIELDS.forEach(([k, label, type, opts]) => {
  const l = document.createElement('label'); l.append(label); let e;
  if (type === 'select') { e = document.createElement('select'); opts.forEach(([v, t]) => e.append(new Option(t, v))); e.value = state.settings[k]; e.onchange = () => setSetting(k, e.value); }
  else if (type === 'check') { e = document.createElement('input'); e.type = 'checkbox'; e.checked = state.settings[k]; e.onchange = () => setSetting(k, e.checked); }
  else if (type === 'file') { e = document.createElement('input'); e.type = 'file'; e.accept = 'image/*'; e.onchange = async () => { if (e.files[0]) setSetting(k, await readImage(e.files[0], k === 'bgImage' ? 1920 : 600)); }; }
  else { e = document.createElement('input'); e.type = type; e.value = state.settings[k]; e.oninput = () => setSetting(k, type === 'number' ? +e.value : e.value); }
  l.append(e); $('design').append(l);
});
$('clearBg').onclick = () => setSetting('bgImage', ''); $('clearLogo').onclick = () => setSetting('logo', '');

// --- データ ---
$('exportBtn').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  a.download = 'schedule-timer.json'; a.click();
};
$('importBtn').onclick = (e) => { e.preventDefault(); $('importFile').click(); };
$('importFile').onchange = async () => {
  try { const s = JSON.parse(await $('importFile').files[0].text()); if (!Array.isArray(s.items) || !s.items.length) throw 0;
    s.settings = Object.assign({}, C.DEFAULT_SETTINGS, s.settings); s.idx = 0; s.status = 'idle'; s.accMs = 0; s.actualMs = []; state = s; publish(); location.reload();
  } catch (e) { alert('読み込めませんでした'); }
};
$('allReset').onclick = () => { if (confirm('初期状態に戻しますか?')) { state = C.initialState(); publish(); location.reload(); } };

renderRows(); publish();
