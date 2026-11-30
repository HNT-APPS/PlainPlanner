// The command cheat sheet block.

import { langOf } from './common';
import { uiText } from './ui-text';

export interface Hotkey {
  modifiers?: string[];
  key?: string;
}
// Contents of .obsidian/hotkeys.json: command id -> hotkeys.
export type HotkeyMap = Record<string, Hotkey[] | null>;
export interface CheatRow {
  label: string;
  combos: string[][];
  after: string | null;
}

// --- command cheat sheet ----------------------------------------------------------

// A new daily note starts with a ```plain-planner``` code block. The plugin
// draws it as a small collapsible list of the commands and their current
// hotkeys, in the interface language, so the note itself never needs to be
// rewritten. The user may delete the block. Without the plugin it shows as
// a plain code block holding one line of explanation.
export const CHEAT_COMMANDS: [string, string][] = [
  ['generate-month', 'cmdGenerateMonth'],
  ['fill-routines', 'cmdFillRoutines'],
  ['undo-last', 'cmdUndoLast'],
  ['review', 'cmdReview'],
  ['forget-filled', 'cmdForget'],
  ['move-next-month', 'cmdMoveNextMonth'],
  ['move-to-backlog', 'cmdMoveBacklog'],
  ['week-alert', 'cmdWeekAlert'],
  ['yearly-rest', 'cmdYearlyRest'],
  ['create-routine', 'cmdCreateRoutine'],
  ['run-now', 'cmdRunNow'],
];
export const PLUGIN_ID = 'plain-planner';
export const CHEAT_BLOCK = 'plain-planner';
export const PALETTE_ID = 'command-palette:open';
export const PALETTE_DEFAULT: Hotkey[] = [{ modifiers: ['Mod'], key: 'P' }];

// { modifiers: ['Mod', 'Shift'], key: 'M' } -> ['Ctrl', 'Shift', 'M'] (Cmd on macOS).
export function hotkeyParts(hk: Hotkey, isMac: boolean): string[] {
  const names: Record<string, string> = { Mod: isMac ? 'Cmd' : 'Ctrl', Ctrl: 'Ctrl', Meta: isMac ? 'Cmd' : 'Win', Alt: isMac ? 'Option' : 'Alt', Shift: 'Shift' };
  const order = ['Mod', 'Ctrl', 'Meta', 'Alt', 'Shift'];
  const mods = (hk.modifiers || []).slice().sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((m) => names[m] || m);
  const key = hk.key && hk.key.length === 1 ? hk.key.toUpperCase() : hk.key;
  return [...mods, key].filter((p): p is string => !!p);
}
export function formatHotkey(hk: Hotkey, isMac: boolean): string {
  return hotkeyParts(hk, isMac).join(' + ');
}

// Hotkeys of a command from .obsidian/hotkeys.json (an entry there replaces
// the default; the plugin sets no defaults of its own).
export function hotkeysOf(hotkeys: HotkeyMap | null | undefined, id: string): Hotkey[] {
  if (hotkeys && Object.prototype.hasOwnProperty.call(hotkeys, id)) return hotkeys[id] || [];
  return id === PALETTE_ID ? PALETTE_DEFAULT : [];
}

// Rows of the sheet: { label, combos: [['Ctrl', 'P'], ...], after }.
export function cheatEntries(lang: string, noteLang: string, hotkeys: HotkeyMap | null | undefined, isMac: boolean, year: number): CheatRow[] {
  const combos = (id: string) => hotkeysOf(hotkeys, id).map((h) => hotkeyParts(h, isMac));
  const undated = langOf(noteLang).undated;
  const rows: CheatRow[] = [{ label: uiText(lang, 'cheatPaletteName'), combos: combos(PALETTE_ID), after: uiText(lang, 'cheatPaletteAfter') }];
  for (const [id, key] of CHEAT_COMMANDS) {
    const menu = id === 'move-next-month' || id === 'move-to-backlog';
    const after = menu ? uiText(lang, 'cheatMenuAfter') : null;
    rows.push({ label: uiText(lang, key, { undated, year }), combos: combos(`${PLUGIN_ID}:${id}`), after });
  }
  return rows;
}

// Start of a new daily note: an empty line, the cheat sheet block, then a
// rule. Obsidian opens a note with the cursor on line 1; in live preview a
// cursor on the block's fence shows its source instead of the sheet, so the
// block starts on line 2. The blank line before "---" matters too: "---"
// right under a text line would turn it into a heading.
export function cheatSheetBlock(lang: string): string {
  return ['', '```' + CHEAT_BLOCK, uiText(lang, 'cheatFallback'), '```', '', '---', ''].join('\n');
}
