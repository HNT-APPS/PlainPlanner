// Applying routine edits to days already written out.

import { appendLine, dateNum, daysInMonth, monthKey, pad2, weekdayOf } from './common';
import { ensureDay, routinePresence } from './daily-model';
import { hasTag, isDayOff } from './fill';
import { makeRoutineLine, parseRoutineLine, routineKey } from './routine-lines';
import { weeklyOn } from './sources';
import type { DailyModel, Day, Extra, MonthlyItem, MonthlySnapshot, PlanState, RoutineMonth, Sources, WeeklyRoutine, WeeklySnapshot, YMD } from './types';

// --- applying routine edits to days already written out ----------------------

// Snapshots of the weekly / monthly routine as last used, kept in data.json.
export function stripTags(s: string): string {
  return s.replace(/(^|\s)#[^\s#]+/g, '').replace(/\s+/g, ' ').trim();
}
export const normText = (s: string): string => stripTags(s).toLowerCase();

export function weeklySnapshot(weekly: WeeklyRoutine): WeeklySnapshot {
  const o: WeeklySnapshot = {};
  for (let i = 0; i < 7; i++) o[i] = (weekly.get(i) || []).slice();
  return o;
}
export function monthlySnapshot(monthly: MonthlyItem[]): MonthlySnapshot {
  return monthly.map((it): [number, string] => [it.day, it.text]);
}
// data.json before 0.16 kept one routine version for the whole plan: every
// month with filled-in days counts as filled from it.
export function legacyRoutineMonths(raw: { weeklySnapshot?: WeeklySnapshot; monthlySnapshot?: MonthlySnapshot; filledDays?: string[] }): Record<string, RoutineMonth> {
  const out: Record<string, RoutineMonth> = {};
  if (!raw.weeklySnapshot && !raw.monthlySnapshot) return out;
  const weekly = Object.assign(weeklySnapshot(new Map()), raw.weeklySnapshot || {});
  for (const dk of raw.filledDays || []) out[dk.slice(0, 7)] = { weekly, monthly: raw.monthlySnapshot || [] };
  return out;
}
// For every new entry: index of the old entry it continues (same text, then
// same text without tags/case), or null for a brand-new entry.
export function pairLists<O, N>(oldL: O[], newL: N[], passes: ((o: O, n: N) => boolean)[]): (number | null)[] {
  const used = new Set<number>();
  const origin: (number | null)[] = newL.map(() => null);
  for (const same of passes) {
    newL.forEach((n, i) => {
      if (origin[i] !== null) return;
      const j = oldL.findIndex((o, k) => !used.has(k) && same(o, n));
      if (j >= 0) {
        used.add(j);
        origin[i] = j;
      }
    });
  }
  return origin;
}

// Replaces old weekly lines with the new routine in every day already filled
// from `start` on. Lines you deleted (done) are not brought back, your own
// lines are never touched, work-tagged lines stay out of days off.
export function applyWeeklyChange(model: DailyModel, src: Sources, oldSnap: WeeklySnapshot, state: PlanState, start: YMD, onlyYm?: string): number {
  const startN = dateNum(start.y, start.m, start.d);
  let changed = 0;
  for (const s of model.months.values()) {
    if (onlyYm && monthKey(s.y, s.m) !== onlyYm) continue;
    for (const [d, day] of s.days) {
      if (dateNum(s.y, s.m, d) < startN) continue;
      if (!state.filledDays.has(`${monthKey(s.y, s.m)}-${pad2(d)}`)) continue;
      const wd = weekdayOf(s.y, s.m, d);
      const oldL = weeklyOn(oldSnap[wd], s.y, s.m, d);
      const newL = weeklyOn(src.weekly.get(wd), s.y, s.m, d);
      if (JSON.stringify(oldL) === JSON.stringify(newL)) continue;
      const origin = pairLists(oldL, newL, [(a, b) => a === b, (a, b) => normText(a) === normText(b)]);
      const consumed = new Set<number>();
      const present = oldL.map((o) => {
        const idx = day.lines.findIndex((l, i) => !consumed.has(i) && l.trim() === o);
        if (idx >= 0) consumed.add(idx);
        return idx >= 0;
      });
      // A brand-new routine line the day already has stays as it is. This
      // happens when the day was filled in after the routine was edited but
      // before the change was picked up (e.g. "Fill in a month" right after
      // the edit), so the remembered routine is older than the day.
      const taken = new Set<number>();
      const already = newL.map((n, i) => {
        if (origin[i] !== null) return false;
        const idx = day.lines.findIndex((l, k) => !consumed.has(k) && !taken.has(k) && l.trim() === n);
        if (idx < 0) return false;
        taken.add(idx);
        return true;
      });
      const off = isDayOff(day);
      // Each new line takes the place of the old line it continues; a brand
      // new line sits right after its predecessor in the routine.
      const lineOfOld = new Map<number, number>();
      oldL.forEach((o, k) => {
        if (!present[k]) return;
        const idx = day.lines.findIndex((l, i) => consumed.has(i) && l.trim() === o && ![...lineOfOld.values()].includes(i));
        lineOfOld.set(k, idx);
      });
      // Old lines with no continuation in the new routine (removed / rewritten):
      // a brand-new line takes the place of the next such line after its
      // predecessor, so a rewritten line stays where it was.
      const paired = new Set(origin.filter((o) => o !== null));
      const anchors: (number | 'end' | null)[] = [];
      let prev: number | null = null;
      let prevOld = -1;
      newL.forEach((n, i) => {
        const o = origin[i];
        if (already[i]) {
          anchors.push(null); // already in the day, kept where it is
          return;
        }
        if (o !== null && !present[o]) {
          anchors.push(null); // deleted (done) in this day: stays out
          prevOld = o;
          return;
        }
        let a: number | null | undefined;
        if (o !== null) {
          a = lineOfOld.get(o);
          prevOld = o;
        } else {
          const j = oldL.findIndex((_, k) => k > prevOld && !paired.has(k) && present[k]);
          a = j >= 0 ? lineOfOld.get(j) : prev;
          if (j >= 0) prevOld = j;
        }
        anchors.push(off && hasTag(n, src.workTag) ? null : a === null || a === undefined ? 'end' : a);
        if (a !== null && a !== undefined) prev = a;
      });
      // brand-new lines at the top of the routine: anchor to the first kept line
      const firstAnchor = anchors.find((a) => typeof a === 'number');
      const at = (a: number | 'end' | null) => (a === 'end' && firstAnchor !== undefined && newL.length ? firstAnchor : a);
      const next: string[] = [];
      day.lines.forEach((l, i) => {
        if (!consumed.has(i)) next.push(l);
        newL.forEach((n, j) => {
          if (at(anchors[j]) === i) next.push(n);
        });
      });
      const tail = newL.filter((_, j) => at(anchors[j]) === 'end');
      if (tail.length) {
        while (next.length && !next[next.length - 1].trim()) next.pop();
        next.push(...tail);
      }
      if (JSON.stringify(next) !== JSON.stringify(day.lines)) {
        day.lines = next;
        changed++;
      }
    }
  }
  return changed;
}

export interface FoundLine {
  holder: Day | Extra;
  index: number;
  checked: boolean;
}
export function findMarkedLine(model: DailyModel, key: string): FoundLine | null {
  let found: FoundLine | null = null;
  const scan = (holder: Day | Extra) => {
    holder.lines.forEach((l, i) => {
      const r = parseRoutineLine(l);
      if (r && r.key === key && !found) found = { holder, index: i, checked: r.checked };
    });
  };
  for (const s of model.months.values()) {
    for (const day of s.days.values()) scan(day);
    s.extras.forEach(scan);
  }
  return found;
}

// Monthly routine edits for every month with days filled from `start` on:
// removed entries disappear (unless already ticked), new ones are added
// (a day that already passed goes to `start`), an edited entry (other day or
// text) moves only if its old line is still there and not ticked.
export function applyMonthlyChange(model: DailyModel, src: Sources, oldSnap: MonthlySnapshot, state: PlanState, start: YMD, today: YMD, onlyYm?: string): number {
  const startN = dateNum(start.y, start.m, start.d);
  const months = new Set<string>();
  for (const dk of state.filledDays) {
    const [y, m, d] = dk.split('-').map(Number);
    if (dateNum(y, m, d) >= startN && (!onlyYm || monthKey(y, m) === onlyYm)) months.add(monthKey(y, m));
  }
  const oldL = oldSnap.map(([day, text]) => ({ day, text }));
  const newL = src.monthly;
  const origin = pairLists(oldL, newL, [
    (a, b) => a.day === b.day && a.text === b.text,
    (a, b) => a.text === b.text,
    (a, b) => normText(a.text) === normText(b.text),
  ]);
  const unchangedOld = new Set<number>();
  newL.forEach((n, i) => {
    const o = origin[i];
    if (o !== null && oldL[o].day === n.day && oldL[o].text === n.text) unchangedOld.add(o);
  });
  let changed = 0;
  for (const mk of [...months].sort()) {
    const [y, m] = mk.split('-').map(Number);
    const last = daysInMonth(y, m);
    const isCurrent = y === today.y && m === today.m;
    const loc = oldL.map((o) => findMarkedLine(model, routineKey('M', mk, pad2(o.day), o.text)));
    // removals: old entries that were dropped or edited
    const toRemove: FoundLine[] = [];
    oldL.forEach((_, k) => {
      const found = loc[k];
      if (unchangedOld.has(k) || !found || found.checked) return;
      toRemove.push(found);
    });
    for (const r of toRemove.sort((a, b) => b.index - a.index)) {
      r.holder.lines.splice(r.index, 1);
      changed++;
    }
    const present = routinePresence(model);
    newL.forEach((n, i) => {
      const o = origin[i];
      if (o !== null && unchangedOld.has(o)) return;
      if (o !== null && (!loc[o] || loc[o].checked)) return; // done or deleted
      if (o === null && n.checked && isCurrent) return; // already done this month
      const key = routineKey('M', mk, pad2(n.day), n.text);
      if (present.has(key)) return;
      let t: YMD = { y, m, d: Math.min(n.day, last) };
      if (dateNum(t.y, t.m, t.d) < startN) {
        if (start.y !== y || start.m !== m) return;
        t = start;
      }
      appendLine(ensureDay(model, t.y, t.m, t.d).lines, makeRoutineLine('M', mk, pad2(n.day), n.text, model.lang));
      changed++;
    });
  }
  return changed;
}
