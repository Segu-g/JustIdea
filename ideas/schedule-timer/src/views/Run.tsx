import { useEffect, useRef, useState } from 'react';
import * as C from '../core';
import { setRun, useStore } from '../store';
import { useNow } from '../hooks';
import { beep } from '../sound';
import { openWindow } from '../windows';
import { KIND_LABEL } from '../types';

export function Run() {
  const { doc, run, saveError } = useStore();
  const now = useNow(100);
  const [sound, setSound] = useState(true);
  const v = C.view(doc, run, now);
  const rows = C.timetable(doc, run, now);
  const last = useRef<{ id: string; rem: number } | null>(null);

  // ベル: 実行中に残り時間がしきい値を跨いだ瞬間だけ鳴らす
  useEffect(() => {
    if (!v) return;
    const p = last.current;
    if (run.status === 'running' && p && p.id === v.item.id && sound) {
      const n = C.ringsBetween(v.item, p.rem, v.remaining);
      if (n) beep(n);
    }
    last.current = { id: v.item.id, rem: v.remaining };
  });

  const act = (f: (n: number) => ReturnType<typeof C.start>) => setRun(f(Date.now()));
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,select,textarea,button')) return;
      if (e.code === 'Space') { e.preventDefault(); setRun(C.toggle(doc, run, Date.now())); }
      if (e.key === 'ArrowRight') setRun(C.next(doc, run, Date.now()));
      if (e.key === 'ArrowLeft') setRun(C.prev(doc, run, Date.now()));
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  });

  if (!v) return <main className="run"><p>項目がありません。</p><button onClick={() => openWindow('setup')}>設定を開く</button></main>;
  const lastDelay = rows[rows.length - 1].delay;
  return (
    <main className="run">
      <header className="bar">
        <strong>{doc.name}</strong>
        <span className="grow" />
        <button onClick={() => openWindow('display')}>表示ウインドウを開く</button>
        <button onClick={() => openWindow('setup')}>設定を開く</button>
      </header>
      {saveError && <p className="warn">ブラウザへ保存できていません(画像が大きすぎる等)。設定画面から JSON を書き出してください。</p>}

      <section className={`now phase-${v.phase}`}>
        <div className="kind">{v.idx + 1}/{v.total} · {KIND_LABEL[v.item.kind]}</div>
        <div className="title">{v.item.title}{v.item.note && <small> / {v.item.note}</small>}</div>
        <div className="time">{v.text}</div>
        <div className="ctrl">
          <button className="primary" onClick={() => act((n) => C.toggle(doc, run, n))}>{run.status === 'running' ? '一時停止' : '開始'}</button>
          <button onClick={() => act((n) => C.next(doc, run, n))}>次へ</button>
          <button onClick={() => act((n) => C.prev(doc, run, n))}>前へ</button>
          <button onClick={() => setRun(C.resetItem(run))}>この項目をやり直す</button>
          <label><input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} />ベル音</label>
        </div>
        <div className="sum">現在 {C.fmtClockSec(now)} · 終了見込 {C.fmtClock(rows[rows.length - 1].end)}(予定比 {C.fmtDelta(lastDelay)})</div>
      </section>

      <table className="tt">
        <thead><tr><th /><th>種別</th><th>内容</th><th>予定</th><th>実績 / 見込み</th><th>予定比</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.item.id} className={`row-${r.state}`} onClick={() => act((n) => C.goto(doc, run, i, n))} title="クリックでこの項目へ移動">
              <td>{r.state === 'current' ? '▶' : r.state === 'done' ? '✓' : r.state === 'skipped' ? '–' : ''}</td>
              <td>{KIND_LABEL[r.item.kind]}</td>
              <td>{r.item.title}{r.item.note && <small> / {r.item.note}</small>}</td>
              <td>{C.fmtClock(r.planStart)}–{C.fmtClock(r.planEnd)}{r.item.anchor && ' 📌'}{r.conflict && <span className="warn"> 重なり</span>}</td>
              <td>{r.state === 'skipped' ? '飛ばした' : <>{C.fmtClock(r.start)}–{C.fmtClock(r.end)}{r.waiting && ' (固定時刻待ち)'}</>}</td>
              <td className={r.delay > 30000 ? 'late' : r.delay < -30000 ? 'early' : ''}>{r.state === 'skipped' ? '' : C.fmtDelta(r.delay)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">Space: 開始/一時停止 · ←→: 前後の項目 · 行をクリック: その項目へ移動。並べ替え・時間変更は設定ウインドウで(この画面にも即時反映)。</p>
    </main>
  );
}
