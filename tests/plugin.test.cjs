// Run: node --test tests/*.test.cjs  (loads main.js with a minimal stand-in for the `obsidian` module)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plain-planner-plugin-'));
const stubDir = path.join(tmp, 'node_modules', 'obsidian');
fs.mkdirSync(stubDir, { recursive: true });
fs.writeFileSync(path.join(stubDir, 'index.js'), `
const notices = [];
class Plugin { constructor(app, manifest) { this.app = app; this.manifest = manifest; } }
class PluginSettingTab { constructor(app, plugin) { this.app = app; this.plugin = plugin; } }
class Modal {}
class SuggestModal {}
class FuzzySuggestModal {}
class Setting {}
class MarkdownRenderChild { constructor(el) { this.containerEl = el; } }
class Notice { constructor(msg) { notices.push(msg); } }
class TFile { constructor(path) { this.path = path; this.basename = path.replace(/\\.md$/, ''); this.extension = 'md'; } }
const normalizePath = (p) => p;
const stub = { Plugin, PluginSettingTab, Modal, SuggestModal, FuzzySuggestModal, MarkdownRenderChild, Setting, Notice, TFile, normalizePath, notices };
stub.appLanguage = 'en';
stub.getLanguage = () => stub.appLanguage;
module.exports = stub;
`);
fs.copyFileSync(path.join(__dirname, '../main.js'), path.join(tmp, 'main.cjs'));
const PlainPlannerPlugin = require(path.join(tmp, 'main.cjs'));
const obsidianStub = require(stubDir);
const { TFile } = obsidianStub;
global.window = { setInterval: () => 0 };
const d = new Date();
const TODAY = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const lines = (t) => t.split('\n').filter(Boolean);

// In-memory vault; `interfere(text)` may return another text to simulate an
// edit that lands between the plugin's read and its write.
function makePlugin(files, saved = { settings: { dailyPath: 'TODO DAILY.md' } }) {
  const tfiles = new Map(Object.keys(files).map((p) => [p, new TFile(p)]));
  const vault = {
    interfere: null,
    on: () => {},
    getAbstractFileByPath: (p) => tfiles.get(p) || null,
    read: async (f) => files[f.path],
    process: async (f, fn) => {
      if (vault.interfere) {
        const edited = vault.interfere(files[f.path]);
        vault.interfere = null;
        if (edited !== undefined) files[f.path] = edited;
      }
      files[f.path] = fn(files[f.path]);
      return files[f.path];
    },
    configDir: '.obsidian',
    create: async (p, text) => { files[p] = text; tfiles.set(p, new TFile(p)); },
    folders: [],
    createFolder: async (p) => { vault.folders.push(p); },
    adapter: {
      exists: async () => true, mkdir: async () => {}, write: async () => {}, list: async () => ({ files: [] }), remove: async () => {},
      read: async (p) => { if (!(p in files)) throw new Error('missing'); return files[p]; },
    },
  };
  const plugin = new PlainPlannerPlugin({ vault }, { dir: '.obsidian/plugins/plain-planner' });
  plugin.loadData = async () => saved;
  plugin.saveData = async (d) => { plugin.savedData = d; };
  return { plugin, files, vault };
}

test('editDaily writes the change and records it for undo', async () => {
  const { plugin, files } = makePlugin({ 'TODO DAILY.md': 'a\n' });
  await plugin.loadState();
  plugin.undoOpen = { before: null, after: null };
  const res = await plugin.editDaily((model) => {
    model.preamble.push('b');
    plugin.state.filledDays.add(TODAY);
    return { changed: true };
  });
  assert.ok(res);
  assert.deepEqual(lines(files['TODO DAILY.md']), ['a', 'b']);
  assert.equal(plugin.undoOpen.before, 'a\n');
  assert.equal(plugin.undoOpen.after, files['TODO DAILY.md']);
});

test('editDaily keeps an edit made during the write and runs again on it', async () => {
  const { plugin, files, vault } = makePlugin({ 'TODO DAILY.md': 'a\n' });
  await plugin.loadState();
  let runs = 0;
  vault.interfere = () => 'a\nuser\n';
  await plugin.editDaily((model) => {
    runs++;
    // Like generateMonth: do the work only once per day, remembered in marks.
    if (plugin.state.filledDays.has(TODAY)) return { changed: false };
    plugin.state.filledDays.add(TODAY);
    model.preamble.push('routine');
    return { changed: true };
  });
  assert.equal(runs, 2);
  assert.deepEqual(lines(files['TODO DAILY.md']), ['a', 'user', 'routine']);
  assert.ok(plugin.state.filledDays.has(TODAY));
});

test('settings: declarative definitions cover every setting, saving keeps plugin state', async () => {
  const { plugin } = makePlugin({}, { settings: { spreadDays: 5 }, filledDays: [TODAY] });
  await plugin.loadState();
  const tab = new PlainPlannerPlugin.PlainPlannerSettingTab(plugin.app, plugin);
  const keys = tab.getSettingDefinitions().flatMap((g) => g.items.map((i) => i.control.key)).sort();
  assert.deepEqual(keys, Object.keys(plugin.settings).sort());
  assert.equal(tab.getControlValue('spreadDays'), 5);
  await tab.setControlValue('spreadDays', 40);
  assert.equal(plugin.settings.spreadDays, 5);
  await tab.setControlValue('workTag', '  #work ');
  assert.equal(plugin.settings.workTag, '#work');
  assert.deepEqual(plugin.savedData.filledDays, [TODAY]);
});

test('note language: Polish for settings from the old version, else follows the app', async () => {
  const old = makePlugin({}, { settings: { spreadDays: 5 } }).plugin;
  await old.loadState();
  assert.equal(old.settings.noteLanguage, 'pl');
  const fresh = makePlugin({}, {}).plugin;
  await fresh.loadState();
  assert.equal(fresh.settings.noteLanguage, 'en'); // app in English
  const chosen = makePlugin({}, { settings: { noteLanguage: 'en' } }).plugin;
  await chosen.loadState();
  assert.equal(chosen.settings.noteLanguage, 'en');
});

// Runs onload with the Obsidian calls it needs and returns the command names.
async function loadCommands(saved, appLanguage) {
  obsidianStub.appLanguage = appLanguage;
  const { plugin } = makePlugin({}, saved);
  plugin.app.workspace = { on: () => {}, onLayoutReady: () => {} };
  const commands = {};
  plugin.addCommand = (c) => { commands[c.id] = c.name; };
  plugin.addSettingTab = () => {};
  plugin.registerEvent = () => {};
  plugin.registerInterval = () => {};
  plugin.registerMarkdownCodeBlockProcessor = () => {};
  await plugin.onload();
  obsidianStub.appLanguage = 'en';
  return { plugin, commands };
}

test('interface language: follows Obsidian on auto, the setting otherwise', async () => {
  let { commands } = await loadCommands({}, 'pl');
  assert.equal(commands['generate-month'], 'Rozpisz miesiąc');
  assert.equal(commands['move-next-month'], 'Przenieś na następny miesiąc (BEZ DATY)');
  ({ commands } = await loadCommands({}, 'de'));
  assert.equal(commands['generate-month'], 'Fill in a month');
  ({ commands } = await loadCommands({ settings: { uiLanguage: 'en', noteLanguage: 'pl' } }, 'pl'));
  assert.equal(commands['move-next-month'], 'Move to next month (BEZ DATY)'); // note keyword stays in the note language
});

test('interface language: notices and settings use it', async () => {
  const { plugin } = await loadCommands({ settings: { uiLanguage: 'en' } }, 'pl');
  obsidianStub.notices.length = 0;
  await plugin.undoLast();
  assert.deepEqual(obsidianStub.notices, ['Plain Planner: nothing to undo.']);
  const tab = new PlainPlannerPlugin.PlainPlannerSettingTab(plugin.app, plugin);
  const groups = tab.getSettingDefinitions();
  assert.equal(groups[0].heading, 'Files');
  assert.equal(groups[0].items[0].name, 'Interface language');
  await tab.setControlValue('uiLanguage', 'pl');
  assert.equal(tab.getSettingDefinitions()[0].heading, 'Pliki');
  await tab.setControlValue('uiLanguage', 'xx');
  assert.equal(plugin.settings.uiLanguage, 'pl');
});

test('setup: asked for when no daily note is set or it is gone, routine files are optional', async () => {
  const fresh = makePlugin({}, {}).plugin;
  await fresh.loadState();
  assert.equal(fresh.settings.dailyPath, '');
  assert.equal(fresh.dailyFile(), null);
  let asked = 0;
  fresh.openSetup = () => { asked++; };
  assert.equal(await fresh.editDaily(() => ({ changed: true })), null);
  assert.equal(asked, 1);

  obsidianStub.notices.length = 0;
  const { plugin } = makePlugin({ 'TODO DAILY.md': '' }, { settings: { dailyPath: 'TODO DAILY.md', weeklyPath: 'gone.md' } });
  await plugin.loadState();
  await plugin.readSources();
  await plugin.readSources();
  assert.deepEqual(obsidianStub.notices, ['Plain Planner: file gone.md not found']); // once, unset files silent
});

test('setup: renaming a file inside Obsidian updates its setting', async () => {
  const { plugin } = makePlugin({ 'TODO DAILY.md': '' });
  await plugin.loadState();
  await plugin.onRename(new TFile('Plan/My plan.md'), 'TODO DAILY.md');
  assert.equal(plugin.settings.dailyPath, 'Plan/My plan.md');
  assert.equal(plugin.savedData.settings.dailyPath, 'Plan/My plan.md');
});

test('backlog: renaming it or moving the daily note keeps the same backlog file', async () => {
  // Backlog renamed (e.g. an icon added to its name).
  const a = makePlugin({ 'TODO DAILY.md': '', 'BACKLOG.md': '' }).plugin;
  await a.loadState();
  await a.onRename(new TFile('📦 BACKLOG.md'), 'BACKLOG.md');
  assert.equal(a.backlogPath(), '📦 BACKLOG.md');
  assert.equal(a.savedData.settings.backlogPath, '📦 BACKLOG.md');
  // Daily note moved to a folder while the backlog stays where it was.
  const b = makePlugin({ 'TODO DAILY.md': '', 'BACKLOG.md': '' }).plugin;
  await b.loadState();
  await b.onRename(new TFile('Plan/TODO DAILY.md'), 'TODO DAILY.md');
  assert.equal(b.settings.dailyPath, 'Plan/TODO DAILY.md');
  assert.equal(b.backlogPath(), 'BACKLOG.md');
  // No backlog yet: it still follows the daily note.
  const c = makePlugin({ 'TODO DAILY.md': '' }).plugin;
  await c.loadState();
  await c.onRename(new TFile('Plan/TODO DAILY.md'), 'TODO DAILY.md');
  assert.equal(c.settings.backlogPath, '');
  assert.equal(c.backlogPath(), 'Plan/BACKLOG.md');
});

test('setup: creates the note with the cheat sheet block; hotkey changes redraw it', async () => {
  const { plugin, files } = makePlugin({}, {});
  await plugin.loadState();
  plugin.app.workspace = { openLinkText: () => {} };
  plugin.registerCommands = () => {};
  let done;
  const origOpen = obsidianStub.Modal.prototype.open;
  obsidianStub.Modal.prototype.open = function () { done = this.done; };
  plugin.openSetup(false);
  obsidianStub.Modal.prototype.open = origOpen;
  await done('Plan.md', 'pl');
  assert.equal(plugin.settings.dailyPath, 'Plan.md');
  assert.equal(plugin.settings.noteLanguage, 'pl');
  assert.equal(plugin.settings.uiLanguage, 'pl');
  assert.ok(files['Plan.md'].startsWith('\n```plain-planner\n'));
  // Hotkey changes redraw the blocks on screen; the note is not rewritten.
  const before = files['Plan.md'];
  const drawn = [];
  plugin.cheats = new Set([{ render: (hk) => drawn.push(hk) }]);
  files['.obsidian/hotkeys.json'] = JSON.stringify({ 'plain-planner:generate-month': [{ modifiers: ['Mod'], key: 'M' }] });
  await plugin.refreshCheatSheet();
  assert.deepEqual(drawn[0]['plain-planner:generate-month'], [{ modifiers: ['Mod'], key: 'M' }]);
  assert.equal(files['Plan.md'], before);
});

test('fill in the year: points to "Fill in a month" while the current month is missing', async () => {
  const { plugin, files } = makePlugin({ 'TODO DAILY.md': '' }, { settings: { dailyPath: 'TODO DAILY.md', uiLanguage: 'en' } });
  await plugin.loadState();
  obsidianStub.notices.length = 0;
  await plugin.doYearlyRest(true);
  const hint = obsidianStub.notices.some((n) => n.includes('use "Fill in a month"'));
  // In December nothing is added without the next-year question, so no file change either way is fine.
  if (new Date().getMonth() !== 11) assert.ok(/BEZ DATY|NO DATE/.test(files['TODO DAILY.md']));
  assert.ok(hint);
  obsidianStub.notices.length = 0;
  const m = new Date().getMonth() + 1;
  const name = ['STYCZEŃ', 'LUTY', 'MARZEC', 'KWIECIEŃ', 'MAJ', 'CZERWIEC', 'LIPIEC', 'SIERPIEŃ', 'WRZESIEŃ', 'PAŹDZIERNIK', 'LISTOPAD', 'GRUDZIEŃ'][m - 1];
  files['TODO DAILY.md'] = `## **${name} ${new Date().getFullYear()}**\n### BEZ DATY\n`;
  await plugin.doYearlyRest(true);
  assert.ok(!obsidianStub.notices.some((n) => n.includes('Fill in a month')));
});

test('backlog: the command creates BACKLOG.md on first use, then appends to it', async () => {
  const { plugin, files } = makePlugin({ 'TODO DAILY.md': '### 12.11 CZWARTEK\n- [ ] rower\n- [ ] kask\n' });
  await plugin.loadState();
  plugin.backup = async () => {};
  const year = new Date().getFullYear() + 1;
  let text = files['TODO DAILY.md'];
  let cursor = { from: 1, to: 1 };
  const editor = {
    getCursor: (w) => ({ line: cursor[w], ch: 0 }),
    getValue: () => text,
    setValue: (v) => { text = v; },
    setCursor: () => {},
    lineCount: () => text.split('\n').length,
  };
  await plugin.moveSelectionToBacklog(editor);
  assert.equal(files['BACKLOG.md'], `# ${year}\n- [ ] rower\n`);
  assert.equal(text, '### 12.11 CZWARTEK\n- [ ] kask\n');
  await plugin.moveSelectionToBacklog(editor);
  assert.equal(files['BACKLOG.md'], `# ${year}\n- [ ] rower\n- [ ] kask\n`);
  obsidianStub.notices.length = 0;
  cursor = { from: 0, to: 0 };
  await plugin.moveSelectionToBacklog(editor);
  assert.equal(obsidianStub.notices.length, 1, 'a heading is not moved');
});

test('create a routine: file in the RUTYNY folder, set in the settings, opened; existing file is taken as is', async () => {
  const { plugin, files, vault } = makePlugin({ 'TODO DAILY.md': '' }, { settings: { dailyPath: 'TODO DAILY.md', noteLanguage: 'pl' } });
  await plugin.loadState();
  const opened = [];
  plugin.app.workspace = { openLinkText: (p) => opened.push(p) };
  assert.deepEqual(plugin.missingRoutines(), ['weekly', 'monthly', 'yearly', 'holidays']);
  await plugin.createRoutine('weekly');
  assert.deepEqual(vault.folders, ['RUTYNY']);
  assert.ok(files['RUTYNY/RUTYNA TYGODNIOWA.md'].startsWith('\n%% Po każdej zmianie w tym pliku uruchom komendę „Rozpisz rutyny”'));
  assert.equal(plugin.settings.weeklyPath, 'RUTYNY/RUTYNA TYGODNIOWA.md');
  assert.equal(plugin.savedData.settings.weeklyPath, 'RUTYNY/RUTYNA TYGODNIOWA.md');
  assert.deepEqual(opened, ['RUTYNY/RUTYNA TYGODNIOWA.md']);
  assert.deepEqual(plugin.missingRoutines(), ['monthly', 'yearly', 'holidays']);

  files['RUTYNY/ŚWIĘTA.md'] = '24.12 Wigilia\n';
  const tf = new TFile('RUTYNY/ŚWIĘTA.md');
  const get = vault.getAbstractFileByPath;
  vault.getAbstractFileByPath = (p) => (p === tf.path || p === 'RUTYNY' ? tf : get(p));
  await plugin.createRoutine('holidays');
  assert.equal(files['RUTYNY/ŚWIĘTA.md'], '24.12 Wigilia\n', 'an existing file is not overwritten');
  assert.equal(plugin.settings.holidaysPath, 'RUTYNY/ŚWIĘTA.md');
  assert.deepEqual(vault.folders, ['RUTYNY']);
});

test('nothing is filled in by itself: start-up leaves the plan alone', async () => {
  const files = { 'TODO DAILY.md': '', 'W.md': '## PONIEDZIAŁEK\nnauka\n## WTOREK\nnauka\n## ŚRODA\nnauka\n## CZWARTEK\nnauka\n## PIĄTEK\nnauka\n## SOBOTA\nnauka\n## NIEDZIELA\nnauka\n' };
  const { plugin } = makePlugin(files, { settings: { dailyPath: 'TODO DAILY.md', weeklyPath: 'W.md', autoGenerate: true } });
  await plugin.loadState();
  assert.equal(plugin.settings.autoGenerate, undefined, 'the old setting is dropped');
  plugin.backup = async () => {};
  plugin.settings.weekAlert = false;
  await plugin.dailyRun(false);
  assert.equal(files['TODO DAILY.md'], '');
});

test('fill in a month writes out the days; fill in routines adds the weekly routine to that month only', async () => {
  const files = { 'TODO DAILY.md': '', 'W.md': '## PONIEDZIAŁEK\nnauka\n## WTOREK\nnauka\n## ŚRODA\nnauka\n## CZWARTEK\nnauka\n## PIĄTEK\nnauka\n## SOBOTA\nnauka\n## NIEDZIELA\nnauka\n' };
  const { plugin } = makePlugin(files, { settings: { dailyPath: 'TODO DAILY.md', weeklyPath: 'W.md' } });
  await plugin.loadState();
  plugin.backup = async () => {};
  const t = new Date();
  const next = new Date(t.getFullYear(), t.getMonth() + 1, 1);
  await plugin.doGenerate(next.getFullYear(), next.getMonth() + 1, true);
  const written = files['TODO DAILY.md'];
  assert.ok(/### 01\./.test(written), 'every day of the month is there');
  assert.ok(!/nauka/.test(written), 'no weekly routine yet');
  await plugin.doFillRoutines(next.getFullYear(), next.getMonth() + 1);
  const days = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  assert.equal((files['TODO DAILY.md'].match(/^nauka$/gm) || []).length, days);
  const ym = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
  assert.deepEqual(Object.keys(plugin.state.routineMonths), [ym]);
  // Without weekly / monthly routine files there is nothing to fill in.
  const bare = makePlugin({ 'TODO DAILY.md': '' }).plugin;
  await bare.loadState();
  obsidianStub.notices.length = 0;
  await bare.doFillRoutines(next.getFullYear(), next.getMonth() + 1);
  assert.match(obsidianStub.notices[0], /Create a routine|Utwórz rutynę/);
});

test('every dialog shows the plugin name', () => {
  const src = fs.readFileSync(path.join(__dirname, '../main.js'), 'utf8');
  const classes = src.split(/\n  class /).slice(1);
  const modals = classes.filter((c) => /^\w+ extends Modal\b/.test(c));
  const pickers = classes.filter((c) => /^\w+ extends SuggestModal\b/.test(c));
  assert.ok(modals.length >= 5 && pickers.length >= 2);
  for (const c of modals) assert.match(c, /brand\(contentEl\)/, c.split(' ')[0]);
  for (const c of pickers) assert.match(c, /setPlaceholder\(`\$\{PLUGIN_NAME\}: /, c.split(' ')[0]);
});

test('new month unticks the monthly routine, new year the yearly one; a day in the same month changes nothing', async () => {
  const monthly = '## 1\n- [x] rachunki\n- [ ] faktura\n## 15\n  - [X] podlewanie\nnotatka [x] w tekście\n';
  const yearly = '## STYCZEŃ\n- [x] przegląd auta\n';
  const files = { 'TODO DAILY.md': '', 'M.md': monthly, 'Y.md': yearly };
  const { plugin } = makePlugin(files, {
    settings: { dailyPath: 'TODO DAILY.md', monthlyPath: 'M.md', yearlyPath: 'Y.md' },
    lastMonthly: '2026-11', lastYearly: '2026',
  });
  await plugin.loadState();
  const said = [];
  plugin.say = (key) => { said.push(key); };

  await plugin.resetIfNeeded({ y: 2026, m: 11, d: 30 });
  assert.equal(files['M.md'], monthly, 'same month: ticks stay');
  assert.deepEqual(said, []);

  await plugin.resetIfNeeded({ y: 2026, m: 12, d: 1 });
  assert.equal(files['M.md'], '## 1\n- [ ] rachunki\n- [ ] faktura\n## 15\n  - [ ] podlewanie\nnotatka [x] w tekście\n');
  assert.equal(files['Y.md'], yearly, 'new month only: the yearly routine stays ticked');
  assert.deepEqual(said, ['newMonthUnchecked']);
  assert.equal(plugin.savedData.lastMonthly, '2026-12');

  files['M.md'] = '- [x] rachunki\n';
  await plugin.resetIfNeeded({ y: 2026, m: 12, d: 15 });
  assert.equal(files['M.md'], '- [x] rachunki\n', 'ticked again later in December: kept');

  await plugin.resetIfNeeded({ y: 2027, m: 1, d: 1 });
  assert.equal(files['M.md'], '- [ ] rachunki\n');
  assert.equal(files['Y.md'], '## STYCZEŃ\n- [ ] przegląd auta\n');
  assert.deepEqual(said, ['newMonthUnchecked', 'newMonthUnchecked', 'newYearUnchecked']);
  assert.equal(plugin.savedData.lastYearly, '2027');
});

test('first run without a stored month only remembers it, nothing is unticked', async () => {
  const files = { 'TODO DAILY.md': '', 'M.md': '- [x] rachunki\n' };
  const { plugin } = makePlugin(files, { settings: { dailyPath: 'TODO DAILY.md', monthlyPath: 'M.md' } });
  await plugin.loadState();
  plugin.say = () => { throw new Error('no notice expected'); };
  await plugin.resetIfNeeded({ y: 2026, m: 12, d: 1 });
  assert.equal(files['M.md'], '- [x] rachunki\n');
  assert.equal(plugin.savedData.lastMonthly, '2026-12');
});

test('new month without routines filled in: a reminder once a day, none once they are filled in', async () => {
  const weekly = '## PONIEDZIAŁEK\nnauka\n## WTOREK\n## ŚRODA\n## CZWARTEK\n## PIĄTEK\n## SOBOTA\n## NIEDZIELA\n';
  const files = { 'TODO DAILY.md': '', 'W.md': weekly };
  const { plugin } = makePlugin(files, { settings: { dailyPath: 'TODO DAILY.md', weeklyPath: 'W.md', uiLanguage: 'pl' } });
  await plugin.loadState();
  plugin.backup = async () => {};
  plugin.settings.weekAlert = false;
  const said = [];
  plugin.say = (key, vars) => { said.push([key, vars]); };

  await plugin.dailyRun(false);
  const reminders = () => said.filter(([k]) => k === 'routinesReminder');
  assert.equal(reminders().length, 1);
  assert.match(plugin.t('routinesReminder', reminders()[0][1]), /^\S+ nie ma jeszcze rozpisanych rutyn .*„Rozpisz rutyny”/);
  assert.equal(files['TODO DAILY.md'], '', 'only a reminder: nothing is filled in');

  await plugin.dailyRun(false);
  assert.equal(reminders().length, 1, 'not again the same day');

  plugin.state.routineReminder = '2000-01-01';
  const t = new Date();
  await plugin.doFillRoutines(t.getFullYear(), t.getMonth() + 1);
  await plugin.dailyRun(false);
  assert.equal(reminders().length, 1, 'routines filled in: no reminder');
});

test('no reminder without a weekly or monthly routine', async () => {
  const { plugin } = makePlugin({ 'TODO DAILY.md': '' });
  await plugin.loadState();
  plugin.backup = async () => {};
  plugin.settings.weekAlert = false;
  const said = [];
  plugin.say = (key) => { said.push(key); };
  await plugin.dailyRun(false);
  assert.ok(!said.includes('routinesReminder'));
});
