// Reading the routine source files and the holidays file.

import { addDays, dateNum, daysInMonth, monthFromName, monthKey, splitLines, toIso, weekdayFromName, weekdayOf } from './common';
import type { Calendar, CalendarEvent, EveryRule, HolidayBase, HolidayItem, MonthlyItem, NthWeekdayBase, Sources, WeekdayBeforeBase, WeeklyRoutine, YearlyItem, YMD } from './types';

// --- routine source files ----------------------------------------------------

export const SRC_ITEM_RE = /^(\s*[-*+]\s+\[)([^\]])(\]\s+)(.*)$/;

export function headingText(line: string): string | null {
  const h = /^\s*#{1,6}\s+(.*)$/.exec(line);
  if (h) return h[1];
  const b = /^\s*\*\*(.+?)\*\*\s*:?\s*$/.exec(line);
  return b ? b[1] : null;
}
// Obsidian comments (%% ... %%, also over several lines; an unclosed one
// runs to the end of the file) are blanked out before a routine file is
// read. Line numbers stay the same, so checkbox sync still finds its lines.
export function maskComments(text: string): string {
  return text.replace(/%%[\s\S]*?(?:%%|$)/g, (c) => c.replace(/[^\n]/g, ''));
}
// A horizontal rule ("---", "***", "___"), e.g. above the example block.
export const RULE_RE = /^\s*([-*_])(?:\s*\1){2,}\s*$/;

export function stripBullet(line: string): string {
  return line.replace(/^\s*[-*+]\s+(\[[^\]]\]\s+)?/, '').trim();
}

export function parseWeekly(text: string): WeeklyRoutine {
  const map: WeeklyRoutine = new Map();
  let cur = -1;
  for (const line of splitLines(maskComments(text))) {
    if (RULE_RE.test(line)) continue;
    const h = headingText(line);
    if (h !== null) {
      cur = weekdayFromName(h);
      if (cur >= 0 && !map.has(cur)) map.set(cur, []);
      continue;
    }
    if (cur < 0) continue;
    const item = stripBullet(line);
    if (item) map.get(cur)!.push(item);
  }
  return map;
}

// A weekly line with a rhythm: "co 2 od 04.12.2026 Odkurzanie" /
// "every 2 from 04.12.2026 Vacuuming" lands on every 2nd such weekday,
// counted from the first one on or after that date (none before it). The
// line is kept whole in the routine and its snapshot, so editing the rhythm
// or the date is an ordinary change of the line.
export const EVERY_RE = /^(?:co|every)\s+(\d{1,2})\s+(?:od|from)\s+(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(.+)$/i;
export function everyRule(line: string): EveryRule | null {
  const r = EVERY_RE.exec(line);
  if (!r) return null;
  const n = +r[1];
  const y = +r[4];
  const m = +r[3];
  const d = +r[2];
  if (n < 1 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
  return { n, from: Date.UTC(y, m - 1, d), text: r[5].trim() };
}
// The weekly lines (as written in the plan) for one day of that weekday.
export function weeklyOn(list: string[] | undefined, y: number, m: number, d: number): string[] {
  const out: string[] = [];
  for (const line of list || []) {
    const rule = everyRule(line);
    if (!rule) {
      out.push(line);
      continue;
    }
    const diff = Math.round((Date.UTC(y, m - 1, d) - rule.from) / 86400000);
    // The day is always the heading's weekday, so whole weeks since the
    // date count from the first such weekday on or after it.
    if (diff >= 0 && Math.floor(diff / 7) % rule.n === 0) out.push(rule.text);
  }
  return out;
}
// Every text a weekly line can leave in the plan.
export function weeklyTexts(weekly: WeeklyRoutine): string[] {
  return [...weekly.values()].flat().map((l) => (everyRule(l) || { text: l }).text);
}

export function parseMonthly(text: string): MonthlyItem[] {
  const items: MonthlyItem[] = [];
  splitLines(maskComments(text)).forEach((line, i) => {
    const m = SRC_ITEM_RE.exec(line);
    if (!m) return;
    const dm = /^(\d{1,2})\.?\s+(.*)$/.exec(m[4]);
    if (!dm) return;
    const day = +dm[1];
    if (day < 1 || day > 31) return;
    items.push({ line: i, checked: m[2].toLowerCase() === 'x', day, text: dm[2].trim() });
  });
  return items;
}

export function parseYearly(text: string): YearlyItem[] {
  const items: YearlyItem[] = [];
  let cur = 0;
  splitLines(maskComments(text)).forEach((line, i) => {
    const h = headingText(line);
    if (h !== null) {
      cur = monthFromName(h);
      return;
    }
    if (!cur) return;
    const m = SRC_ITEM_RE.exec(line);
    if (!m) return;
    const dm = /^(\d{1,2})\.(\d{1,2})\.?\s+(.*)$/.exec(m[4]);
    let date: YearlyItem['date'] = null;
    let body = m[4].trim();
    if (dm && +dm[2] >= 1 && +dm[2] <= 12 && +dm[1] >= 1 && +dm[1] <= 31) {
      date = { d: +dm[1], m: +dm[2] };
      body = dm[3].trim();
    }
    items.push({ line: i, checked: m[2].toLowerCase() === 'x', month: cur, date, text: body });
  });
  return items;
}

// ŚWIĘTA file: one entry per line, `<date>[+/-days] text`, where <date> is
//   DD.MM            every year
//   DD.MM.RRRR       only that year
//   DD.MM-DD.MM      a range (e.g. holiday leave), optionally with years
//   WIELKANOC / ADWENT  Easter Sunday / first Sunday of Advent
//   (EASTER / ADVENT in English)
// A `- [ ]` line is a task (checkbox in TODO DAILY), anything else is info.
// Headings and lines without a date are ignored.
export const HOLIDAY_RE = new RegExp(
  '^(?:(\\d{1,2})\\.(\\d{1,2})(?:\\.(\\d{4}))?\\.?' +
  '(?:\\s*-\\s*(\\d{1,2})\\.(\\d{1,2})(?:\\.(\\d{4}))?\\.?)?' +
  '|(WIELKANOC|ADWENT|EASTER|ADVENT))\\s*([+-]\\s*\\d+)?\\s+(.+)$', 'i');
export const validDM = (d: string | number, m: string | number): boolean => +m >= 1 && +m <= 12 && +d >= 1 && +d <= 31;
// A weekday counted in a month or before a date, for holidays that move:
// "OSTATNIA NIEDZIELA 03" / "LAST SUNDAY 03" (last Sunday of March),
// "2 NIEDZIELA 05" / "2 SUNDAY 05" (second Sunday of May),
// "NIEDZIELA PRZED 24.12" / "SUNDAY BEFORE 24.12" (last Sunday before that day).
// An offset may follow, as with dates: "NIEDZIELA PRZED 24.12-7".
export const WEEKDAY_RULE_RE = new RegExp(
  '^(?:(OSTATNI[AE]?|LAST|[1-5])\\.?\\s+(\\p{L}+)\\s+(\\d{1,2})' +
  '|(\\p{L}+)\\s+(?:PRZED|BEFORE)\\s+(\\d{1,2})\\.(\\d{1,2})\\.?)' +
  '\\s*([+-]\\s*\\d+)?\\s+(.+)$', 'iu');

// The base date of a weekday rule in year y, or null when that year has no
// such day (a fifth Sunday, say).
export function weekdayRuleDate(base: NthWeekdayBase | WeekdayBeforeBase, y: number): YMD | null {
  if (base.kind === 'nth') {
    const last = daysInMonth(y, base.m);
    let d: number;
    if (base.n < 0) {
      d = last;
      while (weekdayOf(y, base.m, d) !== base.wd) d--;
    } else {
      d = 1 + ((base.wd - weekdayOf(y, base.m, 1) + 7) % 7) + 7 * (base.n - 1);
      if (d > last) return null;
    }
    return { y, m: base.m, d };
  }
  let t = addDays({ y, m: base.m, d: Math.min(base.d, daysInMonth(y, base.m)) }, -1);
  while (weekdayOf(t.y, t.m, t.d) !== base.wd) t = addDays(t, -1);
  return t;
}

export function parseHolidays(text: string): HolidayItem[] {
  const items: HolidayItem[] = [];
  for (const raw of splitLines(maskComments(text))) {
    if (headingText(raw) !== null) continue;
    const task = /^\s*[-*+]\s+\[[^\]]\]\s+/.test(raw);
    const w = WEEKDAY_RULE_RE.exec(stripBullet(raw));
    if (w) {
      const wd = weekdayFromName(w[2] || w[4]);
      const offset = w[7] ? +w[7].replace(/\s/g, '') : 0;
      if (wd >= 0 && w[1] && +w[3] >= 1 && +w[3] <= 12) {
        const n = /^\d$/.test(w[1]) ? +w[1] : -1;
        items.push({ base: { kind: 'nth', n, wd, m: +w[3] }, end: null, offset, text: w[8].trim(), task });
        continue;
      }
      if (wd >= 0 && !w[1] && validDM(w[5], w[6])) {
        items.push({ base: { kind: 'before', wd, d: +w[5], m: +w[6] }, end: null, offset, text: w[8].trim(), task });
        continue;
      }
    }
    const m = HOLIDAY_RE.exec(stripBullet(raw));
    if (!m) continue;
    let base: HolidayBase;
    let end: HolidayItem['end'] = null;
    if (m[7]) {
      base = { kind: /^(WIELKANOC|EASTER)$/i.test(m[7]) ? 'easter' : 'advent' };
    } else if (validDM(m[1], m[2])) {
      base = { kind: 'fixed', d: +m[1], m: +m[2], year: m[3] ? +m[3] : null };
      if (m[4]) {
        if (!validDM(m[4], m[5])) continue;
        end = { d: +m[4], m: +m[5], year: m[6] ? +m[6] : null };
      }
    } else {
      continue;
    }
    items.push({ base, end, offset: m[8] ? +m[8].replace(/\s/g, '') : 0, text: m[9].trim(), task });
  }
  return items;
}

// Easter Sunday (Gregorian, anonymous algorithm).
export function easterOf(y: number): YMD {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { y, m: month, d: day };
}
// First Sunday of Advent: the fourth Sunday before Christmas.
export function adventOf(y: number): YMD {
  const w = weekdayOf(y, 12, 25);
  return addDays({ y, m: 12, d: 25 }, -(w === 0 ? 7 : w) - 21);
}

// All holiday entries and day-off labels (WOLNE) of year y.
export function computeCalendar(y: number, holidays: HolidayItem[]): Calendar {
  const events: CalendarEvent[] = [];
  const off = new Set<string>();
  for (const h of holidays) {
    if (h.base.year && h.base.year !== y) continue;
    let base: YMD | null;
    if (h.base.kind === 'easter') base = easterOf(y);
    else if (h.base.kind === 'advent') base = adventOf(y);
    else if (h.base.kind === 'nth' || h.base.kind === 'before') base = weekdayRuleDate(h.base, y);
    else base = { y, m: h.base.m, d: Math.min(h.base.d, daysInMonth(y, h.base.m)) };
    if (!base) continue;
    const t = addDays(base, h.offset);
    // A range is shown on its first day; with #wolne / #dayoff every day of it is off.
    const days = [t];
    if (h.end) {
      let ey = h.end.year || y;
      if (!h.end.year && dateNum(ey, h.end.m, h.end.d) < dateNum(t.y, t.m, t.d)) ey++;
      const endN = dateNum(ey, h.end.m, Math.min(h.end.d, daysInMonth(ey, h.end.m)));
      let x = addDays(t, 1);
      while (dateNum(x.y, x.m, x.d) <= endN && days.length < 366) {
        days.push(x);
        x = addDays(x, 1);
      }
    }
    events.push({ t, text: h.text, task: h.task });
    if (!h.task && /(^|\s)#(wolne|dayoff)(?=\s|$)/i.test(h.text)) days.forEach((x) => off.add(toIso(x)));
  }
  const labels = new Map<string, string>();
  for (const iso of off) labels.set(iso, 'WOLNE');
  return { events, labels };
}

// Holiday events and labels falling into month m of year y. Offsets can push
// an entry across New Year, so neighbouring years are computed too.
export function calendarForMonth(src: Pick<Sources, 'holidays'>, y: number, m: number): Calendar {
  const events: CalendarEvent[] = [];
  const labels = new Map<string, string>();
  for (const yy of [y - 1, y, y + 1]) {
    const cal = computeCalendar(yy, src.holidays || []);
    for (const e of cal.events) if (e.t.y === y && e.t.m === m) events.push(e);
    for (const [iso, l] of cal.labels) if (iso.startsWith(monthKey(y, m))) labels.set(iso, l);
  }
  return { events, labels };
}

export function parseSources(weeklyText?: string | null, monthlyText?: string | null, yearlyText?: string | null, holidaysText?: string | null): Sources {
  return {
    weekly: parseWeekly(weeklyText || ''),
    monthly: parseMonthly(monthlyText || ''),
    yearly: parseYearly(yearlyText || ''),
    holidays: parseHolidays(holidaysText || ''),
    workTag: '#praca',
  };
}

export function setLineChecked(text: string, lineIdx: number, checked: boolean): string {
  const lines = splitLines(text);
  const m = SRC_ITEM_RE.exec(lines[lineIdx] || '');
  if (!m) return text;
  lines[lineIdx] = m[1] + (checked ? 'x' : ' ') + m[3] + m[4];
  return lines.join('\n');
}
export function uncheckAll(text: string): string {
  return splitLines(text)
    .map((l) => l.replace(/^(\s*[-*+]\s+\[)[xX](\])/, '$1 $2'))
    .join('\n');
}
