// @ts-nocheck -- typed in a later step of the TypeScript move
// Shared constants and helpers of the Obsidian part.

import { Notice } from 'obsidian';
import * as obsidian from 'obsidian';
import { fromDate } from '../core/common';

export const isMac = () => !!(obsidian.Platform && obsidian.Platform.isMacOS);

// Note language for a fresh install: Polish when Obsidian runs in Polish
// (getLanguage exists since 1.8.7), English otherwise.
export const appLanguage = () => (typeof obsidian.getLanguage === 'function' ? obsidian.getLanguage() : 'en');

// A fresh install has no files set: the setup dialog asks for the daily
// plan note, routine files are optional. Nothing is ever filled in by
// itself: months, routines and the year only on the user's command.
export const DEFAULT_SETTINGS = {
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
export const PATH_KEYS = ['dailyPath', 'weeklyPath', 'monthlyPath', 'yearlyPath', 'holidaysPath', 'backlogPath'];

export const todayNow = () => fromDate(new Date());
export const PLUGIN_NAME = 'Plain Planner';
export const notify = (msg) => new Notice(`${PLUGIN_NAME}: ${msg}`);
// Small plugin-name line on top of every dialog, so users know where it comes from.
export const brand = (el) => el.createDiv({ cls: 'plain-planner-brand', text: PLUGIN_NAME });
