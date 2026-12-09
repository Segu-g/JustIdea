import { useRef, useState } from 'react';
import * as C from '../core';
import { setDoc, setRun, useStore } from '../store';
import { sanitizeDoc } from '../validate';
import { KIND_LABEL, type Bell, type Doc, type Item, type Kind, type Settings } from '../types';

function Dur({ sec, onChange, label }: { sec: number; onChange: (s: number) => void; label: string }) {
  return (
    <span className="dur" aria-label={label}>
      <input type="number" min={0} value={Math.floor(sec / 60)} onChange={(e) => onChange(Math.max(0, +e.target.value) * 60 + (sec % 60))} />分
      <input type="number" min={0} max={59} value={sec % 60} onChange={(e) => onChange(Math.floor(sec / 60) * 60 + Math.min(59, Math.max(0, +e.target.value)))} />秒
    </span>
  );
}

function ItemCard({ it, i, n, doc, plan }: { it: Item; i: number; n: number; doc: Doc; plan: string }) {
  const upd = (p: Partial<Item>) => setDoc({ ...doc, items: doc.items.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  const move = (d: number) => { const j = i + d; if (j < 0 || j >= n) return; const a = [...doc.items]; [a[i], a[j]] = [a[j], a[i]]; setDoc({ ...doc, items: a }); };
  const setBell = (k: number, p: Partial<Bell>) => upd({ bells: it.bells.map((b, m) => (m === k ? { ...b, ...p } : b)) });
  return (
    <li className="card">
      <div className="line">
        <span className="plan">{plan}</span>
        <select value={it.kind} aria-label="種別" onChange={(e) => upd({ kind: e.target.value as Kind })}>
          {(Object.keys(KIND_LABEL) as Kind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
        </select>
        <input className="grow" value={it.title} aria-label="タイトル" placeholder="タイトル" onChange={(e) => upd({ title: e.target.value })} />
        <input className="grow" value={it.note} aria-label="発表者・補足" placeholder="発表者・補足" onChange={(e) => upd({ note: e.target.value })} />
      </div>
      <div className="line">
        <label>時間 <Dur sec={it.durationSec} label="時間" onChange={(s) => upd({ durationSec: s })} /></label>
        <label>開始固定 <input type="time" value={it.anchor} aria-label="開始固定" onChange={(e) => upd({ anchor: e.target.value })} /></label>
        <span className="grow" />
        <button onClick={() => move(-1)} disabled={i === 0} aria-label="上へ">↑</button>
        <button onClick={() => move(1)} disabled={i === n - 1} aria-label="下へ">↓</button>
        <button onClick={() => { const a = [...doc.items]; a.splice(i + 1, 0, { ...structuredClone(it), id: C.newId() }); setDoc({ ...doc, items: a }); }}>複製</button>
        <button className="danger" disabled={n <= 1} onClick={() => setDoc({ ...doc, items: doc.items.filter((_, k) => k !== i) })}>削除</button>
      </div>
      <div className="line bells">
        <span>ベル:</span>
        {it.bells.length === 0 && <em>なし</em>}
        {it.bells.map((b, k) => (
          <span key={k} className="bell">
            残り <Dur sec={b.atSec} label="ベルのタイミング" onChange={(s) => setBell(k, { atSec: s })} />
            <input type="number" min={1} max={5} value={b.count} aria-label="ベルの回数" onChange={(e) => setBell(k, { count: Math.min(5, Math.max(1, +e.target.value)) })} />回
            <button aria-label="ベルを削除" onClick={() => upd({ bells: it.bells.filter((_, m) => m !== k) })}>✕</button>
          </span>
        ))}
        <button onClick={() => upd({ bells: [...it.bells, { atSec: 60, count: 1 }] })}>＋ベル</button>
        <small>(残り 0 = 終了時)</small>
      </div>
    </li>
  );
}

function readImage(file: File, max: number): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85));
    };
    img.onerror = () => rej(new Error('画像を読めません'));
    img.src = url;
  });
}

const COLORS: [keyof Settings, string][] = [['bgColor', '背景色'], ['textColor', '文字色'], ['accentColor', 'タイマー色'], ['warnColor', '1つ目のベル後'], ['alertColor', '2つ目以降のベル後'], ['overColor', '超過']];
const FONTS: [string, string][] = [['system-ui, sans-serif', 'ゴシック(標準)'], ['"Hiragino Mincho ProN","Yu Mincho",serif', '明朝'], ['ui-monospace,Menlo,Consolas,monospace', '等幅'], ['"Arial Black",Impact,sans-serif', '太字']];

export function Setup() {
  const { doc, run, saveError } = useStore();
  const [msg, setMsg] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const rows = C.timetable(doc, C.initialRun(), Date.now());
  const s = doc.settings;
  const setS = (p: Partial<Settings>) => setDoc({ ...doc, settings: { ...s, ...p } });
  const add = (k: Kind) => setDoc({ ...doc, items: [...doc.items, C.newItem(k)] });
  const img = async (key: 'bgImage' | 'logo', f?: File) => {
    if (!f) return;
    try { setS({ [key]: await readImage(f, key === 'bgImage' ? 1920 : 600) } as Partial<Settings>); } catch (e) { setMsg((e as Error).message); }
  };
  const exportJson = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }));
    a.download = `${doc.name || 'schedule'}.json`; a.click(); URL.revokeObjectURL(a.href);
  };
  const importJson = async (f?: File) => {
    if (!f) return;
    try {
      const d = sanitizeDoc(JSON.parse(await f.text()));
      if (!d) throw new Error();
      setDoc(d); setRun(C.resetAll()); setMsg('読み込みました(進行状況はリセットしました)');
    } catch { setMsg('読み込めませんでした。このアプリで書き出した JSON を選んでください。'); }
  };
  const total = doc.items.reduce((a, x) => a + x.durationSec, 0);

  return (
    <main className="setup">
      <h1>スケジュール設定</h1>
      <p className="hint">変更はこのブラウザに自動で保存され、開いている進行・表示ウインドウにも即時反映されます。ブラウザのデータを消す場合や別の端末に移す場合は、下の「書き出し」を使ってください。</p>
      {saveError && <p className="warn">ブラウザへ保存できていません(画像が大きすぎる等)。「書き出し」で控えを取ってください。</p>}
      {msg && <p role="status">{msg}</p>}

      <section>
        <h2>基本</h2>
        <div className="line">
          <label>名前 <input value={doc.name} onChange={(e) => setDoc({ ...doc, name: e.target.value })} /></label>
          <label>開始時刻 <input type="time" value={doc.startAt} onChange={(e) => setDoc({ ...doc, startAt: e.target.value })} /></label>
          <button onClick={() => setDoc({ ...doc, startAt: C.fmtClock(Date.now()) })}>いまにする</button>
          <span>合計 {C.fmt(total * 1000)}</span>
        </div>
      </section>

      <section>
        <h2>項目</h2>
        <ol className="cards">
          {doc.items.map((it, i) => (
            <ItemCard key={it.id} it={it} i={i} n={doc.items.length} doc={doc} plan={`${C.fmtClock(rows[i].planStart)}–${C.fmtClock(rows[i].planEnd)}${rows[i].conflict ? ' ⚠重なり' : ''}`} />
          ))}
        </ol>
        <div className="line">追加: {(Object.keys(KIND_LABEL) as Kind[]).map((k) => <button key={k} onClick={() => add(k)}>＋{KIND_LABEL[k]}</button>)}</div>
        <p className="hint">「開始固定」を入れると、その項目は前の終了に関わらずその時刻の開始予定になります(休憩後の再開時刻など)。</p>
      </section>

      <section>
        <h2>表示ウインドウのデザイン</h2>
        <div className="grid">
          {COLORS.map(([k, l]) => <label key={k}>{l} <input type="color" value={s[k] as string} onChange={(e) => setS({ [k]: e.target.value } as Partial<Settings>)} /></label>)}
          <label>フォント <select value={s.font} onChange={(e) => setS({ font: e.target.value })}>{FONTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          <label>ロゴ位置 <select value={s.logoPos} onChange={(e) => setS({ logoPos: e.target.value as Settings['logoPos'] })}>
            <option value="top-right">右上</option><option value="top-left">左上</option><option value="bottom-right">右下</option><option value="bottom-left">左下</option></select></label>
          <label>ロゴの高さ(px) <input type="number" min={20} max={600} value={s.logoSize} onChange={(e) => setS({ logoSize: Math.min(600, Math.max(20, +e.target.value)) })} /></label>
          <label>背景画像 <input type="file" accept="image/*" data-testid="bg-file" onChange={(e) => void img('bgImage', e.target.files?.[0])} /><button onClick={() => setS({ bgImage: '' })}>消す</button></label>
          <label>ロゴ画像 <input type="file" accept="image/*" data-testid="logo-file" onChange={(e) => void img('logo', e.target.files?.[0])} /><button onClick={() => setS({ logo: '' })}>消す</button></label>
          <label><input type="checkbox" checked={s.showClock} onChange={(e) => setS({ showClock: e.target.checked })} />現在時刻を表示</label>
          <label><input type="checkbox" checked={s.showNext} onChange={(e) => setS({ showNext: e.target.checked })} />次の項目を表示</label>
          <label><input type="checkbox" checked={s.showSchedule} onChange={(e) => setS({ showSchedule: e.target.checked })} />スケジュール一覧を表示</label>
        </div>
      </section>

      <section>
        <h2>データ</h2>
        <div className="line">
          <button onClick={exportJson}>JSON を書き出す</button>
          <button onClick={() => file.current?.click()}>JSON を読み込む</button>
          <input ref={file} type="file" accept="application/json,.json" hidden data-testid="import-file" onChange={(e) => { void importJson(e.target.files?.[0]); e.target.value = ''; }} />
          <button className="danger" onClick={() => { if (confirm('スケジュールと進行状況を初期状態に戻しますか?')) { setDoc(C.initialDoc()); setRun(C.resetAll()); } }}>初期状態に戻す</button>
          <span>進行: {run.status === 'running' ? '実行中' : run.status === 'paused' ? '一時停止' : '未開始'}</span>
        </div>
      </section>
    </main>
  );
}
