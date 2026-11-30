// This week's holidays alert.

import { addDays, monthKey, toIso, weekdayOf } from './common';
import { stripTags } from './routine-edits';
import { calendarForMonth } from './sources';
import type { Calendar, Sources, YMD } from './types';

export interface WeekDay {
  t: YMD;
  iso: string;
  label: string;
  events: { text: string; task: boolean }[];
}
export interface WeekAlertState {
  week: string;
  sig: string;
  ok: boolean;
  snoozeUntil: string | null;
}

// --- this week's holidays alert -----------------------------------------------

// Monday of the week `t` falls in.
export function weekStart(t: YMD): YMD {
  return addDays(t, -((weekdayOf(t.y, t.m, t.d) + 6) % 7));
}

// Entries from the ŚWIĘTA file and days off from today up to
// Sunday, one record per day that has anything.
export function weekAhead(src: Pick<Sources, 'holidays'>, today: YMD): WeekDay[] {
  const wd = weekdayOf(today.y, today.m, today.d);
  const toSunday = (7 - wd) % 7;
  const cache = new Map<string, Calendar>();
  const days: WeekDay[] = [];
  for (let i = 0; i <= toSunday; i++) {
    const t = addDays(today, i);
    const mk = monthKey(t.y, t.m);
    if (!cache.has(mk)) cache.set(mk, calendarForMonth(src, t.y, t.m));
    const cal = cache.get(mk)!;
    const iso = toIso(t);
    const events = cal.events
      .filter((e) => toIso(e.t) === iso)
      .map((e) => ({ text: stripTags(e.text) || e.text, task: e.task }));
    const label = cal.labels.get(iso) || '';
    if (events.length || label) days.push({ t, iso, label, events });
  }
  return days;
}

// Short fingerprint of the alert content: an "OK" holds only while the week's
// entries stay the same.
export function weekSignature(days: WeekDay[]): string {
  const str = JSON.stringify(days.map((d) => [d.iso, d.label, d.events.map((e) => e.text)]));
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

// alertState: { week, sig, ok, snoozeUntil } from data.json (or null).
export function shouldShowWeekAlert(days: WeekDay[], alertState: WeekAlertState | null, today: YMD): boolean {
  if (!days.length) return false;
  const a = alertState;
  if (!a || a.week !== toIso(weekStart(today)) || a.sig !== weekSignature(days)) return true;
  if (a.ok) return false;
  return !(a.snoozeUntil && toIso(today) < a.snoozeUntil);
}
