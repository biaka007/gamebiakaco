// node build.mjs → dist/index.html: un solo archivo con todo incrustado (funciona sin internet y con doble clic)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), rd = f => fs.readFileSync(path.join(root, f));
const MIME = { webp: 'image/webp', jpg: 'image/jpeg', mp3: 'audio/mpeg', woff: 'font/woff' }, b64 = f => `data:${MIME[f.split('.').pop()]};base64,` + rd(f).toString('base64');
const done = new Set(), mods = [];
const visit = f => { if (done.has(f)) return; done.add(f); const s = rd('src/' + f).toString(); for (const m of s.matchAll(/from '\.\/([\w.]+)'/g)) visit(m[1]); mods.push([f, s]); };
visit('main.js');
// cada módulo pasa a ser una función con sus exportaciones
const js = 'const $m={};\n' + mods.map(([f, s]) => {
  const names = [...s.matchAll(/\bexport (?:const|let|function|class) (\w+)/g)].map(m => m[1]);
  const body = s.replace(/import \* as (\w+) from '\.\/([\w.]+)';?/g, "const $1=$m['$2'];").replace(/import \{([^}]+)\} from '\.\/([\w.]+)';?/g, "const {$1}=$m['$2'];").replace(/\bexport (?=const|let|function|class)/g, '');
  return `$m['${f}']=(()=>{\n${body}\nreturn{${names.join(',')}};})();`;
}).join('\n');
const list = []; (function walk(d) { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const p = d + '/' + e.name; e.isDirectory() ? walk(p) : MIME[p.split('.').pop()] && !p.includes('/fonts/') && list.push(p); } })('assets');
const css = rd('style.css').toString().replace(/url\((assets\/fonts\/[^)]+)\)/, (_, f) => `url(${b64(f)})`);
const html = rd('index.html').toString().replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`).replace('<script type="module" src="src/main.js"></script>', () => `<script>window.__EMBED={${list.map(f => `"${f}":"${b64(f)}"`).join(',')}};</script>\n<script type="module">${js.replace(/<\/script/g, '<\\/script')}</script>`);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true }); fs.writeFileSync(path.join(root, 'dist/index.html'), html); console.log('dist/index.html', (html.length / 1e6).toFixed(1), 'MB');
