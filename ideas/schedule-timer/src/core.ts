// 状態遷移と時刻計算。DOM に依存しない純粋関数だけを置く。
import type { Bell, Doc, Item, Kind, Run, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  bgColor: '#101820', textColor: '#ffffff', accentColor: '#4cc9f0',
  warnColor: '#f9c74f', alertColor: '#f8961e', overColor: '#f94144',
  bgImage: '', logo: '', logoPos: 'top-right', logoSize: 120,
  font: 'system-ui, sans-serif', showClock: true, showNext: true, showSchedule: true,
};

let seq = 0;
export const newId = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5);

const KIND_DEFAULT: Record<Kind, { title: string; sec: number; bells: Bell[] }> = {
  talk: { title: '発表', sec: 600, bells: [{ atSec: 120, count: 1 }, { atSec: 0, count: 3 }] },
  qa: { title: '質疑応答', sec: 300, bells: [{ atSec: 0, count: 2 }] },
  break: { title: '休憩', sec: 600, bells: [] },
  prep: { title: '準備', sec: 120, bells: [] },
  other: { title: '項目', sec: 300, bells: [] },
};
export function newItem(kind: Kind = 'talk', o: Partial<Item> = {}): Item {
  const d = KIND_DEFAULT[kind];
  return { id: newId(), kind, title: d.title, note: '', durationSec: d.sec, anchor: '', bells: d.bells.map((b) => ({ ...b })), ...o };
}

export function initialDoc(): Doc {
  return {
    version: 1, name: '新しいスケジュール', startAt: '09:00',
    items: [
      newItem('talk', { title: '発表1', note: 'A さん' }),
      newItem('qa', { title: '質疑応答' }),
      newItem('prep', { title: '入れ替え', durationSec: 60 }),
      newItem('talk', { title: '発表2', note: 'B さん' }),
      newItem('qa', { title: '質疑応答' }),
      newItem('break', { title: '休憩', durationSec: 600 }),
    ],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export const initialRun = (): Run => ({ status: 'idle', currentId: null, itemStart: 0, startedAt: 0, accMs: 0, actual: {} });

// ---------- 時刻ユーティリティ ----------
/** "HH:MM" を now と同じ日の時刻(ms)にする。不正なら null。 */
export function clockToMs(hhmm: string, now: number): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  if (h > 23 || mi > 59) return null;
  const d = new Date(now); d.setHours(h, mi, 0, 0);
  return d.getTime();
}
const p2 = (x: number) => String(x).padStart(2, '0');
export const fmtClock = (t: number) => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
export const fmtClockSec = (t: number) => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`; };
/** 残り/経過の表示。負は呼び出し側で '+' を付ける。 */
export function fmt(ms: number): string {
  const t = Math.floor(Math.abs(ms) / 1000);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return (h ? `${h}:${p2(m)}` : `${m}`) + `:${p2(s)}`;
}
/** 差分(ms)を "+3分" "-1分30秒" のように */
export function fmtDelta(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s === 0) return '定刻';
  const a = Math.abs(s), m = Math.floor(a / 60), r = a % 60;
  return (s > 0 ? '+' : '-') + (m ? `${m}分` : '') + (r ? `${r}秒` : '');
}

// ---------- 進行 ----------
export function itemIndex(doc: Doc, run: Run): number {
  const i = doc.items.findIndex((x) => x.id === run.currentId);
  return i >= 0 ? i : 0;
}
export const elapsedMs = (run: Run, now: number) =>
  run.accMs + (run.status === 'running' ? Math.max(0, now - run.startedAt) : 0);

export function start(doc: Doc, run: Run, now: number): Run {
  if (run.status === 'running' || !doc.items.length) return run;
  return { ...run, status: 'running', currentId: doc.items[itemIndex(doc, run)].id, startedAt: now, itemStart: run.itemStart || now };
}
export function pause(run: Run, now: number): Run {
  if (run.status !== 'running') return run;
  return { ...run, status: 'paused', accMs: elapsedMs(run, now) };
}
export const toggle = (doc: Doc, run: Run, now: number) => (run.status === 'running' ? pause(run, now) : start(doc, run, now));

/** 項目 i へ移動。いまの項目に経過があれば実績に残す。実行中なら移動先をそのまま走らせる。 */
export function goto(doc: Doc, run: Run, i: number, now: number): Run {
  if (i < 0 || i >= doc.items.length) return run;
  const cur = itemIndex(doc, run);
  if (i === cur && run.currentId) return run;
  const actual = { ...run.actual };
  const el = elapsedMs(run, now);
  const curItem = doc.items[cur];
  if (curItem && el > 0) actual[curItem.id] = { start: run.itemStart || now, ms: el };
  delete actual[doc.items[i].id];
  const running = run.status === 'running';
  return { ...run, currentId: doc.items[i].id, actual, accMs: 0, startedAt: running ? now : 0, itemStart: running ? now : 0 };
}
export const next = (doc: Doc, run: Run, now: number) => goto(doc, run, itemIndex(doc, run) + 1, now);
export const prev = (doc: Doc, run: Run, now: number) => goto(doc, run, itemIndex(doc, run) - 1, now);
/** 現在項目の計測だけをやり直す */
export const resetItem = (run: Run): Run => ({ ...run, status: 'idle', accMs: 0, startedAt: 0, itemStart: 0 });
export const resetAll = (): Run => initialRun();

// ---------- 表示用の計算 ----------
export type Phase = 'normal' | 'warn' | 'alert' | 'over';
export interface View {
  item: Item; idx: number; total: number; status: Run['status'];
  elapsed: number; remaining: number; phase: Phase; text: string; progress: number; next: Item | null;
}
export function view(doc: Doc, run: Run, now: number): View | null {
  if (!doc.items.length) return null;
  const idx = itemIndex(doc, run), item = doc.items[idx];
  const elapsed = elapsedMs(run, now), remaining = item.durationSec * 1000 - elapsed;
  const passed = item.bells.filter((b) => b.atSec > 0 && remaining <= b.atSec * 1000).length;
  const phase: Phase = remaining <= 0 ? 'over' : passed === 0 ? 'normal' : passed === 1 ? 'warn' : 'alert';
  return {
    item, idx, total: doc.items.length, status: run.status, elapsed, remaining, phase,
    text: remaining <= 0 ? '+' + fmt(-remaining) : fmt(Math.ceil(remaining / 1000) * 1000),
    progress: item.durationSec ? Math.min(1, elapsed / (item.durationSec * 1000)) : 1,
    next: doc.items[idx + 1] ?? null,
  };
}

/** 前回 prev から今回 cur の間に通過したベルの鳴動回数(なければ 0) */
export function ringsBetween(item: Item, prevRemaining: number, curRemaining: number): number {
  let n = 0;
  for (const b of item.bells) {
    const at = b.atSec * 1000;
    if (prevRemaining > at && curRemaining <= at) n = Math.max(n, b.count);
  }
  return n;
}

// ---------- タイムテーブル(時刻ベース) ----------
export type RowState = 'done' | 'skipped' | 'current' | 'upcoming';
export interface Row {
  item: Item; state: RowState;
  planStart: number; planEnd: number;   // 予定
  start: number; end: number;           // 実績 or 見込み
  delay: number;                        // end - planEnd
  conflict: boolean;                    // 開始固定が直前の終了より早い(予定が重なる)
  waiting: boolean;                     // 開始固定まで待つ(見込みの開始が固定時刻に引き上げられた)
}
export function timetable(doc: Doc, run: Run, now: number): Row[] {
  const base = clockToMs(doc.startAt, now) ?? now;
  const cur = itemIndex(doc, run);
  const rows: Row[] = [];
  let planCursor = base;
  let projCursor = now;
  doc.items.forEach((item, i) => {
    const anchor = item.anchor ? clockToMs(item.anchor, now) : null;
    const planStart = anchor ?? planCursor;
    const planEnd = planStart + item.durationSec * 1000;
    const conflict = anchor !== null && anchor < planCursor;
    planCursor = planEnd;

    let state: RowState, start: number, end: number, waiting = false;
    if (i < cur) {
      const a = run.actual[item.id];
      if (a) { state = 'done'; start = a.start; end = a.start + a.ms; projCursor = Math.max(projCursor, end); }
      else { state = 'skipped'; start = end = projCursor; }
    } else if (i === cur) {
      state = 'current';
      const el = elapsedMs(run, now);
      start = run.itemStart || now;
      end = now + Math.max(0, item.durationSec * 1000 - el);
      if (!run.itemStart) end = now + item.durationSec * 1000;
      projCursor = end;
    } else {
      state = 'upcoming';
      start = projCursor;
      if (anchor !== null && anchor > start) { start = anchor; waiting = true; }
      end = start + item.durationSec * 1000;
      projCursor = end;
    }
    rows.push({ item, state, planStart, planEnd, start, end, delay: end - planEnd, conflict, waiting });
  });
  return rows;
}
