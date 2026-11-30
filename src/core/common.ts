// @ts-nocheck -- typed in a later step of the TypeScript move
// Keywords of the note format, dates and small helpers.


// ---------------------------------------------------------------------------

// Keywords of the note format. Reading accepts every language at once (a
// note may mix them); writing uses the language chosen in the settings, kept
// on the parsed model as `model.lang`.
export const LANGS = {
  pl: {
    months: [
      'STYCZEŃ', 'LUTY', 'MARZEC', 'KWIECIEŃ', 'MAJ', 'CZERWIEC',
      'LIPIEC', 'SIERPIEŃ', 'WRZESIEŃ', 'PAŹDZIERNIK', 'LISTOPAD', 'GRUDZIEŃ',
    ],
    // Indexed like Date#getDay(): 0 = Sunday.
    weekdays: ['NIEDZIELA', 'PONIEDZIAŁEK', 'WTOREK', 'ŚRODA', 'CZWARTEK', 'PIĄTEK', 'SOBOTA'],
    undated: 'BEZ DATY',
    labels: { WOLNE: 'WOLNE', HANDLOWA: 'HANDLOWA' },
    marker: 'rutyna',
    routineFolder: 'RUTYNY',
    routineFiles: { weekly: 'RUTYNA TYGODNIOWA', monthly: 'RUTYNA MIESIĘCZNA', yearly: 'RUTYNA ROCZNA', holidays: 'ŚWIĘTA' },
  },
  en: {
    months: [
      'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
      'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
    ],
    weekdays: ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
    undated: 'NO DATE',
    labels: { WOLNE: 'DAY OFF', HANDLOWA: 'SHOPPING SUNDAY' },
    marker: 'routine',
    routineFolder: 'ROUTINES',
    routineFiles: { weekly: 'WEEKLY ROUTINE', monthly: 'MONTHLY ROUTINE', yearly: 'YEARLY ROUTINE', holidays: 'HOLIDAYS' },
  },
};
export const DEFAULT_LANG = 'pl';
export const langOf = (code) => LANGS[code] || LANGS[DEFAULT_LANG];
export const ALL_LANGS = Object.values(LANGS);
export const UNDATED_NAMES = new Set(ALL_LANGS.map((l) => l.undated));
export const DAY_OFF_RE = new RegExp(`(^|[\\s-])(${ALL_LANGS.map((l) => l.labels.WOLNE).join('|')})(?=$|[\\s-])`, 'i');
// Day labels are kept in their canonical (Polish) form in the plugin state and
// written to the note in the note language: 'WOLNE - HANDLOWA' -> 'DAY OFF - SHOPPING SUNDAY'.
// Also translates labels already written in another language; the user's own
// labels ("- wyjazd") pass through unchanged.
export function labelText(code, lang) {
  const l = langOf(lang).labels;
  const canon = (part) => {
    const up = part.trim().toUpperCase();
    for (const other of ALL_LANGS) {
      for (const k of Object.keys(other.labels)) if (other.labels[k] === up) return k;
    }
    return null;
  };
  return code.split(' - ').map((c) => {
    const k = canon(c);
    return k ? l[k] : c;
  }).join(' - ');
}

export const pad2 = (n) => String(n).padStart(2, '0');
export const dateNum = (y, m, d) => y * 10000 + m * 100 + d;
export const daysInMonth = (y, m) => new Date(y, m, 0).getDate();
export const weekdayOf = (y, m, d) => new Date(y, m - 1, d).getDay();
export const monthKey = (y, m) => `${y}-${pad2(m)}`;

export function fromDate(x) {
  return { y: x.getFullYear(), m: x.getMonth() + 1, d: x.getDate() };
}
export function addDays(t, n) {
  return fromDate(new Date(t.y, t.m - 1, t.d + n));
}
export function parseIso(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}
export function toIso(t) {
  return `${t.y}-${pad2(t.m)}-${pad2(t.d)}`;
}
export function normName(s) {
  return s.replace(/[*_:#]/g, '').trim().toUpperCase();
}
export function nameIndex(s, list) {
  const n = normName(s);
  for (const l of ALL_LANGS) {
    const i = l[list].indexOf(n);
    if (i >= 0) return i;
  }
  return -1;
}
export function monthFromName(s) {
  return nameIndex(s, 'months') + 1;
}
// A month header of TODO DAILY: "GRUDZIEŃ 2027" (or, in older notes, just
// "GRUDZIEŃ"). Returns { m, y } with y null when no year is written, or null.
export function monthHeaderInfo(s) {
  const hm = /^(.*?)\s+(\d{4})$/.exec(normName(s));
  const m = monthFromName(hm ? hm[1] : s);
  if (!m) return null;
  return { m, y: hm ? +hm[2] : null };
}
export function weekdayFromName(s) {
  return nameIndex(s, 'weekdays');
}
export function splitLines(text) {
  return text.replace(/\r\n/g, '\n').split('\n');
}
export function trimBlank(lines) {
  let a = 0;
  let b = lines.length;
  while (a < b && !lines[a].trim()) a++;
  while (b > a && !lines[b - 1].trim()) b--;
  return lines.slice(a, b);
}
export function appendLine(lines, line) {
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  lines.push(line);
}

// Where no year is written (a day heading outside its month, an older month
// header), a DD.MM date belongs to whichever year puts it closest to today
// (a rolling +/- 6 month window).
export function resolveYear(m, d, today) {
  const t = new Date(today.y, today.m - 1, today.d).getTime();
  let best = today.y;
  let bestDiff = Infinity;
  for (const y of [today.y - 1, today.y, today.y + 1]) {
    const diff = Math.abs(new Date(y, m - 1, d).getTime() - t);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = y;
    }
  }
  return best;
}
