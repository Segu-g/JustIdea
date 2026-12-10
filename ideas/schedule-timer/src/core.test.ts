import { describe, expect, it } from 'vitest';
import * as C from './core';
import { sanitizeDoc } from './validate';
import type { Doc } from './types';

const T0 = new Date(2026, 0, 5, 9, 0, 0).getTime();
const mk = (): Doc => ({
  ...C.initialDoc(), startAt: '09:00',
  items: [
    C.newItem('talk', { id: 'a', durationSec: 100, bells: [{ atSec: 30, count: 1 }, { atSec: 10, count: 2 }] }),
    C.newItem('qa', { id: 'b', durationSec: 60, bells: [] }),
    C.newItem('break', { id: 'c', durationSec: 300, anchor: '09:30', bells: [] }),
    C.newItem('talk', { id: 'd', durationSec: 120, bells: [] }),
  ],
});

describe('進行', () => {
  it('開始・一時停止・再開', () => {
    const d = mk(); let r = C.start(d, C.initialRun(), T0);
    expect(C.view(d, r, T0 + 1000)!.text).toBe('1:39');
    r = C.pause(r, T0 + 20000);
    expect(C.view(d, r, T0 + 999999)!.text).toBe('1:20');
    r = C.start(d, r, T0 + 30000);
    expect(C.view(d, r, T0 + 40000)!.text).toBe('1:10');
  });
  it('ベル段階と超過', () => {
    const d = mk(); const r = C.start(d, C.initialRun(), T0);
    const ph = (s: number) => C.view(d, r, T0 + s * 1000)!.phase;
    expect([ph(69), ph(70), ph(90), ph(100)]).toEqual(['normal', 'warn', 'alert', 'over']);
    expect(C.view(d, r, T0 + 125000)!.text).toBe('+0:25');
  });
  it('ベルは任意個数で、通過した瞬間だけ回数を返す', () => {
    const it = mk().items[0];
    expect(C.ringsBetween(it, 31000, 29000)).toBe(1);
    expect(C.ringsBetween(it, 11000, 9000)).toBe(2);
    expect(C.ringsBetween(it, 50000, 49000)).toBe(0);
    expect(C.ringsBetween({ ...it, bells: [] }, 100000, -5000)).toBe(0);
  });
  it('次へで実績が残り、実行中なら次がそのまま走る', () => {
    const d = mk(); let r = C.start(d, C.initialRun(), T0);
    r = C.next(d, r, T0 + 125000);
    expect(r.currentId).toBe('b'); expect(r.actual.a).toEqual({ start: T0, ms: 125000 });
    expect(r.status).toBe('running'); expect(C.view(d, r, T0 + 126000)!.text).toBe('0:59');
  });
  it('範囲外は何もしない', () => {
    const d = mk(); const r = C.initialRun();
    expect(C.prev(d, r, T0)).toBe(r);
    expect(C.goto(d, r, 9, T0)).toBe(r);
  });
});

describe('タイムテーブル', () => {
  it('予定: 連続し、開始固定で上書き、重なりは conflict', () => {
    const d = mk(); const t = C.timetable(d, C.initialRun(), T0);
    expect(t.map((r) => C.fmtClock(r.planStart))).toEqual(['09:00', '09:01', '09:30', '09:35']);
    expect(C.fmtClock(t[0].planEnd)).toBe('09:01');
    expect(t[2].conflict).toBe(false);
    d.items[2].anchor = '09:02'; // 直前の終了(09:02:40)より早い
    expect(C.timetable(d, C.initialRun(), T0)[2].conflict).toBe(true);
  });
  it('見込み: 遅れが後続に伝わり、開始固定まで待つ', () => {
    const d = mk(); let r = C.start(d, C.initialRun(), T0);
    // a が 100 秒の予定のところ 130 秒かかって次へ
    r = C.next(d, r, T0 + 130000);
    const t = C.timetable(d, r, T0 + 130000);
    expect(t[0].state).toBe('done'); expect(t[0].delay).toBe(30000);
    expect(t[1].state).toBe('current'); expect(t[1].delay).toBe(30000);
    expect(t[2].waiting).toBe(true);           // 09:30 固定まで待つ
    expect(t[2].delay).toBe(0);                // 固定時刻に開始するので遅れなし
    expect(t[3].start).toBe(t[2].end);
  });
  it('固定時刻を過ぎたら遅れとして残る', () => {
    const d = mk(); let r = C.start(d, C.initialRun(), T0);
    const late = T0 + 31 * 60000;               // 09:31 時点でまだ a
    const t = C.timetable(d, r, late);
    expect(t[2].waiting).toBe(false); expect(t[2].delay).toBeGreaterThan(0);
  });
  it('飛ばした項目は skipped', () => {
    const d = mk(); const r = C.goto(d, C.initialRun(), 2, T0);
    expect(C.timetable(d, r, T0).map((x) => x.state)).toEqual(['skipped', 'skipped', 'current', 'upcoming']);
  });
});

describe('インポートの検証', () => {
  it('不正な形は null、範囲外は丸め、XSS 的な画像 URL は捨てる', () => {
    expect(sanitizeDoc(null)).toBeNull(); expect(sanitizeDoc({ items: [] })).toBeNull(); expect(sanitizeDoc({ items: 'x' })).toBeNull();
    const d = sanitizeDoc({ items: [{ id: 'x', title: '<img onerror=1>', durationSec: -5, anchor: '99:99', bells: [{ atSec: 5, count: 99 }] }, { id: 'x' }],
      settings: { bgImage: 'javascript:alert(1)', logo: 'data:image/png;base64,AAAA', bgColor: 'red);x' } })!;
    expect(d.items[0].title).toBe('<img onerror=1>'); // 文字列のまま保持(描画側で React がエスケープ)
    expect(d.items[0].durationSec).toBe(0); expect(d.items[0].anchor).toBe(''); expect(d.items[0].bells[0].count).toBe(5);
    expect(d.items[0].id).not.toBe(d.items[1].id);
    expect(d.settings.bgImage).toBe(''); expect(d.settings.logo).toContain('data:image/png'); expect(d.settings.bgColor).toBe('#101820');
  });
  it('既定のドキュメントはそのまま通る', () => {
    const d = C.initialDoc(); expect(sanitizeDoc(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });
});
