// Dialogs: setup, week alert, undo, confirm, pickers.

import { App, Modal, SuggestModal } from 'obsidian';
import { addDays, fromDate, pad2, toIso } from '../core/common';
import { ROUTINE_LABEL, noteFileName } from '../core/routine-files';
import { UI, capitalise, uiDayHead, uiMonth, uiText } from '../core/ui-text';
import { LABEL_KEY } from './cheat-sheet-view';
import { DEFAULT_DAILY, PLUGIN_NAME, brand, todayNow } from './env';
import type { UndoEntry } from './env';
import type { PlainPlannerPlugin } from './plugin';
import type { TextVars } from '../core/ui-text';
import type { LangCode, RoutineKindName, YMD } from '../core/types';
import type { WeekDay } from '../core/week-alert';

export type WeekChoice = 'ok' | 'tomorrow' | null;

// First run (or the daily note is gone): language + name of the new daily
// plan note. `done(path, lang)`; path is null when closed without creating.
export class SetupModal extends Modal {
  plugin: PlainPlannerPlugin;
  missingPath: string | null;
  done: (path: string | null, lang: LangCode) => void | Promise<void>;
  result: string | null;
  name: string;
  lang: LangCode;
  constructor(plugin: PlainPlannerPlugin, missingPath: string | null, done: (path: string | null, lang: LangCode) => void | Promise<void>) {
    super(plugin.app);
    this.plugin = plugin;
    this.missingPath = missingPath;
    this.done = done;
    this.result = null;
    this.name = DEFAULT_DAILY;
    // English unless this vault already uses another language.
    this.lang = plugin.settings.dailyPath && plugin.settings.noteLanguage in UI ? plugin.settings.noteLanguage : 'en';
  }
  override onOpen(): void {
    this.render();
  }
  render(): void {
    const { contentEl } = this;
    const t = (key: string, vars?: TextVars) => uiText(this.lang, key, vars);
    contentEl.empty();
    contentEl.addClass('plain-planner-setup');
    brand(contentEl);
    contentEl.createEl('h2', { text: t('setupTitle') });

    const langRow = contentEl.createDiv({ cls: 'plain-planner-setup-row' });
    langRow.createEl('strong', { text: t('setupLanguage') });
    const sel = langRow.createEl('select', { cls: 'dropdown' });
    for (const [value, label] of [['en', 'English'], ['pl', 'Polski']]) sel.createEl('option', { value, text: label });
    sel.value = this.lang;
    sel.addEventListener('change', () => {
      this.lang = sel.value === 'pl' ? 'pl' : 'en';
      this.render();
    });
    contentEl.createEl('p', { cls: 'plain-planner-note', text: t('setupLanguageDesc') });

    contentEl.createEl('p', { text: t('setupIntro') });
    if (this.missingPath) contentEl.createEl('p', { cls: 'plain-planner-warn', text: t('setupMissing', { path: this.missingPath }) });

    const nameRow = contentEl.createDiv({ cls: 'plain-planner-setup-row' });
    nameRow.createEl('strong', { text: t('setupName') });
    const input = nameRow.createEl('input', { type: 'text', cls: 'plain-planner-setup-name' });
    input.value = this.name;
    nameRow.createSpan({ cls: 'plain-planner-note', text: '.md' });
    const error = contentEl.createEl('p', { cls: 'plain-planner-warn' });

    const buttons = contentEl.createDiv({ cls: 'plain-planner-buttons' });
    const create = buttons.createEl('button', { text: t('setupCreateBtn'), cls: 'mod-cta' });
    const check = () => {
      this.name = input.value;
      const file = noteFileName(input.value);
      let msg = '';
      if (!file) msg = t('setupBadName');
      else if (this.app.vault.getAbstractFileByPath(file)) msg = t('setupExists', { file: file.replace(/\.md$/, '') });
      error.setText(msg);
      error.toggle(!!msg);
      create.disabled = !!msg;
      return msg ? null : file;
    };
    input.addEventListener('input', check);
    const submit = () => {
      const file = check();
      if (!file) return;
      this.result = file;
      this.close();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });
    create.addEventListener('click', submit);
    check();
    input.focus();
  }
  override onClose(): void {
    this.contentEl.empty();
    void this.done(this.result, this.lang);
  }
}

export class WeekAlertModal extends Modal {
  plugin: PlainPlannerPlugin;
  days: WeekDay[];
  today: YMD;
  resolve: (choice: WeekChoice) => void;
  choice: WeekChoice;
  constructor(plugin: PlainPlannerPlugin, days: WeekDay[], today: YMD, resolve: (choice: WeekChoice) => void) {
    super(plugin.app);
    this.plugin = plugin;
    this.days = days;
    this.today = today;
    this.resolve = resolve;
    this.choice = null;
  }
  override onOpen(): void {
    const { contentEl } = this;
    contentEl.addClass('plain-planner-week');
    brand(contentEl);
    const t = (key: string, vars?: TextVars) => this.plugin.t(key, vars);
    const lang = this.plugin.ui();
    contentEl.createEl('h3', { text: t('weekTitle') });
    const list = contentEl.createEl('ul', { cls: 'plain-planner-week-list' });
    const todayIso = toIso(this.today);
    const tomorrowIso = toIso(addDays(this.today, 1));
    for (const d of this.days) {
      const li = list.createEl('li');
      const when = d.iso === todayIso ? 'today' : d.iso === tomorrowIso ? 'tomorrow' : null;
      li.createEl('strong', { text: uiDayHead(lang, d.t, when) });
      const parts = d.events.map((e) => (e.task ? t('toDo', { text: e.text }) : e.text));
      for (const l of d.label.split(' - ').filter(Boolean)) {
        const key = LABEL_KEY[l];
        parts.push(key ? t(key) : l.toLowerCase());
      }
      li.appendText(` – ${parts.join(' · ')}`);
    }
    const buttons = contentEl.createDiv({ cls: 'plain-planner-buttons' });
    const add = (text: string, choice: WeekChoice, cta?: boolean) => {
      const b = buttons.createEl('button', { text, cls: cta ? 'mod-cta' : '' });
      b.addEventListener('click', () => {
        this.choice = choice;
        this.close();
      });
    };
    add(t('remindTomorrow'), 'tomorrow');
    add(t('ok'), 'ok', true);
  }
  override onClose(): void {
    this.contentEl.empty();
    this.resolve(this.choice);
  }
}

export class UndoConfirmModal extends Modal {
  plugin: PlainPlannerPlugin;
  undo: UndoEntry;
  editedSince: boolean;
  resolve: (ok: boolean) => void;
  ok: boolean;
  constructor(plugin: PlainPlannerPlugin, undo: UndoEntry, editedSince: boolean, resolve: (ok: boolean) => void) {
    super(plugin.app);
    this.plugin = plugin;
    this.undo = undo;
    this.editedSince = editedSince;
    this.resolve = resolve;
    this.ok = false;
  }
  override onOpen(): void {
    const { contentEl } = this;
    const t = (key: string, vars?: TextVars) => this.plugin.t(key, vars);
    const at = new Date(this.undo.at);
    const when = t('dateTime', {
      dd: pad2(at.getDate()), mm: pad2(at.getMonth() + 1), d: at.getDate(),
      mon: uiMonth(this.plugin.ui(), at.getMonth() + 1).slice(0, 3),
      hh: pad2(at.getHours()), min: pad2(at.getMinutes()),
    });
    const file = this.plugin.dailyName();
    brand(contentEl);
    contentEl.createEl('h3', { text: t('undoTitle') });
    contentEl.createEl('p', { text: t('undoBody', { label: this.undo.label, when, file }) });
    if (this.editedSince) {
      contentEl.createEl('p', { cls: 'plain-planner-warn', text: t('undoWarning', { file }) });
    }
    const buttons = contentEl.createDiv({ cls: 'plain-planner-buttons' });
    buttons.createEl('button', { text: t('cancel') }).addEventListener('click', () => this.close());
    const ok = buttons.createEl('button', { text: t('undo'), cls: this.editedSince ? 'mod-warning' : 'mod-cta' });
    ok.addEventListener('click', () => {
      this.ok = true;
      this.close();
    });
  }
  override onClose(): void {
    this.contentEl.empty();
    this.resolve(this.ok);
  }
}

// Yes / no question; onOk runs after the window closes.
export interface ConfirmOptions {
  title: string;
  text: string;
  ok: string;
  cancel: string;
  onOk: () => void;
}
export class ConfirmModal extends Modal {
  opts: ConfirmOptions;
  constructor(app: App, opts: ConfirmOptions) {
    super(app);
    this.opts = opts;
  }
  override onOpen(): void {
    const { contentEl } = this;
    brand(contentEl);
    contentEl.createEl('h3', { text: this.opts.title });
    contentEl.createEl('p', { text: this.opts.text });
    const buttons = contentEl.createDiv({ cls: 'plain-planner-buttons' });
    buttons.createEl('button', { text: this.opts.cancel }).addEventListener('click', () => this.close());
    buttons.createEl('button', { text: this.opts.ok, cls: 'mod-cta' }).addEventListener('click', () => {
      this.close();
      this.opts.onOk();
    });
  }
  override onClose(): void {
    this.contentEl.empty();
  }
}

export class RoutinePickModal extends SuggestModal<RoutineKindName> {
  plugin: PlainPlannerPlugin;
  kinds: RoutineKindName[];
  constructor(plugin: PlainPlannerPlugin, kinds: RoutineKindName[]) {
    super(plugin.app);
    this.plugin = plugin;
    this.kinds = kinds;
    this.setPlaceholder(`${PLUGIN_NAME}: ${plugin.t('routinePickPlaceholder')}`);
  }
  label(kind: RoutineKindName): string {
    return this.plugin.t(ROUTINE_LABEL[kind]);
  }
  getSuggestions(query: string): RoutineKindName[] {
    const q = query.trim().toLowerCase();
    return this.kinds.filter((k) => this.label(k).toLowerCase().includes(q));
  }
  renderSuggestion(kind: RoutineKindName, el: HTMLElement): void {
    el.setText(this.label(kind));
  }
  onChooseSuggestion(kind: RoutineKindName): void {
    void this.plugin.createRoutine(kind);
  }
}

// Month picker for "Fill in a month" and, with mode 'routines', for
// "Fill in routines".
interface MonthChoice {
  y: number;
  m: number;
  label: string;
}
export class MonthPickModal extends SuggestModal<MonthChoice> {
  plugin: PlainPlannerPlugin;
  mode: 'month' | 'routines';
  constructor(app: App, plugin: PlainPlannerPlugin, mode?: 'month' | 'routines') {
    super(app);
    this.plugin = plugin;
    this.mode = mode || 'month';
    const key = this.mode === 'routines' ? 'routinesPickPlaceholder' : 'monthPickPlaceholder';
    this.setPlaceholder(`${PLUGIN_NAME}: ${plugin.t(key)}`);
  }
  getSuggestions(query: string): MonthChoice[] {
    const t = todayNow();
    const list: MonthChoice[] = [];
    for (let i = 0; i < 13; i++) {
      const x = fromDate(new Date(t.y, t.m - 1 + i, 1));
      list.push({ y: x.y, m: x.m, label: `${capitalise(uiMonth(this.plugin.ui(), x.m))} ${x.y}` });
    }
    const q = query.trim().toLowerCase();
    return list.filter((it) => it.label.toLowerCase().includes(q));
  }
  renderSuggestion(it: MonthChoice, el: HTMLElement): void {
    el.setText(it.label);
  }
  onChooseSuggestion(it: MonthChoice): void {
    if (this.mode === 'routines') void this.plugin.runFillRoutines(it.y, it.m);
    else void this.plugin.runGenerate(it.y, it.m, true);
  }
}
