#!/usr/bin/env node
/* Builds the static GitHub Pages site + live Web Study App into _site/ */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SITE = path.join(ROOT, '_site');
const APP = path.join(SITE, 'app');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VER = PKG.version || '2.4.0';
const VQ = `?v=${encodeURIComponent(VER)}`;

console.log('1. Refreshing canonical ccc_bundle.json...');
execFileSync('node', [path.join(ROOT, 'mobile', 'bundle-data.cjs')], { cwd: ROOT, stdio: 'inherit' });

fs.rmSync(SITE, { recursive: true, force: true });
fs.mkdirSync(path.join(SITE, 'screenshots'), { recursive: true });
fs.mkdirSync(path.join(SITE, 'assets'), { recursive: true });
fs.mkdirSync(path.join(APP, 'data'), { recursive: true });
fs.mkdirSync(path.join(APP, 'vendor'), { recursive: true });

// 2. Landing page assets
for (const f of ['site.css', 'theme.js']) {
  fs.copyFileSync(path.join(ROOT, 'website', f), path.join(SITE, f));
}
let landingHtml = fs.readFileSync(path.join(ROOT, 'website', 'index.html'), 'utf8');
landingHtml = landingHtml
  .replace(/href="\.\/site\.css"/g, `href="./site.css${VQ}"`)
  .replace(/href="\.\/icon\.svg"/g, `href="./icon.svg${VQ}"`)
  .replace(/src="\.\/(theme\.js|icon\.svg|screenshots\/[^"]+\.png)"/g, (_, rel) => `src="./${rel}${VQ}"`);
fs.writeFileSync(path.join(SITE, 'index.html'), landingHtml, 'utf8');
fs.copyFileSync(path.join(ROOT, 'src', 'assets', 'icon.svg'), path.join(SITE, 'icon.svg'));
fs.copyFileSync(path.join(ROOT, 'src', 'assets', 'icon.svg'), path.join(SITE, 'assets', 'icon.svg'));

const shotDir = path.join(ROOT, 'docs', 'screenshots');
if (fs.existsSync(shotDir)) {
  for (const f of fs.readdirSync(shotDir).filter((x) => x.endsWith('.png'))) {
    fs.copyFileSync(path.join(shotDir, f), path.join(SITE, 'screenshots', f));
  }
}

// 3. Web App assets (_site/app/)
const rendererDir = path.join(ROOT, 'src', 'renderer');
for (const f of fs.readdirSync(rendererDir).filter((x) => /\.(js|css)$/.test(x))) {
  fs.copyFileSync(path.join(rendererDir, f), path.join(APP, f));
}
fs.copyFileSync(path.join(ROOT, 'website', 'web-api.js'), path.join(APP, 'web-api.js'));
fs.copyFileSync(
  path.join(ROOT, 'node_modules', 'marked', 'lib', 'marked.umd.js'),
  path.join(APP, 'vendor', 'marked.umd.js')
);
fs.copyFileSync(
  path.join(ROOT, 'node_modules', 'dompurify', 'dist', 'purify.js'),
  path.join(APP, 'vendor', 'purify.js')
);
fs.copyFileSync(
  path.join(ROOT, 'mobile', 'android', 'app', 'src', 'main', 'assets', 'ccc_bundle.json'),
  path.join(APP, 'data', 'ccc_bundle.json')
);

// 4. Transform renderer index.html for static HTTPS hosting
let html = fs.readFileSync(path.join(rendererDir, 'index.html'), 'utf8');
html = html.replace(
  /<meta http-equiv="Content-Security-Policy"[^>]*>/,
  `<meta http-equiv="Content-Security-Policy"\n        content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self' https://api.github.com https://github.com" />`
);
html = html.replace('../../node_modules/marked/lib/marked.umd.js', `vendor/marked.umd.js${VQ}`);
html = html.replace('../../node_modules/dompurify/dist/purify.js', `vendor/purify.js${VQ}`);
html = html.replace('href="styles.css"', `href="styles.css${VQ}"`);
html = html.replace(/<script src="([a-z0-9_-]+\.js)"><\/script>/gi, (_, js) => `<script src="${js}${VQ}"></script>`);
html = html.replace(`<script src="app.js${VQ}"></script>`, `<script src="web-api.js${VQ}"></script>\n  <script src="app.js${VQ}"></script>`);
fs.writeFileSync(path.join(APP, 'index.html'), html, 'utf8');

// Disable Jekyll so _site/ directories & files serve verbatim
fs.writeFileSync(path.join(SITE, '.nojekyll'), '', 'utf8');

console.log(`Built static website + live Web App at ${SITE}`);
