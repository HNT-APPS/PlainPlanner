// Loads the built main.js the way Obsidian does, with a small stand-in for
// the \`obsidian\` module (the real one only exists inside the app).
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plain-planner-'));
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
stub.requireApiVersion = () => true;
module.exports = stub;
`);
// .cjs so it loads as CommonJS whatever the package type.
fs.copyFileSync(path.join(__dirname, '../main.js'), path.join(tmp, 'main.cjs'));
const mod = require(path.join(tmp, 'main.cjs'));

module.exports = { mod, obsidianStub: require(stubDir), core: mod.core, PlainPlannerPlugin: mod.default, PlainPlannerSettingTab: mod.PlainPlannerSettingTab };
