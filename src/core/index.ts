// @ts-nocheck -- typed in a later step of the TypeScript move
// Everything pure, exported for the tests.

import { CHEAT_BLOCK, CHEAT_COMMANDS, cheatEntries, cheatSheetBlock, formatHotkey } from './cheat-sheet';
import { LANGS, addDays, labelText, monthHeaderInfo, monthKey, pad2, parseIso, resolveYear, toIso } from './common';
import { parseDaily, routinePresence, serializeDaily } from './daily-model';
import { addYearSkeleton, fillNewEntries, fillRoutines, forgetMonthIfAbsent, generateYearlyRest, migrateFilledHolidays, migrateFilledYearly, newState, restoreMarks, snapshotMarks, stripWorkOnDaysOff, writeOutMonth, yearMonths } from './fill';
import { ACTIONS, addToBacklog, applyReview, backlogDefaultPath, collectReview, moveLinesToNextMonth, reviewNeeded, takeLinesForBacklog } from './review';
import { applyMonthlyChange, applyWeeklyChange, legacyRoutineMonths, monthlySnapshot, weeklySnapshot } from './routine-edits';
import { ROUTINE_KINDS, cleanSetting, noteFileName, routineFilePath, routineTemplate } from './routine-files';
import { parseRoutineLine } from './routine-lines';
import { adventOf, computeCalendar, easterOf, everyRule, maskComments, parseHolidays, parseMonthly, parseSources, parseWeekly, parseYearly, setLineChecked, uncheckAll, weekdayRuleDate, weeklyOn } from './sources';
import { applySyncMonthly, applySyncYearly, checkboxStates, diffStates } from './sync';
import { UI, UI_LANG_SETTINGS, resolveUiLang, uiDayHead, uiMonth, uiText, uiWeekday } from './ui-text';
import { shouldShowWeekAlert, weekAhead, weekSignature, weekStart } from './week-alert';

export const core = {
  LANGS, ACTIONS, labelText,
  UI, UI_LANG_SETTINGS, resolveUiLang, uiText, uiMonth, uiWeekday, uiDayHead,
  CHEAT_COMMANDS, CHEAT_BLOCK, formatHotkey, cheatEntries, cheatSheetBlock, noteFileName,
  ROUTINE_KINDS, routineTemplate, routineFilePath, maskComments,
  pad2, monthKey, addDays, toIso, parseIso, resolveYear,
  parseWeekly, parseMonthly, parseYearly, parseHolidays, parseSources,
  easterOf, adventOf, weekdayRuleDate, everyRule, weeklyOn, computeCalendar, migrateFilledHolidays, stripWorkOnDaysOff, setLineChecked, uncheckAll,
  parseDaily, serializeDaily, parseRoutineLine, routinePresence,
  newState, snapshotMarks, restoreMarks, writeOutMonth, fillRoutines, generateYearlyRest, fillNewEntries, migrateFilledYearly, addYearSkeleton, addToBacklog, takeLinesForBacklog, backlogDefaultPath, yearMonths, monthHeaderInfo, forgetMonthIfAbsent,
  collectReview, reviewNeeded, applyReview, moveLinesToNextMonth,
  weeklySnapshot, monthlySnapshot, weekStart, weekAhead, weekSignature, shouldShowWeekAlert, legacyRoutineMonths, applyWeeklyChange, applyMonthlyChange,
  checkboxStates, diffStates, applySyncMonthly, applySyncYearly,
  cleanSetting,
};
