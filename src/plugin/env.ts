// Shared constants, types and helpers of the Obsidian part.

import { Notice, Platform, getLanguage, requireApiVersion } from 'obsidian';
import { fromDate } from '../core/common';
import type { WeekAlertState } from '../core/week-alert';
import type { LangCode, Marks, MonthlySnapshot, PlanState, RoutineMonth, WeeklySnapshot, YMD } from '../core/types';

export const isMac = (): boolean => !!(Platform && Platform.isMacOS);

// Note language for a fresh install: Polish when Obsidian runs in Polish
// (getLanguage exists since 1.8.7), English otherwise.
export const appLanguage = (): string => (requireApiVersion('1.8.7') ? getLanguage() : 'en');

export interface Settings {
  uiLanguage: string;
  noteLanguage: LangCode;
  dailyPath: string;
  weeklyPath: string;
  monthlyPath: string;
  yearlyPath: string;
  holidaysPath: string;
  backlogPath: string;
  workTag: string;
  autoReview: boolean;
  weekAlert: boolean;
  spreadDays: number;
}
export type SettingKey = keyof Settings;
export type PathKey = 'dailyPath' | 'weeklyPath' | 'monthlyPath' | 'yearlyPath' | 'holidaysPath' | 'backlogPath';

// A fresh install has no files set: the setup dialog asks for the daily
// plan note, routine files are optional. Nothing is ever filled in by
// itself: months, routines and the year only on the user's command.
export const DEFAULT_SETTINGS: Settings = {
  uiLanguage: 'auto',
  noteLanguage: 'en',
  dailyPath: '',
  weeklyPath: '',
  monthlyPath: '',
  yearlyPath: '',
  holidaysPath: '',
  backlogPath: '',
  workTag: '#praca',
  autoReview: true,
  weekAlert: true,
  spreadDays: 7,
};
export const MAX_BACKUPS = 20;
export const DEFAULT_DAILY = 'TODO DAILY';
export const PATH_KEYS: PathKey[] = ['dailyPath', 'weeklyPath', 'monthlyPath', 'yearlyPath', 'holidaysPath', 'backlogPath'];

// The last change the plugin made to the plan, for "Undo the last fill-in".
export interface UndoEntry {
  label: string;
  at: string;
  before: string;
  after: string;
  marks: Marks;
}
export type PluginState = PlanState & {
  legacyHolidayMonths: string[];
  legacyYearlyMonths: string[];
  lastMonthly: string | null;
  lastYearly: string | null;
  routineReminder: string | null;
  weekAlert: WeekAlertState | null;
  undo: UndoEntry | null;
};
// data.json as saved by this and older versions.
export interface SavedData {
  settings?: Partial<Settings>;
  filledDays?: string[];
  filledYearly?: string[];
  filledHolidays?: string[];
  placedHolidays?: string[];
  labeledDays?: string[];
  strippedDays?: string[];
  skippedYearly?: string[];
  placedYearly?: string[];
  lastMonthly?: string | null;
  lastYearly?: string | null;
  routineReminder?: string | null;
  weekAlert?: WeekAlertState | null;
  routineMonths?: Record<string, RoutineMonth>;
  undo?: UndoEntry | null;
  weeklySnapshot?: WeeklySnapshot;
  monthlySnapshot?: MonthlySnapshot;
}

export const todayNow = (): YMD => fromDate(new Date());
export const PLUGIN_NAME = 'Plain Planner';
export const notify = (msg: string): Notice => new Notice(`${PLUGIN_NAME}: ${msg}`);
// Small plugin-name line on top of every dialog, so users know where it comes from.
export const brand = (el: HTMLElement): HTMLDivElement => el.createDiv({ cls: 'plain-planner-brand', text: PLUGIN_NAME });
