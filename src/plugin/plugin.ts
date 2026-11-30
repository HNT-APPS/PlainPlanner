// The plugin: commands, events, file access and the daily run.

import { Editor, MarkdownFileInfo, MarkdownView, Plugin, TAbstractFile, TFile, normalizePath } from 'obsidian';
import { CHEAT_BLOCK, cheatSheetBlock } from '../core/cheat-sheet';
import type { HotkeyMap } from '../core/cheat-sheet';
import { LANGS, addDays, langOf, monthKey, toIso } from '../core/common';
import { getSection, parseDaily, serializeDaily } from '../core/daily-model';
import { addYearSkeleton, fillNewEntries, fillRoutines, forgetMonthIfAbsent, generateYearlyRest, migrateFilledHolidays, migrateFilledYearly, restoreMarks, snapshotMarks, writeOutMonth } from '../core/fill';
import { addToBacklog, applyReview, backlogDefaultPath, collectReview, moveLinesToNextMonth, reviewNeeded, takeLinesForBacklog } from '../core/review';
import { legacyRoutineMonths } from '../core/routine-edits';
import { ROUTINE_KINDS, ROUTINE_SETTING, routineFilePath, routineTemplate } from '../core/routine-files';
import { parseSources, uncheckAll } from '../core/sources';
import { applySyncMonthly, applySyncYearly, checkboxStates, diffStates } from '../core/sync';
import { resolveUiLang, uiMonth, uiText } from '../core/ui-text';
import type { TextVars, UiLang } from '../core/ui-text';
import type { DailyModel, Decision, RoutineKindName, RoutineLine, Sources, YMD } from '../core/types';
import { shouldShowWeekAlert, weekAhead, weekSignature, weekStart } from '../core/week-alert';
import { CheatSheet } from './cheat-sheet-view';
import { DEFAULT_SETTINGS, MAX_BACKUPS, PATH_KEYS, appLanguage, notify, todayNow } from './env';
import type { PluginState, SavedData, Settings } from './env';
import { ConfirmModal, MonthPickModal, RoutinePickModal, SetupModal, UndoConfirmModal, WeekAlertModal } from './modals';
import type { WeekChoice } from './modals';
import { ReviewModal } from './review-modal';
import { PlainPlannerSettingTab } from './settings-tab';

// What one undoable action has written so far.
interface UndoOp {
  label: string;
  before: string | null;
  after: string | null;
  marks: ReturnType<typeof snapshotMarks>;
}

export class PlainPlannerPlugin extends Plugin {
  override settings!: Settings;
  state!: PluginState;
  // Routine checkboxes of the plan as last read, to spot the ones ticked since.
  cache = new Map<string, RoutineLine>();
  lastRunDay: string | null = null;
  busy = false;
  undoOpen: UndoOp | null = null;
  setupOpen = false;
  cheats = new Set<CheatSheet>();
  cheatOpen = false;
  hotkeysMtime: number | undefined;
  warned = new Set<string>();

  // Interface language and text lookup.
  ui(): UiLang {
    return resolveUiLang(this.settings.uiLanguage, appLanguage());
  }
  t(key: string, vars?: TextVars): string {
    return uiText(this.ui(), key, vars);
  }
  say(key: string, vars?: TextVars): void {
    notify(this.t(key, vars));
  }
  // Note keywords shown inside interface texts ("BEZ DATY", "WOLNE", ...).
  noteWords(): { undated: string; dayOff: string } {
    const l = langOf(this.settings.noteLanguage);
    return { undated: l.undated, dayOff: l.labels.WOLNE };
  }
  dailyName(): string {
    const f = this.file(this.settings.dailyPath);
    return f ? f.basename : this.settings.dailyPath.replace(/\.md$/, '');
  }

  override async onload(): Promise<void> {
    await this.loadState();

    this.addSettingTab(new PlainPlannerSettingTab(this.app, this));
    this.registerCommands();
    // Same action in the right-click / long-press menu of the editor.
    this.registerEvent(this.app.workspace.on('editor-menu', (menu, editor, view) => {
      if (!this.isDailyView(view)) return;
      menu.addItem((item) => item
        .setTitle(this.t('cmdMoveNextMonth', this.noteWords()))
        .setIcon('calendar-plus')
        .onClick(() => void this.moveSelectionToNextMonth(editor)));
      menu.addItem((item) => item
        .setTitle(this.t('cmdMoveBacklog', { year: todayNow().y + 1 }))
        .setIcon('archive')
        .onClick(() => void this.moveSelectionToBacklog(editor)));
    }));
    this.registerMarkdownCodeBlockProcessor(CHEAT_BLOCK, (_src, el, ctx) => ctx.addChild(new CheatSheet(el, this)));
    // Files renamed or moved inside Obsidian: follow them.
    this.registerEvent(this.app.vault.on('rename', (f, oldPath) => void this.onRename(f, oldPath)));

    this.app.workspace.onLayoutReady(() => void this.onLayoutReady());
    // Obsidian has no event for hotkey changes; it saves them to
    // hotkeys.json, so watch that file's modification time.
    this.registerInterval(window.setInterval(() => void this.checkHotkeys(), 3000));
    // Obsidian left open overnight: run again once the date changes.
    this.registerInterval(window.setInterval(() => {
      if (toIso(todayNow()) === this.lastRunDay) return;
      // New year: the backlog command names the next year.
      if (this.lastRunDay && +this.lastRunDay.slice(0, 4) !== todayNow().y) {
        this.registerCommands();
        void this.refreshCheatSheet();
      }
      void this.withUndo(this.t('undoNewDay'), () => this.dailyRun(true));
    }, 10 * 60 * 1000));
  }

  async onLayoutReady(): Promise<void> {
    await this.refreshCache();
    this.registerEvent(this.app.vault.on('modify', (f) => void this.onModify(f)));
    if (!this.dailyFile()) this.openSetup(true);
    else await this.withUndo(this.t('undoStartup'), () => this.dailyRun(true));
  }

  // Called again when the interface language changes: a command added
  // with an id already in use replaces the old one, so the palette shows
  // the new names at once.
  registerCommands(): void {
    const t = (key: string) => this.t(key, this.noteWords());
    this.addCommand({
      id: 'generate-month',
      name: t('cmdGenerateMonth'),
      callback: () => new MonthPickModal(this.app, this).open(),
    });
    this.addCommand({
      id: 'fill-routines',
      name: t('cmdFillRoutines'),
      callback: () => new MonthPickModal(this.app, this, 'routines').open(),
    });
    this.addCommand({
      id: 'yearly-rest',
      name: t('cmdYearlyRest'),
      callback: () => this.askYearlyRest(),
    });
    this.addCommand({
      id: 'review',
      name: t('cmdReview'),
      callback: () => this.openReview(true),
    });
    this.addCommand({
      id: 'move-next-month',
      name: t('cmdMoveNextMonth'),
      editorCheckCallback: (checking, editor, view) => {
        if (!this.isDailyView(view)) return false;
        if (!checking) void this.moveSelectionToNextMonth(editor);
        return true;
      },
    });
    this.addCommand({
      id: 'move-to-backlog',
      name: this.t('cmdMoveBacklog', { year: todayNow().y + 1 }),
      editorCheckCallback: (checking, editor, view) => {
        if (!this.isDailyView(view)) return false;
        if (!checking) void this.moveSelectionToBacklog(editor);
        return true;
      },
    });
    this.addCommand({
      id: 'week-alert',
      name: t('cmdWeekAlert'),
      callback: () => this.showWeekAlert(todayNow(), true),
    });
    this.addCommand({
      id: 'run-now',
      name: t('cmdRunNow'),
      callback: async () => {
        await this.withUndo(this.t('undoRunNow'), () => this.dailyRun(false));
        await this.openReview(true);
      },
    });
    this.addCommand({
      id: 'undo-last',
      name: t('cmdUndoLast'),
      callback: () => this.undoLast(),
    });
    this.addCommand({
      id: 'forget-filled',
      name: t('cmdForget'),
      callback: async () => {
        this.state.filledDays = new Set();
        this.state.filledYearly = new Set();
        this.state.placedYearly = new Set();
        this.state.placedHolidays = new Set();
        this.state.labeledDays = new Set();
        this.state.strippedDays = new Set();
        this.state.routineMonths = {};
        await this.saveState();
        this.say('forgotDays');
      },
    });
    this.addCommand({
      id: 'setup',
      name: t('cmdSetup'),
      callback: () => this.openSetup(false),
    });
    this.addCommand({
      id: 'create-routine',
      name: t('cmdCreateRoutine'),
      callback: () => this.pickRoutine(),
    });
  }

  // --- new routine ----------------------------------------------------------

  // Routines whose setting does not point to an existing file.
  missingRoutines(): RoutineKindName[] {
    return ROUTINE_KINDS.filter((k) => !this.file(this.settings[ROUTINE_SETTING[k]]));
  }

  pickRoutine(): void {
    const kinds = this.missingRoutines();
    if (!kinds.length) {
      this.say('routineAllSet');
      return;
    }
    new RoutinePickModal(this, kinds).open();
  }

  // Creates the routine file in the RUTYNY / ROUTINES folder next to the
  // daily note (or takes the file already there), sets it in the settings
  // and opens it.
  async createRoutine(kind: RoutineKindName): Promise<void> {
    const vault = this.app.vault;
    const path = normalizePath(routineFilePath(kind, this.settings.noteLanguage, this.settings.dailyPath));
    const existed = !!this.file(path);
    if (!existed) {
      const dir = path.slice(0, path.lastIndexOf('/'));
      if (dir && !vault.getAbstractFileByPath(dir)) await vault.createFolder(dir);
      await vault.create(path, routineTemplate(kind, this.settings.noteLanguage, this.settings.workTag, this.dailyName()));
    }
    this.settings[ROUTINE_SETTING[kind]] = path;
    await this.saveState();
    await this.app.workspace.openLinkText(path, '', false);
    const file = path.replace(/\.md$/, '');
    this.say(existed ? 'routineLinked' : 'routineCreated', { file });
  }

  // --- setup --------------------------------------------------------------

  dailyFile(): TFile | null {
    return this.file(this.settings.dailyPath);
  }

  // Asks for the daily plan note (and the language). `atStart`: run the
  // start-up work once a note is chosen.
  openSetup(atStart: boolean): void {
    if (this.setupOpen) return;
    this.setupOpen = true;
    const missing = this.settings.dailyPath && !this.dailyFile() ? this.settings.dailyPath : null;
    new SetupModal(this, missing, async (path, lang) => {
      this.setupOpen = false;
      if (!path) return;
      this.settings.uiLanguage = lang;
      this.settings.noteLanguage = lang;
      await this.app.vault.create(path, cheatSheetBlock(lang));
      this.settings.dailyPath = path;
      await this.saveState();
      this.registerCommands();
      await this.refreshCache();
      await this.app.workspace.openLinkText(path, '', false);
      this.say('setupDone', { file: this.dailyName(), cmd: this.t('cmdGenerateMonth') });
      if (atStart) await this.withUndo(this.t('undoStartup'), () => this.dailyRun(true));
    }).open();
  }

  // --- cheat sheet -----------------------------------------------------------

  hotkeysPath(): string {
    return normalizePath(`${this.app.vault.configDir}/hotkeys.json`);
  }

  async readHotkeys(): Promise<HotkeyMap> {
    const adapter = this.app.vault.adapter;
    try {
      if (!(await adapter.exists(this.hotkeysPath()))) return {};
      return (JSON.parse(await adapter.read(this.hotkeysPath())) as HotkeyMap | null) || {};
    } catch {
      return {};
    }
  }

  async checkHotkeys(): Promise<void> {
    let mtime = 0;
    try {
      const st = await this.app.vault.adapter.stat(this.hotkeysPath());
      mtime = st ? st.mtime : 0;
    } catch {
      mtime = 0;
    }
    if (this.hotkeysMtime === undefined) this.hotkeysMtime = mtime;
    if (mtime === this.hotkeysMtime) return;
    this.hotkeysMtime = mtime;
    await this.refreshCheatSheet();
  }

  // Redraws every cheat sheet on screen (hotkeys or language changed).
  async refreshCheatSheet(): Promise<void> {
    if (!this.cheats.size) return;
    const hotkeys = await this.readHotkeys();
    for (const c of this.cheats) c.render(hotkeys);
  }

  async onRename(f: TAbstractFile, oldPath: string): Promise<void> {
    let changed = false;
    // A backlog with no path of its own sits next to the daily note. Pin
    // it down before anything moves, so renaming the backlog or moving the
    // daily note keeps writing to the same file instead of a new one.
    if (!this.settings.backlogPath) {
      const own = this.backlogPath();
      if (oldPath === own) {
        this.settings.backlogPath = f.path;
        changed = true;
      } else if (this.settings.dailyPath && normalizePath(this.settings.dailyPath) === oldPath && this.file(own)) {
        this.settings.backlogPath = own;
        changed = true;
      }
    }
    for (const k of PATH_KEYS) {
      if (this.settings[k] && normalizePath(this.settings[k]) === oldPath) {
        this.settings[k] = f.path;
        changed = true;
      }
    }
    if (changed) await this.saveState();
  }

  // --- state --------------------------------------------------------------

  async loadState(): Promise<void> {
    const raw = ((await this.loadData()) as SavedData | null) || {};
    // Removed in 0.16 (nothing is filled in automatically any more) and in
    // 0.17 (shopping Sundays are entries in the holidays file now).
    const saved = { ...(raw.settings || {}) } as Record<string, unknown>;
    delete saved.autoGenerate;
    delete saved.tradingSundays;
    this.settings = { ...DEFAULT_SETTINGS, ...saved };
    if (!(this.settings.noteLanguage in LANGS) || !(raw.settings && raw.settings.noteLanguage)) {
      // Settings saved before the option existed come from the Polish-only
      // version, so their notes are in Polish.
      this.settings.noteLanguage = raw.settings ? 'pl' : appLanguage() === 'pl' ? 'pl' : 'en';
    }
    this.state = {
      filledDays: new Set(raw.filledDays || []),
      filledYearly: new Set(raw.filledYearly || []),
      placedHolidays: new Set(raw.placedHolidays || []),
      labeledDays: new Set(raw.labeledDays || []),
      strippedDays: new Set(raw.strippedDays || []),
      // Pre-0.2 data.json kept a per-month gate for holidays.
      legacyHolidayMonths: raw.placedHolidays ? [] : raw.filledHolidays || [],
      skippedYearly: new Set(raw.skippedYearly || []),
      placedYearly: new Set(raw.placedYearly || []),
      // Before 0.15 yearly items had a per-month gate.
      legacyYearlyMonths: raw.placedYearly ? [] : raw.filledYearly || [],
      lastMonthly: raw.lastMonthly || null,
      lastYearly: raw.lastYearly || null,
      routineReminder: raw.routineReminder || null,
      weekAlert: raw.weekAlert || null,
      routineMonths: raw.routineMonths || legacyRoutineMonths(raw),
      undo: raw.undo || null,
    };
  }

  async saveState(): Promise<void> {
    // Keep only recent "filled day" marks so data.json stays small.
    const cutoff = toIso(addDays(todayNow(), -62));
    const keep = (set: Set<string>, isoOf: (v: string) => string) => {
      const list = [...set].filter((v) => isoOf(v) >= cutoff).sort();
      return new Set(list);
    };
    // S|YYYY|MM-DD|text -> YYYY-MM-DD
    const holidayIso = (k: string) => {
      const [, y, md] = k.split('|');
      return `${y}-${md}`;
    };
    this.state.filledDays = keep(this.state.filledDays, (v) => v);
    this.state.placedHolidays = keep(this.state.placedHolidays, holidayIso);
    this.state.labeledDays = keep(this.state.labeledDays, (v) => v.slice(0, 10));
    this.state.strippedDays = keep(this.state.strippedDays, (v) => v);
    // R|YYYY|MM|text: keep this year and later (the review looks back over it).
    const year = String(todayNow().y);
    this.state.placedYearly = new Set([...this.state.placedYearly].filter((k) => k.split('|')[1] >= year));
    const fromMonth = cutoff.slice(0, 7);
    for (const ym of Object.keys(this.state.routineMonths)) if (ym < fromMonth) delete this.state.routineMonths[ym];
    const filledDays = [...this.state.filledDays];
    const data: SavedData = {
      settings: this.settings,
      filledDays,
      filledYearly: [...this.state.filledYearly].sort(),
      placedHolidays: [...this.state.placedHolidays],
      labeledDays: [...this.state.labeledDays],
      strippedDays: [...this.state.strippedDays],
      skippedYearly: [...this.state.skippedYearly],
      placedYearly: [...this.state.placedYearly].sort(),
      lastMonthly: this.state.lastMonthly,
      lastYearly: this.state.lastYearly,
      routineReminder: this.state.routineReminder,
      weekAlert: this.state.weekAlert,
      routineMonths: this.state.routineMonths,
      undo: this.state.undo,
    };
    await this.saveData(data);
  }

  // --- files --------------------------------------------------------------

  file(path: string | null | undefined): TFile | null {
    if (!path) return null;
    const f = this.app.vault.getAbstractFileByPath(normalizePath(path));
    return f instanceof TFile ? f : null;
  }

  async readSources(): Promise<Sources> {
    // Routine files are optional; one that is set but missing is reported
    // once per session (a start-up run reads them several times).
    const read = async (p: string): Promise<string> => {
      if (!p) return '';
      const f = this.file(p);
      if (!f) {
        if (!this.warned.has(p)) this.say('fileNotFound', { path: p });
        this.warned.add(p);
        return '';
      }
      return this.app.vault.read(f);
    };
    const src = parseSources(
      await read(this.settings.weeklyPath),
      await read(this.settings.monthlyPath),
      await read(this.settings.yearlyPath),
      await read(this.settings.holidaysPath),
    );
    src.workTag = (this.settings.workTag || '').trim();
    return src;
  }

  async backup(text: string): Promise<void> {
    const dir = normalizePath(`${this.manifest.dir ?? ''}/backups`);
    const adapter = this.app.vault.adapter;
    if (!(await adapter.exists(dir))) await adapter.mkdir(dir);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const f = this.file(this.settings.dailyPath);
    const base = (f ? f.basename : 'daily').replace(/[\\/:*?"<>|]/g, '_');
    await adapter.write(`${dir}/${base} ${stamp}.md`, text);
    const list = await adapter.list(dir);
    const files = list.files.slice().sort();
    for (const old of files.slice(0, Math.max(0, files.length - MAX_BACKUPS))) {
      await adapter.remove(old);
    }
  }

  // Parses the daily note, lets `fn` change the model and writes it back
  // (after a backup) only when `fn` reports a change. The write goes through
  // vault.process and only lands if the note is still what `fn` saw; if the
  // user edited it in between, the marks `fn` set are rolled back and the
  // whole step runs again on the new text.
  async editDaily<R extends { changed: boolean }>(fn: (model: DailyModel, today: YMD) => R): Promise<R | null> {
    const f = this.dailyFile();
    if (!f) {
      this.openSetup(false);
      return null;
    }
    const today = todayNow();
    for (let attempt = 0; attempt < 3; attempt++) {
      const before = await this.app.vault.read(f);
      const marks = snapshotMarks(this.state);
      const model = parseDaily(before, today, this.settings.noteLanguage);
      const res = fn(model, today);
      if (!res.changed) return res;
      const after = serializeDaily(model);
      await this.backup(before);
      let written = false;
      await this.app.vault.process(f, (current) => {
        if (current !== before) return current;
        written = true;
        return after;
      });
      if (written) {
        const op = this.undoOpen;
        if (op) {
          if (op.before === null) op.before = before;
          op.after = after;
        }
        return res;
      }
      restoreMarks(this.state, marks);
    }
    this.say('writeConflict');
    return null;
  }

  // --- undo ---------------------------------------------------------------

  // Groups everything one action writes (e.g. the whole start-up run) into
  // a single undo step: the file before the first write + the memory of
  // written-out days from before the action. Nested calls join the group.
  async withUndo<T>(label: string, fn: () => Promise<T>): Promise<T> {
    if (this.undoOpen) return fn();
    const op: UndoOp = { label, before: null, after: null, marks: snapshotMarks(this.state) };
    this.undoOpen = op;
    try {
      return await fn();
    } finally {
      this.undoOpen = null;
      if (op.after !== null && op.before !== null) {
        this.state.undo = { label, at: new Date().toISOString(), before: op.before, after: op.after, marks: op.marks };
        await this.saveState();
      }
    }
  }

  async undoLast(): Promise<void> {
    const u = this.state.undo;
    if (!u) {
      this.say('nothingToUndo');
      return;
    }
    const f = this.dailyFile();
    if (!f) {
      this.openSetup(false);
      return;
    }
    const current = await this.app.vault.read(f);
    const ok = await new Promise<boolean>((resolve) => new UndoConfirmModal(this, u, current !== u.after, resolve).open());
    if (!ok) return;
    await this.backup(current);
    await this.app.vault.process(f, () => u.before);
    restoreMarks(this.state, u.marks);
    this.state.undo = null;
    await this.saveState();
    this.say('undone', { label: u.label });
  }

  // --- daily run ----------------------------------------------------------

  async dailyRun(showReview: boolean): Promise<void> {
    if (this.busy || !this.dailyFile()) return;
    this.busy = true;
    try {
      const today = todayNow();
      this.lastRunDay = toIso(today);
      if (this.settings.weekAlert) await this.showWeekAlert(today, false);
      if (this.state.legacyHolidayMonths.length) {
        migrateFilledHolidays(await this.readSources(), this.state.legacyHolidayMonths, this.state);
        this.state.legacyHolidayMonths = [];
        await this.saveState();
      }
      if (this.state.legacyYearlyMonths.length) {
        migrateFilledYearly(await this.readSources(), this.state.legacyYearlyMonths, this.state);
        this.state.legacyYearlyMonths = [];
        await this.saveState();
      }
      await this.resetIfNeeded(today);
      await this.remindRoutines(today);
    } finally {
      this.busy = false;
    }
    if (showReview && this.settings.autoReview) await this.openReview(false);
  }

  // New month: untick the monthly routine. New year: untick the yearly one.
  // Holidays and days off from today to Sunday. Shown at
  // start-up before anything else; "OK" silences it for the rest of the week
  // (until the entries change), "Remind me tomorrow" until tomorrow.
  async showWeekAlert(today: YMD, force: boolean): Promise<void> {
    const src = await this.readSources();
    const days = weekAhead(src, today);
    if (!days.length) {
      if (force) this.say('noHolidaysThisWeek');
      return;
    }
    if (!force && !shouldShowWeekAlert(days, this.state.weekAlert, today)) return;
    const choice = await new Promise<WeekChoice>((resolve) => new WeekAlertModal(this, days, today, resolve).open());
    const base = { week: toIso(weekStart(today)), sig: weekSignature(days) };
    if (choice === 'ok') this.state.weekAlert = Object.assign(base, { ok: true, snoozeUntil: null });
    else if (choice === 'tomorrow') this.state.weekAlert = Object.assign(base, { ok: false, snoozeUntil: toIso(addDays(today, 1)) });
    else return; // closed with X / Esc: ask again next time
    await this.saveState();
  }

  // Routines are filled in only on command, so a new month would quietly
  // go without them. Once a day, while the current month has none and a
  // weekly or monthly routine exists, say so. Nothing is filled in.
  async remindRoutines(today: YMD): Promise<void> {
    if (this.state.routineMonths[monthKey(today.y, today.m)]) return;
    if (!this.file(this.settings.weeklyPath) && !this.file(this.settings.monthlyPath)) return;
    const iso = toIso(today);
    if (this.state.routineReminder === iso) return;
    this.state.routineReminder = iso;
    await this.saveState();
    this.say('routinesReminder', { month: uiMonth(this.ui(), today.m) });
  }

  async resetIfNeeded(today: YMD): Promise<void> {
    const mk = monthKey(today.y, today.m);
    const yk = String(today.y);
    let changed = false;
    if (!this.state.lastMonthly) {
      this.state.lastMonthly = mk;
      changed = true;
    } else if (this.state.lastMonthly !== mk) {
      const f = this.file(this.settings.monthlyPath);
      if (f) await this.app.vault.process(f, uncheckAll);
      this.state.lastMonthly = mk;
      changed = true;
      this.say('newMonthUnchecked');
    }
    if (!this.state.lastYearly) {
      this.state.lastYearly = yk;
      changed = true;
    } else if (this.state.lastYearly !== yk) {
      const f = this.file(this.settings.yearlyPath);
      if (f) await this.app.vault.process(f, uncheckAll);
      this.state.lastYearly = yk;
      this.state.skippedYearly = new Set();
      changed = true;
      this.say('newYearUnchecked');
    }
    if (changed) await this.saveState();
  }

  async runGenerate(y: number, m: number, verbose: boolean): Promise<void> {
    return this.withUndo(this.t('undoGenerateMonth', { month: uiMonth(this.ui(), m) }), () => this.doGenerate(y, m, verbose));
  }

  async doGenerate(y: number, m: number, verbose: boolean): Promise<void> {
    const src = await this.readSources();
    const res = await this.editDaily((model, today) => {
      if (verbose) forgetMonthIfAbsent(model, y, m, this.state);
      const r = writeOutMonth(model, src, y, m, today, this.state);
      return Object.assign(r, { changed: r.added > 0 || r.days > 0 || r.created });
    });
    await this.saveState();
    if (!res) return;
    const month = uiMonth(this.ui(), m);
    if (res.changed) this.say('monthFilled', { month, days: res.days, added: res.added });
    else if (verbose) this.say('monthAlreadyFilled', { month });
  }

  async runFillRoutines(y: number, m: number): Promise<void> {
    return this.withUndo(this.t('undoFillRoutines', { month: uiMonth(this.ui(), m) }), () => this.doFillRoutines(y, m));
  }

  async doFillRoutines(y: number, m: number): Promise<void> {
    if (!this.file(this.settings.weeklyPath) && !this.file(this.settings.monthlyPath)) {
      this.say('noWeeklyMonthly');
      return;
    }
    const src = await this.readSources();
    const res = await this.editDaily((model, today) => {
      forgetMonthIfAbsent(model, y, m, this.state);
      const r = fillRoutines(model, src, y, m, today, this.state);
      return Object.assign(r, { changed: r.added > 0 || r.days > 0 || r.created });
    });
    await this.saveState();
    if (!res) return;
    const month = uiMonth(this.ui(), m);
    if (res.changed) this.say('routinesFilled', { month, n: res.added });
    else this.say('routinesUpToDate', { month });
  }

  // In December there is nothing left of this year, so the command offers
  // the whole next year, after asking.
  askYearlyRest(): void {
    const today = todayNow();
    if (today.m !== 12) {
      void this.runYearlyRest(true);
      return;
    }
    new ConfirmModal(this.app, {
      title: this.t('yearNextTitle', { year: today.y + 1 }),
      text: this.t('yearNextText', { year: today.y + 1 }),
      ok: this.t('yearNextOk', { year: today.y + 1 }),
      cancel: this.t('cancel'),
      onOk: () => void this.runYearlyRest(true, true),
    }).open();
  }

  async runYearlyRest(verbose: boolean, nextYear?: boolean): Promise<void> {
    return this.withUndo(this.t('undoYearlyRest'), () => this.doYearlyRest(verbose, nextYear));
  }

  async doYearlyRest(verbose: boolean, nextYear?: boolean): Promise<void> {
    const src = await this.readSources();
    const res = await this.editDaily((model, today) => {
      // New yearly items and holidays also reach the months already in the plan.
      const added = generateYearlyRest(model, src, today, this.state, nextYear) + fillNewEntries(model, src, today, this.state);
      // Only the command adds empty months, so the automatic run does not
      // bring back months the user deleted.
      const before = serializeDaily(model);
      const months = verbose ? addYearSkeleton(model, today, nextYear) : 0;
      const skeleton = serializeDaily(model) !== before;
      const noThisMonth = !getSection(model, today.y, today.m, false);
      return { added, months, noThisMonth, changed: added > 0 || skeleton };
    });
    await this.saveState();
    if (!res) return;
    if (res.changed && verbose) this.say('yearMonthsAdded', { months: res.months, n: res.added });
    else if (res.changed) this.say('yearlyAdded', { n: res.added });
    else if (verbose) this.say('yearlyAlreadyFilled');
    // The year leaves the current month alone: point to the command for it.
    if (verbose && res.noThisMonth) this.say('yearHintMonth', { month: uiMonth(this.ui(), todayNow().m) });
  }

  // --- review -------------------------------------------------------------

  async openReview(verbose: boolean): Promise<void> {
    const f = this.file(this.settings.dailyPath);
    if (!f) return;
    const src = await this.readSources();
    const today = todayNow();
    const review = collectReview(parseDaily(await this.app.vault.read(f), today, this.settings.noteLanguage), src, today, this.state);
    if (!reviewNeeded(review)) {
      if (verbose) this.say('noOverdue');
      return;
    }
    new ReviewModal(this.app, this, review).open();
  }

  isDailyView(view: MarkdownView | MarkdownFileInfo | null): boolean {
    return !!(view && view.file && view.file.path === normalizePath(this.settings.dailyPath));
  }

  // Works on the editor content (not the file on disk) so unsaved typing is
  // never lost; one setValue keeps it a single undo step.
  async moveSelectionToNextMonth(editor: Editor): Promise<void> {
    const from = editor.getCursor('from').line;
    const to = editor.getCursor('to').line;
    const before = editor.getValue();
    const res = moveLinesToNextMonth(before, from, to, todayNow(), this.settings.noteLanguage);
    if (!res) {
      this.say('selectTaskLine');
      return;
    }
    await this.backup(before);
    editor.setValue(res.text);
    editor.setCursor({ line: Math.min(from, editor.lineCount() - 1), ch: 0 });
    this.say('movedToNextMonth', {
      n: res.count, month: uiMonth(this.ui(), res.target.m), year: res.target.y, undated: this.noteWords().undated,
    });
  }

  backlogPath(): string {
    return normalizePath(this.settings.backlogPath || backlogDefaultPath(this.settings.dailyPath));
  }

  // Lines with the cursor or selection go to "# <next year>" of the backlog
  // note (created on first use). The backlog is written first, so a failed
  // write leaves TODO DAILY as it was.
  async moveSelectionToBacklog(editor: Editor): Promise<void> {
    const from = editor.getCursor('from').line;
    const to = editor.getCursor('to').line;
    const before = editor.getValue();
    const res = takeLinesForBacklog(before, from, to);
    if (!res) {
      this.say('selectTaskLine');
      return;
    }
    const year = todayNow().y + 1;
    const path = this.backlogPath();
    const f = this.file(path);
    if (f) await this.app.vault.process(f, (text) => addToBacklog(text, year, res.moved));
    else await this.app.vault.create(path, addToBacklog('', year, res.moved));
    await this.backup(before);
    editor.setValue(res.text);
    editor.setCursor({ line: Math.min(from, editor.lineCount() - 1), ch: 0 });
    this.say('movedToBacklog', { n: res.moved.length, file: path.replace(/\.md$/, ''), year });
  }

  async applyReviewDecisions(decisions: Map<string, Decision>): Promise<void> {
    return this.withUndo(this.t('undoReview'), () => this.doApplyReview(decisions));
  }

  async doApplyReview(decisions: Map<string, Decision>): Promise<void> {
    const src = await this.readSources();
    const res = await this.editDaily((model, today) => {
      // Recomputed on the current file content; decisions match by item id.
      const review = collectReview(model, src, today, this.state);
      const r = applyReview(model, review, decisions, today, { spreadDays: this.settings.spreadDays });
      return Object.assign(r, { changed: r.moved + r.deleted + r.removedBlocks > 0 });
    });
    if (!res) return;
    for (const k of res.skipped) this.state.skippedYearly.add(k);
    await this.saveState();
    this.say('reviewApplied', { moved: res.moved, deleted: res.deleted, closed: res.removedBlocks });
  }

  // --- sync ---------------------------------------------------------------

  async refreshCache(): Promise<void> {
    const f = this.file(this.settings.dailyPath);
    this.cache = f ? checkboxStates(await this.app.vault.read(f)) : new Map<string, RoutineLine>();
  }

  async onModify(file: TAbstractFile): Promise<void> {
    if (!(file instanceof TFile) || file.path !== normalizePath(this.settings.dailyPath)) return;
    const next = checkboxStates(await this.app.vault.read(file));
    const changes = diffStates(this.cache, next);
    this.cache = next;
    if (!changes.length) return;
    const today = todayNow();
    const mf = this.file(this.settings.monthlyPath);
    const yf = this.file(this.settings.yearlyPath);
    if (mf && changes.some((c) => c.kind === 'M')) await this.app.vault.process(mf, (t) => applySyncMonthly(t, changes, today));
    if (yf && changes.some((c) => c.kind === 'R')) await this.app.vault.process(yf, (t) => applySyncYearly(t, changes, today));
  }
}
