import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
const path = name => new URL('../' + name, import.meta.url);
const read = name => readFileSync(path(name), 'utf8').replace(/\r\n/g, '\n');
const source = read('ori.user.js');
const cutoff = '// ==/UserScript==';
const cut = source.indexOf(cutoff) + cutoff.length;
if (cut < cutoff.length) throw Error('Missing userscript metadata');
const meta = source.slice(0, cut);
const testMeta = meta.replace(/^\/\/ @match[^\n]*\n/gm,'').replace(cutoff, '// @match       http://127.0.0.1:8765/*\n' + cutoff);
const css = read('css/zen2.css').replace(/^@font-face\s*\{[^}]*raw\.githubusercontent\.com[^}]*\}\s*/, '');
if (/url\(['"]?https?:/i.test(css)) throw Error('External CSS asset');
const assets = { timer_CSS: read('css/timer.css'), comment_CSS: read('css/comment.css'), report_CSS: read('css/report.css'), zen2_CSS: css, configForm_HTML: read('html/config_2.1.html'), version_HTML: read('html/version3.html') };
const modules = ['src/timer-core.js', 'src/timer-ui.js', 'src/comment-core.js', 'src/comment-ui.js', 'src/report-core.js', 'src/report-data.js', 'src/report-ui.js'].filter(name => existsSync(path(name))).map(read).join('\n');
const fixture = process.argv.includes('--fixture');
const out = (fixture ? testMeta : meta) + '\n(function () {\n' +
  'const companionAssets = ' + JSON.stringify(assets) + ';\n' +
  'const companionResource = name => Object.hasOwn(companionAssets,name) ? companionAssets[name] : GM_getResourceText(name);\n' +
  modules + '\n' + source.slice(cut).replaceAll(/GM_getResourceText\(/g, 'companionResource(') + '\n})();\n';
mkdirSync(path('dist/'), { recursive: true });
writeFileSync(path(fixture ? 'dist/redmine-companion.fixture.user.js' : 'dist/redmine-companion.user.js'), out);
