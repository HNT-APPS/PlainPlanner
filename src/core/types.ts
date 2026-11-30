// Shapes of the data the core works on.

export type LangCode = 'pl' | 'en';

// Keywords of the note format in one language.
export interface LangDef {
  months: string[];
  weekdays: string[];
  undated: string;
  labels: Record<DayLabel, string>;
  marker: string;
  routineFolder: string;
  routineFiles: Record<RoutineKindName, string>;
}
// Day labels kept in their canonical (Polish) form.
export type DayLabel = 'WOLNE' | 'HANDLOWA';
export type RoutineKindName = 'weekly' | 'monthly' | 'yearly' | 'holidays';

// A calendar day; m is 1-12.
export interface YMD {
  y: number;
  m: number;
  d: number;
}
export interface YM {
  y: number;
  m: number;
}

// --- the daily plan note ---

export interface Day {
  lines: string[];
  // What follows the weekday in the heading ("WOLNE", the user's own note).
  label: string;
}
// A "### ..." block of a month that is not a day, e.g. "### BEZ DATY".
export interface Extra {
  heading: string;
  name: string;
  lines: string[];
}
export interface Section {
  y: number;
  m: number;
  header: string | null;
  intro: string[];
  days: Map<number, Day>;
  extras: Extra[];
}
export interface DailyModel {
  preamble: string[];
  // Keyed by "YYYY-MM".
  months: Map<string, Section>;
  tail: string[];
  lang: LangCode;
}

// A plan line carrying a routine marker. Kinds: M = monthly, R = yearly,
// S = holidays file. `checked` is null for a holiday info line.
export interface MarkedLine {
  checked: boolean | null;
  kind: string;
  period: string;
  ref: string;
  text: string;
  key: string;
}
export interface RoutineLine extends MarkedLine {
  checked: boolean;
}

// --- routine source files ---

// Weekday (0 = Sunday) -> lines as written in the weekly routine.
export type WeeklyRoutine = Map<number, string[]>;
export interface EveryRule {
  n: number;
  from: number;
  text: string;
}
export interface MonthlyItem {
  line: number;
  checked: boolean;
  day: number;
  text: string;
}
export interface YearlyItem {
  line: number;
  checked: boolean;
  month: number;
  date: { d: number; m: number } | null;
  text: string;
}
export interface NthWeekdayBase {
  kind: 'nth';
  // 1-5, or -1 for the last one.
  n: number;
  wd: number;
  m: number;
  year?: null;
}
export interface WeekdayBeforeBase {
  kind: 'before';
  wd: number;
  d: number;
  m: number;
  year?: null;
}
export type HolidayBase =
  | { kind: 'easter'; year?: null }
  | { kind: 'advent'; year?: null }
  | { kind: 'fixed'; d: number; m: number; year: number | null }
  | NthWeekdayBase
  | WeekdayBeforeBase;
export interface HolidayItem {
  base: HolidayBase;
  end: { d: number; m: number; year: number | null } | null;
  offset: number;
  text: string;
  task: boolean;
}
export interface CalendarEvent {
  t: YMD;
  text: string;
  task: boolean;
}
export interface Calendar {
  events: CalendarEvent[];
  // ISO date -> canonical day label.
  labels: Map<string, string>;
}
export interface Sources {
  weekly: WeeklyRoutine;
  monthly: MonthlyItem[];
  yearly: YearlyItem[];
  holidays: HolidayItem[];
  workTag: string;
}

// --- what the plugin remembers ---

export type WeeklySnapshot = Record<number, string[]>;
export type MonthlySnapshot = [number, string][];
export interface RoutineMonth {
  weekly: WeeklySnapshot;
  monthly: MonthlySnapshot;
}
export type MarkKey = 'filledDays' | 'filledYearly' | 'placedYearly' | 'placedHolidays' | 'labeledDays' | 'strippedDays' | 'skippedYearly';
export type PlanState = Record<MarkKey, Set<string>> & {
  // "YYYY-MM" -> the routine versions that month was filled from.
  routineMonths: Record<string, RoutineMonth>;
};
export type Marks = Partial<Record<MarkKey, string[]>> & {
  routineMonths?: Record<string, RoutineMonth>;
};
export interface FillResult {
  added: number;
  days: number;
  created: boolean;
}

// --- review of past days ---

export type LineType = 'done' | 'routine' | 'holiday' | 'weekly' | 'own';
export type ReviewAction = 'today' | 'tomorrow' | 'date' | 'spread' | 'nextMonth' | 'delete' | 'keep' | 'later' | 'skip';
export interface ReviewItem {
  id: string;
  line: string;
  type: LineType;
  text: string;
  default: ReviewAction;
}
interface ReviewBlockBase {
  id: string;
  secKey: string;
  label: string;
  items: ReviewItem[];
}
export type ReviewBlock =
  | (ReviewBlockBase & { kind: 'day'; d: number })
  | (ReviewBlockBase & { kind: 'extra'; name: string });
export interface OverdueItem {
  id: string;
  key: string;
  month: number;
  text: string;
  line: string;
}
export interface Review {
  blocks: ReviewBlock[];
  overdue: OverdueItem[];
}
export interface Decision {
  action: ReviewAction;
  date?: string;
}
// Where a moved line goes: a day, or a month's undated block.
export type MoveTarget = YMD | (YM & { undated: true });
export interface ReviewResult {
  moved: number;
  deleted: number;
  removedBlocks: number;
  skipped: string[];
}

// --- settings tab ---

export type SettingValue = string | number | boolean;
export interface SettingItem {
  key: string;
  type: 'dropdown' | 'file' | 'text' | 'number' | 'toggle';
  name: string;
  desc?: string;
  options?: Record<string, string>;
  placeholder?: string;
  min?: number;
  max?: number;
}
