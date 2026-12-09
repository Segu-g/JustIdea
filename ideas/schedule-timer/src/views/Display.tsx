import { useEffect, useState } from 'react';
import * as C from '../core';
import { useStore } from '../store';
import { useNow } from '../hooks';
import { KIND_LABEL } from '../types';

export function Display() {
  const { doc, run } = useStore();
  const now = useNow(100);
  const [fs, setFs] = useState(!!document.fullscreenElement);
  const s = doc.settings;
  const toggleFs = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().catch(() => {}); };
  useEffect(() => {
    const onFs = () => setFs(!!document.fullscreenElement);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'f' || e.key === 'F') toggleFs(); };
    // 最初のクリックでフルスクリーン(ユーザー操作が必須)。以後はダブルクリック / F で切替
    const first = () => { if (!document.fullscreenElement) toggleFs(); };
    document.addEventListener('fullscreenchange', onFs); document.addEventListener('keydown', onKey);
    document.addEventListener('click', first, { once: true }); document.addEventListener('dblclick', toggleFs);
    return () => { document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('keydown', onKey); document.removeEventListener('dblclick', toggleFs); document.removeEventListener('click', first); };
  }, []);

  const v = C.view(doc, run, now);
  const rows = C.timetable(doc, run, now);
  const style = {
    '--bg': s.bgColor, '--fg': s.textColor, '--accent': s.accentColor, '--warn': s.warnColor, '--alert': s.alertColor, '--over': s.overColor,
    fontFamily: s.font, backgroundImage: s.bgImage ? `url("${s.bgImage}")` : 'none',
  } as React.CSSProperties;
  const nextRow = v ? rows[v.idx + 1] : undefined;
  const cur = v ? rows[v.idx] : undefined;
  return (
    <div className={`display phase-${v?.phase ?? 'normal'}${s.showSchedule ? ' with-list' : ''}`} data-status={v?.status} style={style}>
      {s.logo && <img id="logo" className={s.logoPos} src={s.logo} alt="" style={{ height: s.logoSize }} />}
      {s.showClock && <div className="clock">{C.fmtClockSec(now)}</div>}
      {!v ? <div className="time">--:--</div> : (
        <>
          <div className="kind">{KIND_LABEL[v.item.kind]} · {v.idx + 1} / {v.total}</div>
          <h1 className="title">{v.item.title}</h1>
          <div className="note">{v.item.note}</div>
          <div className="time">{v.text}</div>
          <div className="progress"><div style={{ width: `${v.progress * 100}%` }} /></div>
          <div className="meta">
            {cur && <span>終了見込 {C.fmtClock(cur.end)}{cur.delay > 30000 ? `(予定より${C.fmtDelta(cur.delay)})` : ''}</span>}
          </div>
          {s.showNext && <div className="next">次: {v.next ? <>{v.next.title}{v.next.note && ` / ${v.next.note}`}{nextRow && <> — {C.fmtClock(nextRow.start)} 開始見込</>}</> : 'なし(最後)'}</div>}
          {s.showSchedule && (
            <ol className="list">
              {rows.map((r) => (
                <li key={r.item.id} className={r.state}>
                  <span className="t">{C.fmtClock(r.state === 'upcoming' || r.state === 'current' ? r.start : r.planStart)}</span>
                  {r.item.title}{r.item.note && ` / ${r.item.note}`}<span className="d">{C.fmt(r.item.durationSec * 1000)}</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      {!fs && <div className="fs-hint">クリックでフルスクリーン(F / ダブルクリックで切替)</div>}
    </div>
  );
}
