// Review of past days.

import { addDays, appendLine, dateNum, daysInMonth, langOf, monthHeaderInfo, pad2, parseIso, resolveYear, splitLines, weekdayOf } from './common';
import { ensureDay, parseDaily, routinePresence, serializeDaily, undatedExtra } from './daily-model';
import { displayText, isDoneCheckbox, makeRoutineLine, parseMarkedLine, parseRoutineLine, routineKey } from './routine-lines';
import { weeklyTexts } from './sources';
import type { DailyModel, Day, Decision, Extra, LangCode, LineType, MoveTarget, OverdueItem, PlanState, Review, ReviewAction, ReviewBlock, ReviewResult, Sources, YM, YMD } from './types';

// --- review of past days ------------------------------------------------------

// Actions for a line of a past day, in the order the review offers them.
export const ACTIONS: ReviewAction[] = ['today', 'tomorrow', 'date', 'spread', 'nextMonth', 'delete', 'keep'];
export const DEFAULT_ACTION: Record<Exclude<LineType, 'done'>, ReviewAction> = { routine: 'today', holiday: 'delete', weekly: 'delete', own: 'keep' };

export function classifyLine(line: string, weeklyAll: Set<string>): LineType | null {
  if (!line.trim()) return null;
  if (isDoneCheckbox(line)) return 'done';
  if (parseRoutineLine(line)) return 'routine';
  if (parseMarkedLine(line)) return 'holiday';
  if (weeklyAll.has(line.trim())) return 'weekly';
  return 'own';
}

export function collectReview(model: DailyModel, src: Sources, today: YMD, state: Pick<PlanState, 'skippedYearly'>): Review {
  const todayN = dateNum(today.y, today.m, today.d);
  const weeklyAll = new Set(weeklyTexts(src.weekly));
  const blocks: ReviewBlock[] = [];
  const mkBlock = (block: ReviewBlock, lines: string[]) => {
    const items = block.items;
    lines.forEach((line) => {
      const type = classifyLine(line, weeklyAll);
      if (!type) return;
      items.push({ id: `${block.id}#${line}`, line, type, text: displayText(line), default: type === 'done' ? 'delete' : DEFAULT_ACTION[type] });
    });
    blocks.push(block);
  };
  for (const k of [...model.months.keys()].sort()) {
    const s = model.months.get(k)!;
    for (const d of [...s.days.keys()].sort((a, b) => a - b)) {
      if (dateNum(s.y, s.m, d) >= todayN) continue;
      mkBlock({ id: `d:${k}-${pad2(d)}`, kind: 'day', secKey: k, d, label: `${pad2(d)}.${pad2(s.m)} ${langOf(model.lang).weekdays[weekdayOf(s.y, s.m, d)]}`, items: [] }, s.days.get(d)!.lines);
    }
    if (dateNum(s.y, s.m, daysInMonth(s.y, s.m)) < todayN) {
      for (const e of s.extras) {
        mkBlock({ id: `e:${k}:${e.name}`, kind: 'extra', secKey: k, name: e.name, label: `${langOf(model.lang).months[s.m - 1]} – ${e.heading.replace(/^#+\s*/, '')}`, items: [] }, e.lines);
      }
    }
  }
  // Yearly routines from earlier months of this year that were never done and
  // are not sitting anywhere in TODO DAILY.
  const present = routinePresence(model);
  const overdue: OverdueItem[] = [];
  for (const it of src.yearly) {
    if (it.checked || it.month >= today.m) continue;
    const period = String(today.y);
    const ref = pad2(it.month);
    const key = routineKey('R', period, ref, it.text);
    if (present.has(key) || state.skippedYearly.has(key)) continue;
    overdue.push({ id: `o#${key}`, key, month: it.month, text: it.text, line: makeRoutineLine('R', period, ref, it.text, model.lang) });
  }
  return { blocks, overdue };
}

export function reviewNeeded(review: Review): boolean {
  return review.blocks.length > 0 || review.overdue.length > 0;
}

export function resolveTarget(action: ReviewAction, dateStr: string | undefined, today: YMD): MoveTarget | null {
  if (action === 'today') return today;
  if (action === 'tomorrow') return addDays(today, 1);
  if (action === 'date') return parseIso(dateStr);
  if (action === 'nextMonth') return { ...nextMonthOf(today.y, today.m), undated: true };
  return null;
}

export function nextMonthOf(y: number, m: number): YM {
  return m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 };
}

// Appends a line to the target of a move: a day, or the "BEZ DATY" block of
// a month when `t.undated` is set.
export function placeLine(model: DailyModel, t: MoveTarget, line: string): void {
  if ('undated' in t) appendLine(undatedExtra(model, t.y, t.m).lines, line);
  else appendLine(ensureDay(model, t.y, t.m, t.d).lines, line);
}

// Month (y, m) that line `idx` of TODO DAILY belongs to: the nearest day
// heading or month header above it, or null when there is none.
export function monthAtLine(lines: string[], idx: number, today: YMD): YM | null {
  let day: { m: number; d: number } | null = null;
  for (let i = Math.min(idx, lines.length - 1); i >= 0; i--) {
    const dh = /^###(?!#)\s*(\d{1,2})\.(\d{1,2})\.?(?:\s.*)?$/.exec(lines[i]);
    if (!day && dh && +dh[2] >= 1 && +dh[2] <= 12) day = { m: +dh[2], d: +dh[1] };
    const mh = /^##(?!#)\s*(.*)$/.exec(lines[i]);
    const mi = mh && monthHeaderInfo(mh[1]);
    if (mi) {
      if (day && day.m !== mi.m) break;
      return { y: mi.y || resolveYear(mi.m, day ? day.d : 15, today), m: mi.m };
    }
  }
  return day ? { y: resolveYear(day.m, day.d, today), m: day.m } : null;
}

// Backlog note when none is set: BACKLOG.md next to the daily note.
export function backlogDefaultPath(dailyPath: string | null | undefined): string {
  const p = dailyPath || '';
  const i = p.lastIndexOf('/');
  return i >= 0 ? `${p.slice(0, i)}/BACKLOG.md` : 'BACKLOG.md';
}

// Lines from..to (inclusive) that can be moved: not headings, not blank.
export function movableLines(lines: string[], from: number, to: number): number[] {
  const picked: number[] = [];
  for (let i = from; i <= to && i < lines.length; i++) {
    if (lines[i].trim() && !/^\s*#/.test(lines[i])) picked.push(i);
  }
  return picked;
}

// The backlog note holds tasks for later years under "# 2027", "# 2028", ...
// Adds `moved` at the end of the year's section (created, in year order, when
// missing). Anything else in the note is left as it is.
export function addToBacklog(text: string | null | undefined, year: number, moved: string[]): string {
  const lines = text ? splitLines(text) : [];
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  const yearOf = (l: string): number | null => {
    const h = /^#(?!#)\s*(\d{4})\s*$/.exec(l);
    return h ? +h[1] : null;
  };
  const start = lines.findIndex((l) => yearOf(l) === year);
  if (start >= 0) {
    let end = start + 1;
    while (end < lines.length && !/^#(?!#)\s/.test(lines[end])) end++;
    let at = end;
    while (at > start + 1 && !lines[at - 1].trim()) at--;
    lines.splice(at, 0, ...moved);
  } else {
    let at = lines.findIndex((l) => (yearOf(l) ?? -Infinity) > year);
    if (at < 0) at = lines.length;
    const block = [`# ${year}`, ...moved];
    if (at > 0 && lines[at - 1].trim()) block.unshift('');
    if (at < lines.length) block.push('');
    lines.splice(at, 0, ...block);
  }
  return lines.join('\n') + '\n';
}

// Takes lines from..to out of TODO DAILY for the backlog. Returns
// { text, moved } or null when there is nothing to move.
export function takeLinesForBacklog(text: string, from: number, to: number): { text: string; moved: string[] } | null {
  const lines = splitLines(text);
  const picked = movableLines(lines, from, to);
  if (!picked.length) return null;
  const drop = new Set(picked);
  return { text: lines.filter((_, i) => !drop.has(i)).join('\n'), moved: picked.map((i) => lines[i]) };
}

// Moves lines from..to (inclusive, headings and blank lines skipped) to the
// "BEZ DATY" block of the month after the one they sit in (never earlier than
// the month after today). Returns the new text, or null when nothing moved.
export function moveLinesToNextMonth(text: string, from: number, to: number, today: YMD, lang: LangCode): { text: string; count: number; target: YM } | null {
  const lines = splitLines(text);
  const picked = movableLines(lines, from, to);
  if (!picked.length) return null;
  let base = monthAtLine(lines, from, today) || { y: today.y, m: today.m };
  if (dateNum(base.y, base.m, 1) < dateNum(today.y, today.m, 1)) base = { y: today.y, m: today.m };
  const target = nextMonthOf(base.y, base.m);
  const moved = picked.map((i) => lines[i]);
  const drop = new Set(picked);
  const model = parseDaily(lines.filter((_, i) => !drop.has(i)).join('\n'), today, lang);
  for (const line of moved) placeLine(model, { ...target, undated: true }, line);
  return { text: serializeDaily(model), count: moved.length, target };
}

// decisions: Map itemId -> { action, date }. Missing items use their default.
// opts.spreadDays: how many days (from today) "spread" items are dealt over.
export function applyReview(model: DailyModel, review: Review, decisions: Map<string, Decision>, today: YMD, opts?: { spreadDays?: number }): ReviewResult {
  const todayN = dateNum(today.y, today.m, today.d);
  const spreadDays = Math.max(1, Math.min(31, Math.floor((opts && opts.spreadDays) || 7)));
  let spreadIdx = 0;
  const target = (action: ReviewAction, date?: string): MoveTarget | null => {
    if (action === 'spread') return addDays(today, spreadIdx++ % spreadDays);
    return resolveTarget(action, date, today);
  };
  const moves: { t: MoveTarget; line: string }[] = [];
  const result: ReviewResult = { moved: 0, deleted: 0, removedBlocks: 0, skipped: [] };
  for (const b of review.blocks) {
    const sec = model.months.get(b.secKey);
    if (!sec) continue;
    const holder: Day | Extra | undefined = b.kind === 'day' ? sec.days.get(b.d) : sec.extras.find((e) => e.name === b.name);
    if (!holder) continue;
    const drop = new Set<string>();
    for (const it of b.items) {
      const dec: Decision = decisions.get(it.id) || { action: it.default };
      const action = it.type === 'done' ? 'delete' : dec.action;
      if (action === 'keep') continue;
      if (action === 'delete') {
        drop.add(it.line);
        result.deleted++;
        continue;
      }
      const t = target(action, dec.date);
      if (!t) continue; // no date picked: leave it where it is
      drop.add(it.line);
      moves.push({ t, line: it.line });
    }
    holder.lines = holder.lines.filter((l) => !drop.has(l));
    if (!holder.lines.some((l) => l.trim())) {
      if (b.kind === 'day') sec.days.delete(b.d);
      else sec.extras = sec.extras.filter((e) => e !== holder);
      result.removedBlocks++;
    }
  }
  for (const o of review.overdue) {
    const dec: Decision = decisions.get(o.id) || { action: 'later' };
    if (dec.action === 'skip') {
      result.skipped.push(o.key);
      continue;
    }
    const t = target(dec.action, dec.date);
    if (t) moves.push({ t, line: o.line });
  }
  for (const mv of moves) {
    placeLine(model, mv.t, mv.line);
    result.moved++;
  }
  for (const [k, s] of [...model.months.entries()]) {
    const ended = dateNum(s.y, s.m, daysInMonth(s.y, s.m)) < todayN;
    if (ended && s.days.size === 0 && s.extras.length === 0 && !s.intro.some((l) => l.trim())) {
      model.months.delete(k);
    }
  }
  return result;
}
