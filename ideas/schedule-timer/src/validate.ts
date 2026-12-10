// インポートした JSON を信用せず、型と範囲を確かめて Doc に整える。
import { DEFAULT_SETTINGS, newId } from './core';
import type { Bell, Doc, Item, Kind, Settings } from './types';

const KINDS: Kind[] = ['talk', 'qa', 'break', 'prep', 'other'];
const POS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown, d: string, max = 200) => (typeof x === 'string' ? x.slice(0, max) : d);
const num = (x: unknown, d: number, lo: number, hi: number) => (typeof x === 'number' && isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
const hhmm = (x: unknown) => (typeof x === 'string' && /^([01]?\d|2[0-3]):[0-5]\d$/.test(x) ? x : '');
const color = (x: unknown, d: string) => (typeof x === 'string' && /^#[0-9a-fA-F]{6}$/.test(x) ? x : d);
const img = (x: unknown) => (typeof x === 'string' && /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(x) && x.length < 6_000_000 ? x : '');
const FONTS = ['system-ui, sans-serif', '"Hiragino Mincho ProN","Yu Mincho",serif', 'ui-monospace,Menlo,Consolas,monospace', '"Arial Black",Impact,sans-serif'];

export function sanitizeSettings(x: unknown): Settings {
  const o = isObj(x) ? x : {}, d = DEFAULT_SETTINGS;
  return {
    bgColor: color(o.bgColor, d.bgColor), textColor: color(o.textColor, d.textColor), accentColor: color(o.accentColor, d.accentColor),
    warnColor: color(o.warnColor, d.warnColor), alertColor: color(o.alertColor, d.alertColor), overColor: color(o.overColor, d.overColor),
    bgImage: img(o.bgImage), logo: img(o.logo),
    logoPos: (POS.includes(o.logoPos as string) ? o.logoPos : d.logoPos) as Settings['logoPos'],
    logoSize: num(o.logoSize, d.logoSize, 20, 600),
    font: FONTS.includes(o.font as string) ? (o.font as string) : d.font,
    showClock: typeof o.showClock === 'boolean' ? o.showClock : d.showClock,
    showNext: typeof o.showNext === 'boolean' ? o.showNext : d.showNext,
    showSchedule: typeof o.showSchedule === 'boolean' ? o.showSchedule : d.showSchedule,
  };
}

function sanitizeItem(x: unknown): Item | null {
  if (!isObj(x)) return null;
  const bells: Bell[] = Array.isArray(x.bells)
    ? x.bells.filter(isObj).slice(0, 10).map((b) => ({ atSec: Math.round(num(b.atSec, 0, 0, 86400)), count: Math.round(num(b.count, 1, 1, 5)) }))
    : [];
  return {
    id: str(x.id, '', 40) || newId(),
    kind: KINDS.includes(x.kind as Kind) ? (x.kind as Kind) : 'other',
    title: str(x.title, '項目'), note: str(x.note, ''),
    durationSec: Math.round(num(x.durationSec, 300, 0, 86400)), anchor: hhmm(x.anchor), bells,
  };
}

/** 不正なら null。id の重複は振り直す。 */
export function sanitizeDoc(x: unknown): Doc | null {
  if (!isObj(x) || !Array.isArray(x.items)) return null;
  const seen = new Set<string>();
  const items = x.items.slice(0, 500).map(sanitizeItem).filter((i): i is Item => !!i).map((i) => {
    if (seen.has(i.id)) i.id = newId();
    seen.add(i.id); return i;
  });
  if (!items.length) return null;
  return { version: 1, name: str(x.name, 'スケジュール', 100), startAt: hhmm(x.startAt) || '09:00', items, settings: sanitizeSettings(x.settings) };
}
