// Separate generated entry; the existing index.html and production manifest are unchanged.
import { readFile, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
await access(new URL('ui/dist-overview/magic-overview.js', root));
const original = await readFile(new URL('index.html', root), 'utf8');
// This preview copy does not register or replace the production service worker.
const copy = original.replace(/  <!-- ลงทะเบียน Service Worker[^]*?<\/script>/, '')
  .replace('</head>', '<link rel="stylesheet" href="css/magic-overview-shell.css">\n</head>')
  .replace('</body>', '<script src="js/magic-overview-bridge.js"></script>\n<script type="module" src="ui/dist-overview/magic-overview.js"></script>\n</body>');
if (copy === original || copy.includes("navigator.serviceWorker.register(")) throw Error('Preview entry assembly failed');
await writeFile(new URL('overview-magic.html', root), copy);
console.log('Generated separate overview: ' + fileURLToPath(new URL('overview-magic.html', root)));
