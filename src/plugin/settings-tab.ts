// @ts-nocheck -- typed in a later step of the TypeScript move
// The settings tab.

import { PluginSettingTab, Setting } from 'obsidian';
import { cleanSetting } from '../core/routine-files';
import { DEFAULT_SETTINGS } from './env';

// One description of the settings, rendered two ways: declaratively on
// Obsidian 1.13+ (shows up in the settings search) and with the classic
// Setting API on older versions. Built on demand, in the interface language.
export function settingGroups(plugin) {
  const words = plugin.noteWords();
  const t = (key) => plugin.t(key, Object.assign({ spread: plugin.t('actionSpread') }, words));
  return [
    {
      heading: t('headFiles'),
      items: [
        {
          key: 'uiLanguage', type: 'dropdown', name: t('setUiLanguage'), desc: t('setUiLanguageDesc'),
          options: { auto: t('optAuto'), pl: 'Polski', en: 'English' },
        },
        {
          key: 'noteLanguage', type: 'dropdown', name: t('setNoteLanguage'), desc: t('setNoteLanguageDesc'),
          options: { pl: 'Polski', en: 'English' },
        },
        { key: 'dailyPath', type: 'file', name: t('setDailyPath') },
        { key: 'weeklyPath', type: 'file', name: t('setWeeklyPath') },
        { key: 'monthlyPath', type: 'file', name: t('setMonthlyPath') },
        { key: 'yearlyPath', type: 'file', name: t('setYearlyPath') },
        { key: 'holidaysPath', type: 'file', name: t('setHolidaysPath') },
        { key: 'backlogPath', type: 'file', name: t('setBacklogPath'), desc: t('setBacklogPathDesc') },
      ],
    },
    {
      heading: t('headBehaviour'),
      items: [
        { key: 'workTag', type: 'text', name: t('setWorkTag'), desc: t('setWorkTagDesc'), placeholder: '#praca' },
        { key: 'spreadDays', type: 'number', name: t('setSpreadDays'), desc: t('setSpreadDaysDesc'), min: 1, max: 31 },
        { key: 'weekAlert', type: 'toggle', name: t('setWeekAlert'), desc: t('setWeekAlertDesc') },
        { key: 'autoReview', type: 'toggle', name: t('setAutoReview'), desc: t('setAutoReviewDesc') },
      ],
    },
  ];
}

export class PlainPlannerSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  getSettingDefinitions() {
    return settingGroups(this.plugin).map((g) => ({
      type: 'group',
      heading: g.heading,
      items: g.items.map((it) => {
        const control = { type: it.type, key: it.key, defaultValue: DEFAULT_SETTINGS[it.key] };
        if (it.placeholder) control.placeholder = it.placeholder;
        if (it.type === 'file') control.filter = (f) => f.extension === 'md';
        if (it.type === 'dropdown') control.options = it.options;
        if (it.type === 'number') {
          Object.assign(control, { min: it.min, max: it.max, step: 1 });
          control.validate = (v) => (cleanSetting(it, v) === null ? `${it.min}–${it.max}` : undefined);
        }
        return it.desc ? { name: it.name, desc: it.desc, control } : { name: it.name, control };
      }),
    }));
  }

  getControlValue(key) {
    return this.plugin.settings[key];
  }

  // Overridden so a change is stored next to the plugin state; the default
  // would save the settings object alone and drop the rest of data.json.
  async setControlValue(key, value) {
    const item = settingGroups(this.plugin).flatMap((g) => g.items).find((it) => it.key === key);
    if (!item) return;
    const v = cleanSetting(item, value);
    if (v === null) return;
    this.plugin.settings[key] = v;
    await this.plugin.saveState();
    if (key === 'uiLanguage' || key === 'noteLanguage') {
      this.plugin.registerCommands();
      await this.plugin.refreshCheatSheet();
    }
    return v;
  }

  // Fallback for Obsidian older than 1.13.
  display() {
    const { containerEl } = this;
    containerEl.empty();
    for (const g of settingGroups(this.plugin)) {
      new Setting(containerEl).setName(g.heading).setHeading();
      for (const it of g.items) {
        const s = new Setting(containerEl).setName(it.name);
        if (it.desc) s.setDesc(it.desc);
        const value = this.getControlValue(it.key);
        // Language changes redraw the tab so its texts follow at once.
        const save = async (v) => {
          const stored = await this.setControlValue(it.key, v);
          if (stored !== undefined && (it.key === 'uiLanguage' || it.key === 'noteLanguage')) this.display();
        };
        if (it.type === 'toggle') s.addToggle((t) => t.setValue(value).onChange(save));
        else if (it.type === 'dropdown') s.addDropdown((dd) => dd.addOptions(it.options).setValue(value).onChange(save));
        else s.addText((t) => t.setValue(String(value)).setPlaceholder(it.placeholder || '').onChange(save));
      }
    }
  }
}
