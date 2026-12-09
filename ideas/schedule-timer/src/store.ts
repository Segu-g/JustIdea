// 状態の保存と、同一オリジンの複数ウインドウ間の同期。
// localStorage が正。変更したら BroadcastChannel で他窓に知らせ、他窓は localStorage から読み直す。
import { useSyncExternalStore } from 'react';
import { initialDoc, initialRun } from './core';
import { sanitizeDoc } from './validate';
import type { Doc, Run } from './types';

const DOC_KEY = 'schedule-timer:doc', RUN_KEY = 'schedule-timer:run';
export interface State { doc: Doc; run: Run; saveError: boolean }

function read(key: string): unknown { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; } }
function loadRun(): Run {
  const r = read(RUN_KEY) as Partial<Run> | null;
  if (!r || typeof r !== 'object') return initialRun();
  const d = initialRun();
  return {
    status: r.status === 'running' || r.status === 'paused' ? r.status : 'idle',
    currentId: typeof r.currentId === 'string' ? r.currentId : null,
    itemStart: Number(r.itemStart) || 0, startedAt: Number(r.startedAt) || 0, accMs: Number(r.accMs) || 0,
    actual: r.actual && typeof r.actual === 'object' ? r.actual : d.actual,
  };
}
const load = (saveError = false): State => ({ doc: sanitizeDoc(read(DOC_KEY)) ?? initialDoc(), run: loadRun(), saveError });

let state: State = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());
const ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('schedule-timer') : null;
const reload = () => { state = load(state.saveError); emit(); };
ch?.addEventListener('message', reload);
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === DOC_KEY || e.key === RUN_KEY) reload(); });

function persist(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); state = { ...state, saveError: false }; }
  catch { state = { ...state, saveError: true }; }
}
export function setDoc(doc: Doc) { state = { ...state, doc }; persist(DOC_KEY, doc); ch?.postMessage('doc'); emit(); }
export function setRun(run: Run) { state = { ...state, run }; persist(RUN_KEY, run); ch?.postMessage('run'); emit(); }
export function useStore(): State { return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => state); }
