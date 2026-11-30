// @ts-nocheck -- typed in a later step of the TypeScript move
// Routine lines inside the daily plan (the hidden %%routine:...%% marker).

import { langOf } from './common';

// --- routine lines inside TODO DAILY ---------------------------------------

export const CHECKBOX_RE = /^\s*[-*+]\s+\[([^\]])\]\s*/;
// Kinds: M = monthly routine, R = yearly routine, S = holiday file (ŚWIĘTA).
// The marker word follows the note language (rutyna / routine); both are read.
export const MARKER_RE = /\s*%%(?:rutyna|routine):([MRS]):([^:%]+):([^%]+)%%\s*$/;

export function makeMarker(kind, period, ref, lang) {
  return `%%${langOf(lang).marker}:${kind}:${period}:${ref}%%`;
}
export function makeRoutineLine(kind, period, ref, text, lang) {
  return `- [ ] ${text} ${makeMarker(kind, period, ref, lang)}`;
}
export function routineKey(kind, period, ref, text) {
  return [kind, period, ref, text].join('|');
}
export function parseRoutineLine(line) {
  const cb = CHECKBOX_RE.exec(line);
  if (!cb) return null;
  const mk = MARKER_RE.exec(line);
  if (!mk) return null;
  const text = line.slice(cb[0].length, mk.index).trim();
  return {
    checked: cb[1].toLowerCase() === 'x',
    kind: mk[1],
    period: mk[2],
    ref: mk[3],
    text,
    key: routineKey(mk[1], mk[2], mk[3], text),
  };
}
// Any line carrying a routine marker, checkbox or not (holidays are plain text).
export function parseMarkedLine(line) {
  const r = parseRoutineLine(line);
  if (r) return r;
  const mk = MARKER_RE.exec(line);
  if (!mk) return null;
  const text = line.slice(0, mk.index).trim();
  return { checked: null, kind: mk[1], period: mk[2], ref: mk[3], text, key: routineKey(mk[1], mk[2], mk[3], text) };
}
export function isDoneCheckbox(line) {
  const cb = CHECKBOX_RE.exec(line);
  return !!cb && cb[1].toLowerCase() === 'x';
}
export function displayText(line) {
  return line.replace(MARKER_RE, '').replace(CHECKBOX_RE, '').trim();
}
