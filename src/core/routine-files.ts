// New routine files: templates and paths.

import { DEFAULT_LANG, fromDate, langOf, pad2 } from './common';
import type { LangCode, RoutineKindName, SettingItem, SettingValue, YMD } from './types';

interface RoutineExamples {
  head: string;
  reminder: string;
  disable: string;
  weekly: string[];
  monthly: string[];
  yearly: string[];
  holidays: string[];
}

// --- new routine files -----------------------------------------------------

export const ROUTINE_KINDS: RoutineKindName[] = ['weekly', 'monthly', 'yearly', 'holidays'];
export const ROUTINE_LABEL: Record<RoutineKindName, string> = { weekly: 'setWeeklyPath', monthly: 'setMonthlyPath', yearly: 'setYearlyPath', holidays: 'routineHolidays' };
export const ROUTINE_SETTING: Record<RoutineKindName, 'weeklyPath' | 'monthlyPath' | 'yearlyPath' | 'holidaysPath'> = { weekly: 'weeklyPath', monthly: 'monthlyPath', yearly: 'yearlyPath', holidays: 'holidaysPath' };

// Example block at the bottom of a new routine file, inside a comment so the
// plugin does not read it. {work} is the work tag from the settings. The texts
// must not contain "%%": it would close the comment around the example.
export const ROUTINE_EXAMPLES: Record<LangCode, RoutineExamples> = {
  pl: {
    head: 'PRZYKŁAD. To tylko przykład, możesz go dowolnie usunąć (razem z linią --- nad nim).',
    reminder: 'Po każdej zmianie w tym pliku uruchom komendę „Rozpisz rutyny” i wybierz miesiąc. Dopiero wtedy zmiany trafią do {note}.',
    disable: 'Żeby wyłączyć linię bez usuwania, ustaw w niej kursor (albo zaznacz kilka linii) i naciśnij Ctrl+/ (Cmd+/ na Macu). Linia stanie się komentarzem, który wtyczka pomija. Ponowne Ctrl+/ włącza ją z powrotem.',
    weekly: [
      'Wpisz zadania pod nagłówkiem dnia tygodnia, jedno w linii. Wtyczka dopisze je do każdego takiego dnia w planie:',
      '',
      '## PONIEDZIAŁEK',
      'pranie',
      'praca {work}',
      'co 2 od {date} odkurzanie',
      '',
      'Linie z tagiem {work} wtyczka pomija w dni wolne (tag zmienisz w ustawieniach).',
      '„co 2 od {date}” to co drugi poniedziałek, licząc od pierwszego poniedziałku od tej daty. Datę wpisz zawsze z rokiem, zamiast 2 może być inna liczba tygodni.',
      'Po dodaniu lub zmianie zadań uruchom komendę „Rozpisz rutyny” i wybierz miesiąc. W bieżącym miesiącu zmiana obowiązuje od dziś.',
    ],
    monthly: [
      'Jedno zadanie w linii: - [ ], dzień miesiąca i treść. Zadanie pojawi się w planie w tym dniu każdego miesiąca:',
      '',
      '- [ ] 10 Zapłać czynsz',
      '- [ ] 28 Zapłać za telefon',
      '',
      'Dzień 31 w krótszym miesiącu trafi na jego ostatni dzień.',
      'Odhaczenie zadania w planie odhacza je także tutaj. Na początku nowego miesiąca wtyczka odznacza wszystkie.',
      'Po dodaniu lub zmianie zadań uruchom komendę „Rozpisz rutyny” i wybierz miesiąc. W bieżącym miesiącu zmiana obowiązuje od dziś.',
    ],
    yearly: [
      'Zadania wpisz jako - [ ] pod nazwą miesiąca. Z datą DD.MM trafią na ten dzień, bez daty do bloku BEZ DATY tego miesiąca:',
      '',
      '## MARZEC',
      '- [ ] 15.03 Przegląd samochodu',
      '- [ ] Zaplanuj wakacje',
      '',
      'Odhaczenie zadania w planie odhacza je także tutaj. W nowym roku wtyczka odznacza wszystkie.',
      'Po dodaniu nowych zadań uruchom komendę „Rozpisz rok”. Wtyczka dopisze je do miesięcy, które są już w planie.',
    ],
    holidays: [
      'Jeden wpis w linii: data i opis. Wpis pojawi się w planie w tym dniu:',
      '',
      '24.12 Wigilia #wolne',
      '11.07.2027 Wesele Ani',
      '01.08-14.08 Urlop #wolne',
      'WIELKANOC+60 Boże Ciało #wolne',
      'OSTATNIA NIEDZIELA 10 Zmiana czasu na zimowy',
      '- [ ] 20.12 Kup prezenty',
      '',
      'DD.MM to data co roku, DD.MM.RRRR tylko w tym roku, DD.MM-DD.MM zakres dni.',
      'WIELKANOC i ADWENT (pierwsza niedziela Adwentu) można przesunąć o dni, np. WIELKANOC+60 albo ADWENT-1.',
      'Dzień tygodnia w miesiącu: OSTATNIA NIEDZIELA 03 to ostatnia niedziela marca, 2 NIEDZIELA 05 druga niedziela maja, NIEDZIELA PRZED 24.12 ostatnia niedziela przed tym dniem. Też z przesunięciem, np. NIEDZIELA PRZED 24.12-7.',
      'Tag #wolne oznacza dzień wolny: nagłówek dnia w planie dostaje „- WOLNE”, a linie z tagiem {work} są wtedy pomijane.',
      'Wpis zaczynający się od - [ ] jest zadaniem do odhaczenia, pozostałe są informacją.',
      'Po dodaniu nowych wpisów uruchom komendę „Rozpisz rok”. Wtyczka dopisze je do miesięcy, które są już w planie.',
    ],
  },
  en: {
    head: 'EXAMPLE. This is only an example, delete it whenever you like (with the --- line above it).',
    reminder: 'After every change to this file, run the command "Fill in routines" and pick a month. Only then do the changes reach {note}.',
    disable: 'To switch a line off without deleting it, put the cursor on it (or select several lines) and press Ctrl+/ (Cmd+/ on a Mac). The line becomes a comment, which the plugin skips. Press Ctrl+/ again to switch it back on.',
    weekly: [
      'Write tasks under a weekday heading, one per line. The plugin adds them to every such day in the plan:',
      '',
      '## MONDAY',
      'laundry',
      'work {work}',
      'every 2 from {date} vacuuming',
      '',
      'Lines with the {work} tag are skipped on days off (change the tag in the settings).',
      '"every 2 from {date}" means every second Monday, counted from the first Monday on or after that date. Always write the date with the year; any number of weeks works in place of 2.',
      'After adding or changing tasks, run the command "Fill in routines" and pick a month. In the current month the change applies from today.',
    ],
    monthly: [
      'One task per line: - [ ], the day of the month and the text. The task appears in the plan on that day of every month:',
      '',
      '- [ ] 10 Pay the rent',
      '- [ ] 28 Pay the phone bill',
      '',
      'Day 31 goes to the last day of a shorter month.',
      'Ticking a task in the plan ticks it here too. At the start of a new month the plugin unticks them all.',
      'After adding or changing tasks, run the command "Fill in routines" and pick a month. In the current month the change applies from today.',
    ],
    yearly: [
      'Write tasks as - [ ] under a month name. With a DD.MM date they go to that day, without one to that month\'s NO DATE block:',
      '',
      '## MARCH',
      '- [ ] 15.03 Car inspection',
      '- [ ] Plan the holidays',
      '',
      'Ticking a task in the plan ticks it here too. In a new year the plugin unticks them all.',
      'After adding new tasks, run the command "Fill in the year". The plugin adds them to the months already in the plan.',
    ],
    holidays: [
      'One entry per line: a date and a description. The entry appears in the plan on that day:',
      '',
      '25.12 Christmas Day #dayoff',
      '11.07.2027 Anna\'s wedding',
      '01.08-14.08 Holiday leave #dayoff',
      'EASTER-2 Good Friday #dayoff',
      '4 THURSDAY 11 Thanksgiving',
      '- [ ] 20.12 Buy presents',
      '',
      'DD.MM is a date every year, DD.MM.YYYY only that year, DD.MM-DD.MM a range of days.',
      'EASTER and ADVENT (the first Sunday of Advent) can be shifted by days, e.g. EASTER+60 or ADVENT-1.',
      'A weekday in a month: LAST SUNDAY 03 is the last Sunday of March, 2 SUNDAY 05 the second Sunday of May, SUNDAY BEFORE 24.12 the last Sunday before that day. Shifts work too, e.g. SUNDAY BEFORE 24.12-7.',
      'The #dayoff tag marks a day off: its heading in the plan gets "- DAY OFF" and lines with the {work} tag are skipped.',
      'An entry starting with - [ ] is a task to tick off, the others are information.',
      'After adding new entries, run the command "Fill in the year". The plugin adds them to the months already in the plan.',
    ],
  },
};

// Text of a new routine file: empty headings to write into (weekdays from
// Monday, months), then a rule and the commented-out example. Files without
// headings start with an empty line: "---" on line 1 would open frontmatter.
// Weekly and monthly routine files start with a reminder on line 2 (line 1
// stays empty: the cursor lands there and would show the comment's source).
export function routineTemplate(kind: RoutineKindName, lang: string, workTag?: string | null, dailyName?: string | null, today?: YMD): string {
  const t = today || fromDate(new Date());
  const date = `${pad2(t.d)}.${pad2(t.m)}.${t.y}`;
  const l = langOf(lang);
  const ex = ROUTINE_EXAMPLES[lang as LangCode] || ROUTINE_EXAMPLES[DEFAULT_LANG];
  const work = workTag || '#praca';
  let body: string[];
  if (kind === 'weekly') body = [1, 2, 3, 4, 5, 6, 0].flatMap((i) => [`## ${l.weekdays[i]}`, '']);
  else if (kind === 'yearly') body = l.months.flatMap((m) => [`## ${m}`, '']);
  else body = [''];
  if (kind === 'weekly' || kind === 'monthly') {
    const note = dailyName || (lang === 'pl' ? 'TODO DAILY' : 'the plan');
    body = ['', `%% ${ex.reminder.replace('{note}', note)} %%`, '', ...body];
  }
  const example = [ex.head, '', ...ex[kind], ex.disable].map((line) => line.replace(/\{work\}/g, work).replace(/\{date\}/g, date));
  return [...body, '', '---', '%%', ...example, '%%', ''].join('\n');
}

// "<folder of the daily note>/RUTYNY/RUTYNA TYGODNIOWA.md" (ROUTINES/... in English).
export function routineFilePath(kind: RoutineKindName, lang: string, dailyPath: string | null | undefined): string {
  const l = langOf(lang);
  const p = dailyPath || '';
  const i = p.lastIndexOf('/');
  const dir = i >= 0 ? `${p.slice(0, i)}/` : '';
  return `${dir}${l.routineFolder}/${l.routineFiles[kind]}.md`;
}

// A name for a new note typed by the user -> "Name.md", or null when it can
// not be a file name (empty, a folder separator or a character Obsidian
// does not allow in links).
export function noteFileName(name: string | null | undefined): string | null {
  const n = String(name || '').trim().replace(/\.md$/i, '').trim();
  if (!n || /[\\/:*?"<>|#^[\]]/.test(n) || n.startsWith('.')) return null;
  return `${n}.md`;
}

// Settings input -> stored value (null when not acceptable).
export function cleanSetting(item: Pick<SettingItem, 'type' | 'options' | 'min' | 'max'>, value: unknown): SettingValue | null {
  if (item.type === 'toggle') return !!value;
  if (item.type === 'dropdown') return typeof value === 'string' && Object.prototype.hasOwnProperty.call(item.options || {}, value) ? value : null;
  if (item.type === 'number') {
    const n = typeof value === 'number' ? value : parseInt(String(value), 10);
    return Number.isInteger(n) && n >= (item.min ?? -Infinity) && n <= (item.max ?? Infinity) ? n : null;
  }
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value).trim() : '';
}
