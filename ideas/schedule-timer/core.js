// タイマーの状態遷移と表示用の計算。DOM に依存しない純粋関数だけを置く。
(function (root) {
  const DEFAULT_SETTINGS = {
    bgColor: '#101820', textColor: '#ffffff', accentColor: '#4cc9f0',
    warnColor: '#f9c74f', alertColor: '#f8961e', overColor: '#f94144',
    bgImage: '', logo: '', logoPos: 'top-right', logoSize: 120,
    font: 'system-ui, sans-serif', showClock: true, showNext: true, showSchedule: true,
  };

  function newItem(o) {
    return Object.assign({ title: '発表', presenter: '', durationSec: 600, bell1Sec: 120, bell2Sec: 60 }, o || {});
  }

  function initialState() {
    return {
      items: [newItem({ title: '発表1', presenter: 'A さん' }), newItem({ title: '発表2', presenter: 'B さん' })],
      idx: 0, status: 'idle', startedAt: 0, accMs: 0, actualMs: [],
      settings: Object.assign({}, DEFAULT_SETTINGS),
    };
  }

  const clone = (s) => JSON.parse(JSON.stringify(s));

  function elapsedMs(s, now) {
    return s.accMs + (s.status === 'running' ? Math.max(0, now - s.startedAt) : 0);
  }

  function start(s, now) { if (s.status === 'running' || !s.items.length) return s; const n = clone(s); n.status = 'running'; n.startedAt = now; return n; }
  function pause(s, now) { if (s.status !== 'running') return s; const n = clone(s); n.accMs = elapsedMs(s, now); n.status = 'paused'; return n; }
  function reset(s) { const n = clone(s); n.status = 'idle'; n.accMs = 0; n.startedAt = 0; n.actualMs[n.idx] = undefined; return n; }
  // 次へ: 現在の実績を記録し、実行中なら次の項目をそのまま走らせる
  function goto(s, i, now) {
    if (i < 0 || i >= s.items.length || i === s.idx) return s;
    const n = clone(s);
    if (elapsedMs(s, now) > 0) n.actualMs[s.idx] = elapsedMs(s, now);
    n.idx = i; n.accMs = 0; n.startedAt = now;
    return n;
  }
  const next = (s, now) => goto(s, s.idx + 1, now);
  const prev = (s, now) => goto(s, s.idx - 1, now);

  function fmt(ms) {
    const neg = ms < 0; const t = Math.floor(Math.abs(ms) / 1000);
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
    const p = (x) => String(x).padStart(2, '0');
    return (neg ? '+' : '') + (h ? h + ':' + p(m) : m) + ':' + p(sec);
  }

  // 超過は「0 を過ぎた瞬間から +」。remaining は切り上げ秒で扱い、0:00 ちょうどで over に入る
  function view(s, now) {
    const it = s.items[s.idx];
    if (!it) return { empty: true };
    const el = elapsedMs(s, now);
    const remaining = it.durationSec * 1000 - el;
    let phase = 'normal';
    if (remaining <= 0) phase = 'over';
    else if (it.bell2Sec > 0 && remaining <= it.bell2Sec * 1000) phase = 'bell2';
    else if (it.bell1Sec > 0 && remaining <= it.bell1Sec * 1000) phase = 'bell1';
    // 完了済みの超過/余りの累計 + 現在項目
    let drift = 0;
    for (let i = 0; i < s.idx; i++) if (s.actualMs[i] != null) drift += s.actualMs[i] - s.items[i].durationSec * 1000;
    const curDrift = Math.max(0, -remaining);
    const restSec = s.items.slice(s.idx + 1).reduce((a, x) => a + x.durationSec, 0);
    const endsAt = now + Math.max(0, remaining) + restSec * 1000;
    return {
      item: it, idx: s.idx, total: s.items.length, status: s.status, elapsed: el, remaining, phase,
      text: remaining <= 0 ? '+' + fmt(-remaining) : fmt(Math.ceil(remaining / 1000) * 1000),
      progress: Math.min(1, el / (it.durationSec * 1000)),
      next: s.items[s.idx + 1] || null, drift: drift + curDrift, endsAt,
    };
  }

  const api = { DEFAULT_SETTINGS, newItem, initialState, elapsedMs, start, pause, reset, goto, next, prev, fmt, view };
  if (typeof module !== 'undefined') module.exports = api; else root.TimerCore = api;
})(typeof self !== 'undefined' ? self : this);
