// Renders the cheat sheet code block.

import { MarkdownRenderChild } from 'obsidian';
import { cheatEntries } from '../core/cheat-sheet';
import { uiText } from '../core/ui-text';
import { isMac, todayNow } from './env';
import type { HotkeyMap } from '../core/cheat-sheet';
import type { PlainPlannerPlugin } from './plugin';

export const LABEL_KEY: Record<string, string | undefined> = { WOLNE: 'labelDayOff', HANDLOWA: 'labelShoppingSunday' };

// The ```plain-planner``` block: a collapsible list drawn by the plugin.
// Being a rendered block, clicking it does not switch the editor to the
// block's source, unlike a callout in live preview.
export class CheatSheet extends MarkdownRenderChild {
  plugin: PlainPlannerPlugin;
  constructor(el: HTMLElement, plugin: PlainPlannerPlugin) {
    super(el);
    this.plugin = plugin;
  }
  override onload(): void {
    this.plugin.cheats.add(this);
    void this.plugin.readHotkeys().then((hk) => this.render(hk));
  }
  override onunload(): void {
    this.plugin.cheats.delete(this);
  }
  render(hotkeys: HotkeyMap): void {
    const plugin = this.plugin;
    const lang = plugin.ui();
    const el = this.containerEl;
    el.empty();
    const det = el.createEl('details', { cls: 'plain-planner-cheat' });
    det.open = plugin.cheatOpen;
    det.addEventListener('toggle', () => {
      plugin.cheatOpen = det.open;
    });
    det.createEl('summary', { text: `Plain Planner – ${uiText(lang, 'cheatTitle')}` });
    // Two columns, no header row: command | hotkeys.
    const body = det.createEl('table').createEl('tbody');
    for (const row of cheatEntries(lang, plugin.settings.noteLanguage, hotkeys, isMac(), todayNow().y + 1)) {
      const tr = body.createEl('tr');
      tr.createEl('td', { cls: 'plain-planner-cheat-label', text: row.label });
      const keys = tr.createEl('td', { cls: 'plain-planner-cheat-keys' });
      if (!row.combos.length) keys.createSpan({ cls: 'plain-planner-cheat-none', text: uiText(lang, 'cheatNone') });
      row.combos.forEach((combo, i) => {
        if (i) keys.appendText(' / ');
        combo.forEach((k, j) => {
          if (j) keys.appendText(' + ');
          keys.createEl('kbd', { text: k });
        });
      });
      if (row.after) keys.appendText(`, ${row.after}`);
    }
    det.createEl('p', { text: uiText(lang, 'cheatHint') });
    det.createEl('p', { text: uiText(lang, 'cheatNote') });
  }
}
