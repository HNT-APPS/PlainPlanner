// The "Review past days" dialog.

import { App, Modal } from 'obsidian';
import { addDays, toIso } from '../core/common';
import { ACTIONS } from '../core/review';
import { uiMonth } from '../core/ui-text';
import { brand, todayNow } from './env';
import type { PlainPlannerPlugin } from './plugin';
import type { TextVars } from '../core/ui-text';
import type { Decision, LineType, Review, ReviewAction } from '../core/types';

type ActionOption = [ReviewAction, string];
// A row's dropdown; type is the line type, or 'overdue' for a yearly task.
interface RowControl {
  type: LineType | 'overdue';
  blockId: string;
  get: () => string;
  set: (action: string) => void;
}
interface BulkControl {
  sel: HTMLSelectElement;
  pick: (c: RowControl) => boolean;
  placeholder: HTMLOptionElement;
}
interface RowItem {
  id: string;
  type: LineType | null;
  text: string;
}

export const TYPE_KEY: Record<LineType, string> = { done: 'typeDone', routine: 'typeRoutine', holiday: 'typeHoliday', weekly: 'typeWeekly', own: 'typeOwn' };
export const ACTION_KEY: Record<ReviewAction, string> = {
  today: 'actionToday', tomorrow: 'actionTomorrow', date: 'actionDate', spread: 'actionSpread',
  nextMonth: 'actionNextMonth', delete: 'actionDelete', keep: 'actionKeep', later: 'actionLater', skip: 'actionSkip',
};

// Review of past days, built for long lists too: summary + bulk controls on
// top, one collapsible group of weekly lines per day, a scrolling list and
// buttons that stay visible below it.
export class ReviewModal extends Modal {
  plugin: PlainPlannerPlugin;
  review: Review;
  decisions = new Map<string, Decision>();
  controls: RowControl[] = [];
  bulks: BulkControl[] = [];
  bulkUpdating = false;

  constructor(app: App, plugin: PlainPlannerPlugin, review: Review) {
    super(app);
    this.plugin = plugin;
    this.review = review;
  }

  t(key: string, vars?: TextVars): string {
    return this.plugin.t(key, vars);
  }

  // Each bulk dropdown shows the action its rows share, or "— mixed —"
  // once they differ (a custom date counts as different).
  refreshBulks(): void {
    for (const b of this.bulks) {
      const values = new Set(this.controls.filter(b.pick).map((c) => c.get()));
      const [only] = values;
      const shared = values.size === 1 && [...b.sel.options].some((o) => o.value && o.value === only);
      b.placeholder.text = this.t(shared ? 'bulkSet' : 'bulkMixed');
      b.sel.value = shared && only !== undefined ? only : '';
    }
  }

  // One <select> (+ date input) bound to an item; returns its setter.
  actionSelect(parent: HTMLElement, item: RowItem, options: ActionOption[], def: ReviewAction): Pick<RowControl, 'get' | 'set'> {
    const sel = parent.createEl('select', { cls: 'dropdown' });
    for (const [value, label] of options) sel.createEl('option', { value, text: label });
    const date = parent.createEl('input', { type: 'date', cls: 'plain-planner-date' });
    date.value = toIso(addDays(todayNow(), 1));
    const sync = () => {
      date.toggle(sel.value === 'date');
      this.decisions.set(item.id, { action: sel.value as ReviewAction, date: date.value });
      if (!this.bulkUpdating) this.refreshBulks();
    };
    sel.addEventListener('change', sync);
    date.addEventListener('change', sync);
    sel.value = def;
    sync();
    return {
      get: () => sel.value,
      set: (action: string) => {
        if (!options.some(([v]) => v === action)) return;
        sel.value = action;
        sync();
      },
    };
  }

  row(parent: HTMLElement, item: RowItem, options: ActionOption[], def: ReviewAction, blockId: string): void {
    const row = parent.createDiv({ cls: 'plain-planner-row' });
    row.createSpan({ cls: `plain-planner-tag plain-planner-tag-${item.type || 'routine'}`, text: this.t(item.type ? TYPE_KEY[item.type] : 'typeYearly') });
    row.createSpan({ cls: 'plain-planner-text', text: item.text });
    const controls = row.createDiv({ cls: 'plain-planner-controls' });
    if (item.type === 'done') {
      controls.createSpan({ cls: 'plain-planner-note', text: this.t('willBeDeleted') });
      return;
    }
    const { get, set } = this.actionSelect(controls, item, options, def);
    this.controls.push({ type: item.type || 'overdue', blockId, get, set });
  }

  // "set all ..." dropdown; `pick(control)` selects which rows it changes.
  bulk(parent: HTMLElement, label: string, options: ActionOption[], pick: (c: RowControl) => boolean): HTMLDivElement {
    const wrap = parent.createDiv({ cls: 'plain-planner-bulk' });
    wrap.createSpan({ text: label });
    const sel = wrap.createEl('select', { cls: 'dropdown' });
    const placeholder = sel.createEl('option', { value: '', text: this.t('bulkSet') });
    for (const [value, text] of options) if (value !== 'date') sel.createEl('option', { value, text });
    sel.addEventListener('change', () => {
      if (!sel.value) return;
      this.bulkUpdating = true;
      for (const c of this.controls) if (pick(c)) c.set(sel.value);
      this.bulkUpdating = false;
      this.refreshBulks();
    });
    this.bulks.push({ sel, pick, placeholder });
    return wrap;
  }

  override onOpen(): void {
    const { contentEl } = this;
    contentEl.addClass('plain-planner-review');
    brand(contentEl);
    contentEl.createEl('h2', { text: this.t('reviewTitle') });
    const words = this.plugin.noteWords();
    const options = (keys: ReviewAction[]): ActionOption[] => keys.map((k): ActionOption => [k, this.t(ACTION_KEY[k], words)]);
    const dayOptions = options(ACTIONS);
    const overdueOptions = options(['later', 'today', 'tomorrow', 'date', 'spread', 'nextMonth', 'skip']);

    const count: Record<LineType, number> = { own: 0, weekly: 0, routine: 0, holiday: 0, done: 0 };
    for (const b of this.review.blocks) for (const it of b.items) count[it.type]++;
    const parts = [this.t('sumDays', { n: this.review.blocks.length })];
    if (count.own) parts.push(this.t('sumOwn', { n: count.own }));
    if (count.routine) parts.push(this.t('sumRoutine', { n: count.routine }));
    if (count.weekly) parts.push(this.t('sumWeekly', { n: count.weekly }));
    if (count.holiday) parts.push(this.t('sumHoliday', { n: count.holiday }));
    if (count.done) parts.push(this.t('sumDone', { n: count.done }));
    if (this.review.overdue.length) parts.push(this.t('sumOverdue', { n: this.review.overdue.length }));
    contentEl.createEl('p', { cls: 'plain-planner-summary', text: parts.join(' · ') });

    const bulkBox = contentEl.createDiv({ cls: 'plain-planner-bulkbox' });
    const list = contentEl.createDiv({ cls: 'plain-planner-scroll' });

    if (count.own) this.bulk(bulkBox, this.t('bulkOwn'), dayOptions, (c) => c.type === 'own');
    if (count.routine) this.bulk(bulkBox, this.t('bulkRoutine'), dayOptions, (c) => c.type === 'routine');
    if (count.weekly) this.bulk(bulkBox, this.t('bulkWeekly'), dayOptions, (c) => c.type === 'weekly');
    if (this.review.overdue.length) this.bulk(bulkBox, this.t('bulkOverdue'), overdueOptions, (c) => c.type === 'overdue');

    for (const b of this.review.blocks) {
      const head = list.createDiv({ cls: 'plain-planner-dayhead' });
      head.createEl('h4', { text: b.label });
      if (!b.items.length) {
        list.createEl('p', { cls: 'plain-planner-note', text: this.t('emptyDay') });
        continue;
      }
      if (b.items.some((it) => it.type !== 'done')) {
        this.bulk(head, this.t('bulkDay'), dayOptions, (c) => c.blockId === b.id && c.type !== 'overdue');
      }
      const weekly = b.items.filter((it) => it.type === 'weekly');
      for (const it of b.items) if (it.type !== 'weekly') this.row(list, it, dayOptions, it.default, b.id);
      if (weekly.length) {
        const det = list.createEl('details', { cls: 'plain-planner-weekly' });
        const sum = det.createEl('summary');
        sum.createSpan({ text: this.t('weeklyGroup', { n: weekly.length }) });
        this.bulk(sum, '', dayOptions, (c) => c.blockId === b.id && c.type === 'weekly');
        for (const it of weekly) this.row(det, it, dayOptions, it.default, b.id);
      }
    }
    if (this.review.overdue.length) {
      list.createDiv({ cls: 'plain-planner-dayhead' }).createEl('h4', { text: this.t('overdueHeading') });
      for (const o of this.review.overdue) {
        this.row(list, { id: o.id, type: null, text: `${o.text} (${uiMonth(this.plugin.ui(), o.month)})` }, overdueOptions, 'later', 'overdue');
      }
    }
    this.refreshBulks();

    const buttons = contentEl.createDiv({ cls: 'plain-planner-buttons' });
    buttons.createEl('button', { text: this.t('later') }).addEventListener('click', () => this.close());
    const apply = buttons.createEl('button', { text: this.t('apply'), cls: 'mod-cta' });
    apply.addEventListener('click', () => {
      apply.disabled = true;
      void this.plugin.applyReviewDecisions(this.decisions).then(() => this.close());
    });
  }

  override onClose(): void {
    this.contentEl.empty();
  }
}
