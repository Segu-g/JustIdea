export type Kind = 'talk' | 'qa' | 'break' | 'prep' | 'other';
export const KIND_LABEL: Record<Kind, string> = { talk: '発表', qa: '質疑', break: '休憩', prep: '準備', other: 'その他' };

/** 残り atSec 秒になったら count 回鳴らす。atSec=0 は終了時。 */
export interface Bell { atSec: number; count: number }

export interface Item {
  id: string;
  kind: Kind;
  title: string;
  note: string;       // 発表者・補足など
  durationSec: number;
  anchor: string;     // 開始時刻の固定 "HH:MM"。空なら直前の終了に続ける
  bells: Bell[];
}

export interface Settings {
  bgColor: string; textColor: string; accentColor: string; warnColor: string; alertColor: string; overColor: string;
  bgImage: string; logo: string; logoPos: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'; logoSize: number;
  font: string; showClock: boolean; showNext: boolean; showSchedule: boolean;
}

export interface Doc { version: 1; name: string; startAt: string; items: Item[]; settings: Settings }

export interface Actual { start: number; ms: number }
export interface Run {
  status: 'idle' | 'running' | 'paused';
  currentId: string | null;
  itemStart: number;   // 現在項目を最初に開始した実時刻(0 = 未開始)
  startedAt: number;   // 直近の再開時刻
  accMs: number;       // 一時停止までの累計
  actual: Record<string, Actual>;
}
