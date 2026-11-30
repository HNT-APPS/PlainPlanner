// Checkbox sync from the daily plan to the routine files.

import { monthKey, splitLines } from './common';
import { parseRoutineLine } from './routine-lines';
import { parseMonthly, parseYearly, setLineChecked } from './sources';
import type { RoutineLine, YMD } from './types';

// --- checkbox sync TODO DAILY -> routine files --------------------------------

export function checkboxStates(text: string): Map<string, RoutineLine> {
  const map = new Map<string, RoutineLine>();
  for (const line of splitLines(text)) {
    const r = parseRoutineLine(line);
    if (r) map.set(r.key, r);
  }
  return map;
}
// Only items whose state flipped since the last snapshot are synced, so a
// checkbox ticked by hand in a routine file is never overwritten.
export function diffStates(prev: Map<string, RoutineLine>, next: Map<string, RoutineLine>): RoutineLine[] {
  const changes: RoutineLine[] = [];
  for (const [k, r] of next) {
    const p = prev.get(k);
    if (p && p.checked !== r.checked) changes.push(r);
  }
  return changes;
}
export function applySyncMonthly(text: string, changes: RoutineLine[], today: YMD): string {
  const period = monthKey(today.y, today.m);
  let out = text;
  for (const c of changes) {
    if (c.kind !== 'M' || c.period !== period) continue;
    const it = parseMonthly(out).find((x) => x.day === +c.ref && x.text === c.text);
    if (it && it.checked !== c.checked) out = setLineChecked(out, it.line, c.checked);
  }
  return out;
}
export function applySyncYearly(text: string, changes: RoutineLine[], today: YMD): string {
  const period = String(today.y);
  let out = text;
  for (const c of changes) {
    if (c.kind !== 'R' || c.period !== period) continue;
    const it = parseYearly(out).find((x) => x.month === +c.ref && x.text === c.text);
    if (it && it.checked !== c.checked) out = setLineChecked(out, it.line, c.checked);
  }
  return out;
}
