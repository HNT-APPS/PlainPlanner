// The settings tab.

import { App, PluginSettingTab, Setting, TFile } from 'obsidian';
import type { SettingControl, SettingDefinitionItem } from 'obsidian';
import { cleanSetting } from '../core/routine-files';
import type { SettingItem, SettingValue } from '../core/types';
import { DEFAULT_SETTINGS } from './env';
import type { SettingKey } from './env';
import type { PlainPlannerPlugin } from './plugin';

type PlannerSetting = SettingItem & { key: SettingKey };
interface SettingGroupDef {
  heading: string;
  items: PlannerSetting[];
}

// One description of the settings, rendered two ways: declaratively on
// Obsidian 1.13+ (shows up in the settings search) and with the classic
// Setting API on older versions. Built on demand, in the interface language.
export function settingGroups(plugin: PlainPlannerPlugin): SettingGroupDef[] {
  const words = plugin.noteWords();
  const t = (key: string) => plugin.t(key, { spread: plugin.t('actionSpread'), ...words });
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

// The declarative control for one setting.
function controlOf(it: PlannerSetting): SettingControl {
  const key = it.key;
  const def = DEFAULT_SETTINGS[key];
  const placeholder = it.placeholder ? { placeholder: it.placeholder } : {};
  switch (it.type) {
    case 'toggle':
      return { type: 'toggle', key, defaultValue: Boolean(def) };
    case 'dropdown':
      return { type: 'dropdown', key, defaultValue: String(def), options: it.options || {} };
    case 'file':
      return { type: 'file', key, defaultValue: String(def), ...placeholder, filter: (f: TFile) => f.extension === 'md' };
    case 'number':
      return {
        type: 'number', key, defaultValue: Number(def), ...placeholder, min: it.min, max: it.max, step: 1,
        validate: (v: number) => (cleanSetting(it, v) === null ? `${it.min ?? ''}–${it.max ?? ''}` : undefined),
      };
    default:
      return { type: 'text', key, defaultValue: String(def), ...placeholder };
  }
}

export class PlainPlannerSettingTab extends PluginSettingTab {
  plugin: PlainPlannerPlugin;

  constructor(app: App, plugin: PlainPlannerPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  override getSettingDefinitions(): SettingDefinitionItem[] {
    return settingGroups(this.plugin).map((g) => ({
      type: 'group',
      heading: g.heading,
      items: g.items.map((it) => {
        const control = controlOf(it);
        return it.desc ? { name: it.name, desc: it.desc, control } : { name: it.name, control };
      }),
    }));
  }

  override getControlValue(key: string): unknown {
    return this.plugin.settings[key as SettingKey];
  }

  // Overridden so a change is stored next to the plugin state; the default
  // would save the settings object alone and drop the rest of data.json.
  override async setControlValue(key: string, value: unknown): Promise<void> {
    await this.store(key, value);
  }

  // Stores a cleaned value; returns it, or undefined when it was rejected.
  async store(key: string, value: unknown): Promise<SettingValue | undefined> {
    const item = settingGroups(this.plugin).flatMap((g) => g.items).find((it) => it.key === key);
    if (!item) return;
    const v = cleanSetting(item, value);
    if (v === null) return;
    Object.assign(this.plugin.settings, { [item.key]: v });
    await this.plugin.saveState();
    if (key === 'uiLanguage' || key === 'noteLanguage') {
      this.plugin.registerCommands();
      await this.plugin.refreshCheatSheet();
    }
    return v;
  }

  // Fallback for Obsidian older than 1.13.
  override display(): void {
    const { containerEl } = this;
    containerEl.empty();
    for (const g of settingGroups(this.plugin)) {
      new Setting(containerEl).setName(g.heading).setHeading();
      for (const it of g.items) {
        const s = new Setting(containerEl).setName(it.name);
        if (it.desc) s.setDesc(it.desc);
        const value = this.getControlValue(it.key);
        // Language changes redraw the tab so its texts follow at once.
        const save = (v: SettingValue) => {
          void this.store(it.key, v).then((stored) => {
            if (stored !== undefined && (it.key === 'uiLanguage' || it.key === 'noteLanguage')) this.display();
          });
        };
        if (it.type === 'toggle') s.addToggle((t) => t.setValue(Boolean(value)).onChange(save));
        else if (it.type === 'dropdown') s.addDropdown((dd) => dd.addOptions(it.options || {}).setValue(String(value)).onChange(save));
        else s.addText((t) => t.setValue(String(value)).setPlaceholder(it.placeholder || '').onChange(save));
      }
    }
  }
}
