// The daily plan note as a model: months, days, undated blocks.

import { DEFAULT_LANG, UNDATED_NAMES, daysInMonth, labelText, langOf, monthHeaderInfo, monthKey, normName, pad2, resolveYear, splitLines, trimBlank, weekdayFromName, weekdayOf } from './common';
import { parseMarkedLine } from './routine-lines';
import type { DailyModel, Day, Extra, LangCode, Section, YMD } from './types';

// --- TODO DAILY model -------------------------------------------------------

export function getSection(model: DailyModel, y: number, m: number, create: true): Section;
export function getSection(model: DailyModel, y: number, m: number, create: boolean): Section | null;
export function getSection(model: DailyModel, y: number, m: number, create: boolean): Section | null {
  const k = monthKey(y, m);
  let s = model.months.get(k);
  if (!s && create) {
    s = { y, m, header: null as string | null, intro: [], days: new Map(), extras: [] };
    model.months.set(k, s);
  }
  return s || null;
}
export function ensureSection(model: DailyModel, y: number, m: number): Section {
  let s = getSection(model, y, m, false);
  if (!s) {
    s = getSection(model, y, m, true);
    s.header = `## **${langOf(model.lang).months[m - 1]} ${y}**`;
  }
  return s;
}
export function ensureDay(model: DailyModel, y: number, m: number, d: number): Day {
  const s = ensureSection(model, y, m);
  let day = s.days.get(d);
  if (!day) {
    day = { lines: [], label: '' };
    s.days.set(d, day);
  }
  return day;
}
export function ensureExtra(sec: Section, name: string): Extra {
  let e = sec.extras.find((x) => x.name === name);
  if (!e) {
    e = { heading: `### ${name}`, name, lines: [] };
    sec.extras.push(e);
  }
  return e;
}

// The month's "BEZ DATY" / "NO DATE" block, whichever language it is in.
export function undatedExtra(model: DailyModel, y: number, m: number): Extra {
  const sec = ensureSection(model, y, m);
  return sec.extras.find((x) => UNDATED_NAMES.has(x.name)) || ensureExtra(sec, langOf(model.lang).undated);
}

// The note is: the user's text (preamble), the plan (month sections) and,
// from the first "#" / "##" heading under the plan that is not a month name,
// the user's text again (tail). Preamble and tail are never changed.
export function parseDaily(text: string, today: YMD, lang?: LangCode): DailyModel {
  const model: DailyModel = { preamble: [], months: new Map(), tail: [], lang: lang || DEFAULT_LANG };
  let target = model.preamble;
  let curSec: Section | null = null;
  for (const line of splitLines(text)) {
    if (target === model.tail) {
      target.push(line);
      continue;
    }
    const mh = /^##(?!#)\s*(.*)$/.exec(line);
    const mi = mh && monthHeaderInfo(mh[1]);
    if (curSec && /^#{1,2}\s+\S/.test(line) && !mi) {
      target = model.tail;
      target.push(line);
      continue;
    }
    if (mi) {
      const m = mi.m;
      const sec = getSection(model, mi.y || resolveYear(m, 15, today), m, true);
      if (!sec.header) sec.header = line;
      curSec = sec;
      target = sec.intro;
      continue;
    }
    const dh = /^###(?!#)\s*(\d{1,2})\.(\d{1,2})\.?(\s.*)?$/.exec(line);
    if (dh) {
      const d = +dh[1];
      const m = +dh[2];
      if (m >= 1 && m <= 12 && d >= 1) {
        // A day under its own month takes that month's year.
        const y: number = curSec && curSec.m === m ? curSec.y : resolveYear(m, d, today);
        if (d <= daysInMonth(y, m)) {
          const sec: Section = getSection(model, y, m, true);
          let day = sec.days.get(d);
          if (!day) {
            day = { lines: [], label: headingLabel(dh[3] || '') };
            sec.days.set(d, day);
          }
          curSec = sec;
          target = day.lines;
          continue;
        }
      }
    }
    const oh = /^###(?!#)\s*(.*)$/.exec(line);
    if (oh && curSec) {
      const name = normName(oh[1]);
      let e = curSec.extras.find((x) => x.name === name);
      if (!e) {
        e = { heading: line, name, lines: [] };
        curSec.extras.push(e);
      }
      target = e.lines;
      continue;
    }
    target.push(line);
  }
  return model;
}

// Whatever follows the weekday in a day heading ("- WOLNE", "- HANDLOWA" or
// the user's own note) is kept as the day's label.
export function headingLabel(rest: string): string {
  let r = rest.trim();
  const first = r.split(/\s+/)[0] || '';
  if (first && weekdayFromName(first) >= 0) r = r.slice(first.length).trim();
  return r.replace(/^[-–—]\s*/, '').trim();
}

export function dayHeading(y: number, m: number, d: number, label: string, lang: string): string {
  const base = `### ${pad2(d)}.${pad2(m)} ${langOf(lang).weekdays[weekdayOf(y, m, d)]}`;
  return label ? `${base} - ${label}` : base;
}

// A month header always carries its year ("## **GRUDZIEŃ 2027**"), since a
// note can hold more than 12 months ahead. One already in the note language
// with the year is kept exactly as written; others are rewritten, keeping bold.
export function monthHeader(sec: Section & { header: string }, lang: string): string {
  const name = `${langOf(lang).months[sec.m - 1]} ${sec.y}`;
  const text = sec.header.replace(/^##\s*/, '');
  if (normName(text) === name) return sec.header;
  return text.includes('**') ? `## **${name}**` : `## ${name}`;
}

export function serializeDaily(model: DailyModel): string {
  const out: string[] = [];
  const block = (lines: string[]) => {
    const c = trimBlank(lines);
    if (c.length) out.push(...c, '');
  };
  block(model.preamble);
  for (const k of [...model.months.keys()].sort()) {
    const s = model.months.get(k)!;
    if (s.header !== null) {
      if (out.length && out[out.length - 1].trim()) out.push('');
      out.push(monthHeader(s as Section & { header: string }, model.lang));
    }
    block(s.intro);
    for (const d of [...s.days.keys()].sort((a, b) => a - b)) {
      const day = s.days.get(d)!;
      out.push(dayHeading(s.y, s.m, d, labelText(day.label, model.lang), model.lang));
      block(day.lines);
    }
    for (const e of s.extras) {
      const undated = langOf(model.lang).undated;
      out.push(UNDATED_NAMES.has(e.name) && e.name !== undated ? `### ${undated}` : e.heading);
      block(e.lines);
    }
  }
  if (model.tail.length) {
    while (out.length && !out[out.length - 1].trim()) out.pop();
    if (out.length) out.push('');
    out.push(...model.tail);
  }
  while (out.length && !out[out.length - 1].trim()) out.pop();
  // Obsidian opens a note with the cursor on line 1. A code block there (the
  // cheat sheet) would show its source in live preview, so keep line 1 empty.
  if (out.length && /^\s*(```|~~~)/.test(out[0])) out.unshift('');
  return out.join('\n') + '\n';
}

export function forEachLine(model: DailyModel, fn: (line: string) => void): void {
  model.preamble.forEach(fn);
  for (const s of model.months.values()) {
    s.intro.forEach(fn);
    for (const d of s.days.values()) d.lines.forEach(fn);
    s.extras.forEach((e) => e.lines.forEach(fn));
  }
}
export function routinePresence(model: DailyModel): Set<string> {
  const keys = new Set<string>();
  forEachLine(model, (l) => {
    const r = parseMarkedLine(l);
    if (r) keys.add(r.key);
  });
  return keys;
}
