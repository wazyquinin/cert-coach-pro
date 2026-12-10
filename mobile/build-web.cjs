// Builds mobile/www from src/renderer for the Android (Capacitor) app.
// Data comes from the desktop main process itself: main.js is loaded with a stubbed
// electron module and its IPC handlers are called once per exam, so the phone gets
// exactly what the desktop app would show. Nothing in src/ is changed.
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'www');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ccc-mobile-'));
const pkg = require(path.join(ROOT, 'package.json'));

const handlers = {};
const noop = () => {};
const electronStub = {
  app: { getPath: () => tmp, getVersion: () => pkg.version, whenReady: () => new Promise(noop), on: noop },
  BrowserWindow: function () {},
  ipcMain: { handle: (name, fn) => (handlers[name] = fn) },
  dialog: {},
  safeStorage: { isEncryptionAvailable: () => false },
  shell: {},
  nativeTheme: {},
};
const origLoad = Module._load;
Module._load = function (req, ...rest) {
  return req === 'electron' ? electronStub : origLoad.call(this, req, ...rest);
};
require(path.join(ROOT, 'src', 'main.js'));
Module._load = origLoad;

const call = (name, ...args) => handlers[name]({}, ...args);
const setExam = (id) => fs.writeFileSync(path.join(tmp, 'settings.json'), JSON.stringify({ exam: id }));

const exams = call('exams:list');
const perExam = {};
for (const e of exams) {
  setExam(e.id);
  perExam[e.id] = {
    bank: call('bank:list').bank,
    lessons: call('lessons:list'),
    learn: call('learn:get'),
    appInfo: call('app:info'),
  };
}
const defId = exams.some((e) => e.id === 'CCAR-F') ? 'CCAR-F' : exams[0].id;
setExam(defId);
const data = { exams, learn: perExam[defId].learn, appInfo: perExam[defId].appInfo, perExam };
fs.rmSync(tmp, { recursive: true, force: true });

// Copy the renderer and vendor scripts, then point index.html at them.
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'src', 'renderer'), OUT, { recursive: true });
fs.mkdirSync(path.join(OUT, 'vendor'));
fs.mkdirSync(path.join(OUT, 'assets'));
fs.copyFileSync(path.join(ROOT, 'src/assets/icon.svg'), path.join(OUT, 'assets/icon.svg'));
fs.copyFileSync(path.join(ROOT, 'node_modules/marked/lib/marked.umd.js'), path.join(OUT, 'vendor/marked.umd.js'));
fs.copyFileSync(path.join(ROOT, 'node_modules/dompurify/dist/purify.js'), path.join(OUT, 'vendor/purify.js'));
fs.writeFileSync(path.join(OUT, 'data.js'), `window.CCC_DATA = ${JSON.stringify(data)};\n`);
fs.copyFileSync(path.join(__dirname, 'mobile-api.js'), path.join(OUT, 'mobile-api.js'));
// Question style checks (CommonJS in src/) for questions pulled in by sync, as window.hardIssues.
const style = fs.readFileSync(path.join(ROOT, 'src/bank-style.js'), 'utf8');
fs.writeFileSync(path.join(OUT, 'bank-style.js'), `(() => {\nconst module = { exports: {} };\n${style}\nwindow.hardIssues = module.exports.hardIssues;\n})();\n`);
fs.copyFileSync(path.join(__dirname, 'mobile.css'), path.join(OUT, 'mobile.css'));
fs.copyFileSync(path.join(__dirname, 'mobile-learn.js'), path.join(OUT, 'mobile-learn.js'));

// Dark mode: Electron forces prefers-color-scheme from the theme setting; a WebView can't,
// so each dark media block outside comments becomes ":root.dark { ... }"
// (CSS nesting, with the inner ":root" turned into "&"). mobile-api.js toggles the class.
let css = fs.readFileSync(path.join(OUT, 'styles.css'), 'utf8');
const HEAD = '@media (prefers-color-scheme: dark) {';
const inComment = (src, pos) => {
  const open = src.lastIndexOf('/*', pos);
  if (open < 0) return false;
  const close = src.lastIndexOf('*/', pos);
  return open > close;
};
let darkBlocks = 0;
for (let i = css.indexOf(HEAD); i >= 0; i = css.indexOf(HEAD, i + HEAD.length)) {
  if (inComment(css, i)) continue;
  let depth = 0, j = i + HEAD.length - 1;
  for (; j < css.length; j++) {
    if (css[j] === '{') depth++;
    else if (css[j] === '}' && --depth === 0) break;
  }
  const body = css.slice(i + HEAD.length, j).replace(/:root(?![\w-])/g, '&');
  css = css.slice(0, i) + ':root.dark {' + body + css.slice(j);
  darkBlocks++;
}
if (darkBlocks !== 1) throw new Error(`Expected 1 dark theme block in styles.css, converted ${darkBlocks}`);
if (!css.includes(':root {\n  /* Core surfaces */')) throw new Error('styles.css missing intact :root light tokens');
fs.writeFileSync(path.join(OUT, 'styles.css'), css);

let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
const swap = (a, b) => {
  if (!html.includes(a)) throw new Error('index.html: not found: ' + a);
  html = html.replace(a, b);
};
swap('../../node_modules/marked/lib/marked.umd.js', 'vendor/marked.umd.js');
swap('../../node_modules/dompurify/dist/purify.js', 'vendor/purify.js');
swap('<script src="app.js"></script>', '<script src="data.js"></script>\n  <script src="bank-style.js"></script>\n  <script src="mobile-api.js"></script>\n  <script src="app.js"></script>');
swap('<link rel="stylesheet" href="styles.css" />', '<link rel="stylesheet" href="styles.css" />\n  <link rel="stylesheet" href="mobile.css" />');
swap('<script src="browse.js"></script>', '<script src="browse.js"></script>\n  <script src="mobile-learn.js"></script>');
swap('../assets/icon.svg', 'assets/icon.svg');
swap('width=device-width, initial-scale=1', 'width=device-width, initial-scale=1, viewport-fit=cover');
fs.writeFileSync(path.join(OUT, 'index.html'), html);

const totalLessons = Object.values(perExam).reduce((sum, x) => sum + ((x.learn && x.learn.lessons) || x.lessons || []).length, 0);
const n = Object.entries(perExam).map(([id, x]) => `${id}: ${x.bank.length} Qs, ${((x.learn && x.learn.lessons) || x.lessons || []).length} lessons`).join('; ');
console.log(`www built. ${darkBlocks} dark block. ${totalLessons} total Learn lessons. ${n}`);
