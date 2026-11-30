// Filling in months, routines and the year.

import { DAY_OFF_RE, UNDATED_NAMES, appendLine, dateNum, daysInMonth, labelText, monthKey, pad2, parseIso, toIso, weekdayOf } from './common';
import { ensureDay, getSection, routinePresence, undatedExtra } from './daily-model';
import { applyMonthlyChange, applyWeeklyChange, monthlySnapshot, weeklySnapshot } from './routine-edits';
import { makeMarker, makeRoutineLine, routineKey } from './routine-lines';
import { calendarForMonth, weeklyOn } from './sources';
import type { CalendarEvent, DailyModel, Day, FillResult, MarkKey, Marks, PlanState, Sources, YM, YMD } from './types';

// --- generation -------------------------------------------------------------

export function newState(): PlanState {
  return {
    filledDays: new Set(), filledYearly: new Set(), skippedYearly: new Set(), placedYearly: new Set(),
    placedHolidays: new Set(), labeledDays: new Set(), strippedDays: new Set(), routineMonths: {},
  };
}

// The "already written out" memory, saved before a run so "Cofnij ostatnie
// rozpisanie" can put it back together with the file. Routine snapshots and
// the week alert are left alone on purpose (undo must not re-ask about them).
export const MARK_KEYS: MarkKey[] = ['filledDays', 'filledYearly', 'placedYearly', 'placedHolidays', 'labeledDays', 'strippedDays', 'skippedYearly'];
export function snapshotMarks(state: PlanState): Marks {
  const o: Marks = {};
  for (const k of MARK_KEYS) o[k] = [...state[k]].sort();
  o.routineMonths = JSON.parse(JSON.stringify(state.routineMonths || {})) as Marks['routineMonths'];
  return o;
}
export function restoreMarks(state: PlanState, marks: Marks): void {
  for (const k of MARK_KEYS) state[k] = new Set(marks[k] || []);
  // Undo entries saved before 0.16 have no routine versions: keep the current ones.
  if (marks.routineMonths) state.routineMonths = JSON.parse(JSON.stringify(marks.routineMonths)) as PlanState['routineMonths'];
}

// Yearly items of month m (in year y): dated ones go under their day, undated
// ones under "### BEZ DATY" at the end of the month. Each item is placed only
// once (state.placedYearly), so items added to the file later still show up,
// while ones you delete from the plan never come back.
export function fillYearly(model: DailyModel, src: Sources, y: number, m: number, today: YMD, state: PlanState, present: Set<string>): number {
  const ymk = monthKey(y, m);
  const todayN = dateNum(today.y, today.m, today.d);
  if (dateNum(y, m, daysInMonth(y, m)) < todayN) return 0;
  let added = 0;
  for (const it of src.yearly) {
    if (it.month !== m) continue;
    if (it.checked && y === today.y) continue; // already done this year
    const period = String(y);
    const ref = pad2(m);
    const key = routineKey('R', period, ref, it.text);
    if (present.has(key) || state.placedYearly.has(key)) continue;
    const line = makeRoutineLine('R', period, ref, it.text, model.lang);
    if (it.date) {
      let t = { y, m: it.date.m, d: Math.min(it.date.d, daysInMonth(y, it.date.m)) };
      if (dateNum(t.y, t.m, t.d) < todayN) t = today; // date already passed: do it today
      appendLine(ensureDay(model, t.y, t.m, t.d).lines, line);
    } else {
      appendLine(undatedExtra(model, y, m).lines, line);
    }
    present.add(key);
    state.placedYearly.add(key);
    added++;
  }
  state.filledYearly.add(ymk);
  return added;
}

// Upgrade from the per-month gate (before 0.15): every item of a month that
// was already filled in counts as placed, so nothing deleted comes back.
export function migrateFilledYearly(src: Sources, months: string[], state: PlanState): void {
  for (const ymk of months) {
    const [y, m] = ymk.split('-').map(Number);
    for (const it of src.yearly) if (it.month === m) state.placedYearly.add(routineKey('R', String(y), pad2(m), it.text));
  }
}

// New entries of the yearly routine and the holidays file reach the months
// already in the plan. Months that are not in the plan are left to
// "Fill in a month" / "Fill in the year".
export function fillNewEntries(model: DailyModel, src: Sources, today: YMD, state: PlanState): number {
  const present = routinePresence(model);
  let added = 0;
  for (const s of [...model.months.values()]) {
    added += fillHolidays(model, src, s.y, s.m, today, state, present);
    added += fillYearly(model, src, s.y, s.m, today, state, present);
  }
  added += stripWorkOnDaysOff(model, src, today, state);
  return added;
}

export function prependLine(lines: string[], line: string): void {
  while (lines.length && !lines[0].trim()) lines.shift();
  lines.unshift(line);
}

export const holidayKey = (ev: CalendarEvent): string => routineKey('S', String(ev.t.y), `${pad2(ev.t.m)}-${pad2(ev.t.d)}`, ev.text);

// Holidays of month m (in year y) from the ŚWIĘTA file: info lines go to the
// top of their day, task lines (checkboxes) to the bottom; days off get a
// heading label. Every entry and label is placed only
// once (state.placedHolidays / state.labeledDays), so entries added to the
// file later still show up, while ones you delete never come back.
export function fillHolidays(model: DailyModel, src: Sources, y: number, m: number, today: YMD, state: PlanState, present: Set<string>): number {
  const todayN = dateNum(today.y, today.m, today.d);
  if (dateNum(y, m, daysInMonth(y, m)) < todayN) return 0;
  const cal = calendarForMonth(src, y, m);
  let added = 0;
  for (const ev of cal.events) {
    let t = ev.t;
    if (dateNum(t.y, t.m, t.d) < todayN) {
      if (!ev.task) continue; // a holiday that already passed is not worth adding
      t = today;
    }
    const period = String(ev.t.y);
    const ref = `${pad2(ev.t.m)}-${pad2(ev.t.d)}`;
    const key = holidayKey(ev);
    if (present.has(key) || state.placedHolidays.has(key)) continue;
    const marker = makeMarker('S', period, ref, model.lang);
    const lines = ensureDay(model, t.y, t.m, t.d).lines;
    if (ev.task) appendLine(lines, `- [ ] ${ev.text} ${marker}`);
    else prependLine(lines, `${ev.text} ${marker}`);
    present.add(key);
    state.placedHolidays.add(key);
    added++;
  }
  for (const [iso, label] of cal.labels) {
    const t = parseIso(iso)!;
    if (dateNum(t.y, t.m, t.d) < todayN) continue;
    const lk = `${iso}|${label}`;
    if (state.labeledDays.has(lk)) continue;
    state.labeledDays.add(lk);
    const day = ensureDay(model, t.y, t.m, t.d);
    if (!day.label) {
      day.label = labelText(label, model.lang);
      added++;
    }
  }
  return added;
}

// Upgrade from the old per-month gate: everything those months would have
// received counts as already placed.
export function migrateFilledHolidays(src: Sources, months: string[], state: PlanState): void {
  for (const ymk of months) {
    const [y, m] = ymk.split('-').map(Number);
    const cal = calendarForMonth(src, y, m);
    for (const ev of cal.events) state.placedHolidays.add(holidayKey(ev));
    for (const [iso, label] of cal.labels) state.labeledDays.add(`${iso}|${label}`);
  }
}

export const isDayOff = (day: Day): boolean => DAY_OFF_RE.test(day.label || '');
export function hasTag(line: string, tag: string | null | undefined): boolean {
  if (!tag) return false;
  const esc = tag.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return esc !== '' && new RegExp(`(^|\\s)${esc}(?=\\s|$)`, 'i').test(line);
}

// Days off from today on: removes weekly-routine lines carrying the work tag.
// Each day is checked once (state.strippedDays), so a work line you put back
// by hand on a day off stays there.
export function stripWorkOnDaysOff(model: DailyModel, src: Sources, today: YMD, state: PlanState): number {
  if (!src.workTag) return 0;
  const todayN = dateNum(today.y, today.m, today.d);
  let removed = 0;
  for (const s of model.months.values()) {
    for (const [d, day] of s.days) {
      if (dateNum(s.y, s.m, d) < todayN || !isDayOff(day)) continue;
      const iso = toIso({ y: s.y, m: s.m, d });
      if (state.strippedDays.has(iso)) continue;
      state.strippedDays.add(iso);
      const work = new Set(weeklyOn(src.weekly.get(weekdayOf(s.y, s.m, d)), s.y, s.m, d).filter((w) => hasTag(w, src.workTag)));
      const before = day.lines.length;
      day.lines = day.lines.filter((l) => !work.has(l.trim()));
      removed += before - day.lines.length;
    }
  }
  return removed;
}

// "Fill in a month": every remaining day of month m (today onwards; all of a
// later month) gets its heading, plus holidays, day-off labels, yearly
// routines and the undated block. Weekly and monthly routines are left to
// fillRoutines. A day that already got its routines
// (state.filledDays) is left alone, so one deleted from the note stays away.
export function writeOutMonth(model: DailyModel, src: Sources, y: number, m: number, today: YMD, state: PlanState): FillResult {
  const todayN = dateNum(today.y, today.m, today.d);
  const last = daysInMonth(y, m);
  const result: FillResult = { added: 0, days: 0, created: false };
  if (dateNum(y, m, last) < todayN) return result;
  forgetAbsentDays(model, src, y, m, today, state);
  const before = getSection(model, y, m, false);
  const daysBefore = before ? before.days.size : 0;
  result.created = !before || !before.extras.some((x) => UNDATED_NAMES.has(x.name));
  const present = routinePresence(model);
  result.added += fillHolidays(model, src, y, m, today, state, present);
  result.added += fillYearly(model, src, y, m, today, state, present);
  const labels = calendarForMonth(src, y, m).labels;
  const first = y === today.y && m === today.m ? today.d : 1;
  for (let d = first; d <= last; d++) {
    if (state.filledDays.has(`${monthKey(y, m)}-${pad2(d)}`)) continue;
    const day = ensureDay(model, y, m, d);
    const iso = toIso({ y, m, d });
    const label = labels.get(iso);
    if (!day.label && label) day.label = labelText(label, model.lang);
  }
  undatedExtra(model, y, m);
  result.days = getSection(model, y, m, true).days.size - daysBefore;
  result.added += stripWorkOnDaysOff(model, src, today, state);
  return result;
}

// "Fill in routines": weekly and monthly routines for month m only (from today
// in the current month, the whole of a later month). The month is written out
// first if needed. Run again after a routine edit, it brings the days that
// already have their routines up to date against the version of the routine
// this month was filled from (state.routineMonths), then fills the rest.
// Each day is filled only once (state.filledDays), so routine lines you
// delete after doing them never come back.
export function fillRoutines(model: DailyModel, src: Sources, y: number, m: number, today: YMD, state: PlanState): FillResult {
  const result = writeOutMonth(model, src, y, m, today, state);
  const todayN = dateNum(today.y, today.m, today.d);
  const last = daysInMonth(y, m);
  if (dateNum(y, m, last) < todayN) return result;
  const ym = monthKey(y, m);
  const isCurrent = y === today.y && m === today.m;
  const start = isCurrent ? today : { y, m, d: 1 };
  const snap = state.routineMonths[ym];
  if (snap) {
    result.added += applyWeeklyChange(model, src, snap.weekly, state, start, ym);
    result.added += applyMonthlyChange(model, src, snap.monthly, state, start, today, ym);
  }
  const present = routinePresence(model);
  for (let d = 1; d <= last; d++) {
    const dk = `${ym}-${pad2(d)}`;
    if (state.filledDays.has(dk)) continue;
    if (dateNum(y, m, d) < todayN) {
      // A day of this month that passed before its routines were filled in:
      // its monthly tasks that are still unticked go to today instead of
      // being lost.
      for (const it of src.monthly) {
        if (Math.min(it.day, last) !== d || it.checked) continue;
        const ref = pad2(it.day);
        const key = routineKey('M', ym, ref, it.text);
        if (present.has(key)) continue;
        appendLine(ensureDay(model, today.y, today.m, today.d).lines, makeRoutineLine('M', ym, ref, it.text, model.lang));
        present.add(key);
        result.added++;
      }
      state.filledDays.add(dk);
      continue;
    }
    const day = ensureDay(model, y, m, d);
    for (const it of src.monthly) {
      if (Math.min(it.day, last) !== d) continue;
      if (it.checked && isCurrent) continue; // already done this month
      const ref = pad2(it.day);
      const key = routineKey('M', ym, ref, it.text);
      if (present.has(key)) continue;
      appendLine(day.lines, makeRoutineLine('M', ym, ref, it.text, model.lang));
      present.add(key);
      result.added++;
    }
    // Repeated lines (Praca / Zakupy / Praca) are kept: count, don't dedupe.
    const seen = new Map<string, number>();
    for (const w of weeklyOn(src.weekly.get(weekdayOf(y, m, d)), y, m, d)) {
      if (isDayOff(day) && hasTag(w, src.workTag)) continue;
      const want = (seen.get(w) || 0) + 1;
      seen.set(w, want);
      if (day.lines.filter((l) => l.trim() === w).length >= want) continue;
      appendLine(day.lines, w);
      result.added++;
    }
    state.filledDays.add(dk);
  }
  state.routineMonths[ym] = { weekly: weeklySnapshot(src.weekly), monthly: monthlySnapshot(src.monthly) };
  result.added += stripWorkOnDaysOff(model, src, today, state);
  return result;
}

// The month is not in the note at all (no heading, no days), e.g. its fill-in
// was undone with Ctrl+Z: forget that it was filled in so it can be filled
// in again. Only for an explicit "fill in a month"; automatic runs keep the
// memory, so a month deleted on purpose does not come back by itself.
export function forgetMonthIfAbsent(model: DailyModel, y: number, m: number, state: PlanState): boolean {
  if (model.months.has(monthKey(y, m))) return false;
  const ym = monthKey(y, m);
  const keep = (set: Set<string>, belongs: (v: string) => boolean): Set<string> => new Set([...set].filter((v) => !belongs(v)));
  state.filledDays = keep(state.filledDays, (v) => v.startsWith(`${ym}-`));
  state.filledYearly = keep(state.filledYearly, (v) => v === ym);
  state.placedYearly = keep(state.placedYearly, (v) => v.startsWith(`R|${y}|${pad2(m)}|`));
  state.labeledDays = keep(state.labeledDays, (v) => v.startsWith(`${ym}-`));
  state.strippedDays = keep(state.strippedDays, (v) => v.startsWith(`${ym}-`));
  state.placedHolidays = keep(state.placedHolidays, (v) => v.startsWith(`S|${y}|${pad2(m)}-`));
  delete state.routineMonths[ym];
  return true;
}

// Days from today on whose heading is no longer in the note (deleted by
// hand): forget what was written into them, so an explicit "fill in" can
// write them again. Lines deleted from a day that is still there stay deleted.
export function forgetAbsentDays(model: DailyModel, src: Sources, y: number, m: number, today: YMD, state: PlanState): void {
  const sec = getSection(model, y, m, false);
  const ym = monthKey(y, m);
  const first = y === today.y && m === today.m ? today.d : 1;
  if (y * 12 + m < today.y * 12 + today.m) return;
  for (let d = first; d <= daysInMonth(y, m); d++) {
    if (sec && sec.days.has(d)) continue;
    const dd = pad2(d);
    const iso = `${ym}-${dd}`;
    state.filledDays.delete(iso);
    state.strippedDays.delete(iso);
    for (const k of [...state.labeledDays]) if (k.startsWith(`${iso}|`)) state.labeledDays.delete(k);
    for (const k of [...state.placedHolidays]) if (k.startsWith(`S|${y}|${pad2(m)}-${dd}|`)) state.placedHolidays.delete(k);
    for (const it of src.yearly) {
      if (it.month === m && it.date && Math.min(it.date.d, daysInMonth(y, m)) === d) state.placedYearly.delete(routineKey('R', String(y), pad2(m), it.text));
    }
  }
}

// Months "Fill in the year" works on: those after the current one up to
// December, or, with nextYear (used in December), all of the next year.
export function yearMonths(today: YMD, nextYear?: boolean): YM[] {
  const out: YM[] = [];
  if (nextYear) for (let m = 1; m <= 12; m++) out.push({ y: today.y + 1, m });
  else for (let m = today.m + 1; m <= 12; m++) out.push({ y: today.y, m });
  return out;
}

// Yearly routines and holidays for those months (holidays also for this one).
export function generateYearlyRest(model: DailyModel, src: Sources, today: YMD, state: PlanState, nextYear?: boolean): number {
  const present = routinePresence(model);
  forgetAbsentDays(model, src, today.y, today.m, today, state);
  let added = fillHolidays(model, src, today.y, today.m, today, state, present);
  for (const { y, m } of yearMonths(today, nextYear)) {
    forgetAbsentDays(model, src, y, m, today, state);
    added += fillHolidays(model, src, y, m, today, state, present);
    added += fillYearly(model, src, y, m, today, state, present);
  }
  added += stripWorkOnDaysOff(model, src, today, state);
  return added;
}

// "Fill in the year": every month after the current one, up to December, gets
// its header and an undated block (a month with nothing in it gets just those).
// Returns how many months were missing.
export function addYearSkeleton(model: DailyModel, today: YMD, nextYear?: boolean): number {
  let added = 0;
  for (const { y, m } of yearMonths(today, nextYear)) {
    if (!getSection(model, y, m, false)) added++;
    undatedExtra(model, y, m);
  }
  return added;
}
