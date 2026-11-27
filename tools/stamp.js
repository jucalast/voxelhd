'use strict';
/* tools/stamp.js — grava um hash de conteúdo em cada <script src> e <link href> do index.html (?v=abc123).
   Evita que um visitante receba o HTML novo com um script antigo do cache (o GitHub Pages cacheia ~10 min).
   Uso:  node tools/stamp.js          (atualiza o index.html)
         node tools/stamp.js --check  (só confere; sai com erro se algum carimbo estiver desatualizado) */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const indexPath = path.join(root, 'index.html');
const RE = /(<script src="|<link rel="stylesheet" href=")((?:js|css)\/[^"?]+)(?:\?v=[0-9a-f]+)?(")/g;

// hash do conteúdo com fim de linha normalizado (CRLF/LF não mudam o carimbo)
function hashOf(rel) {
  const txt = fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n');
  return crypto.createHash('sha1').update(txt).digest('hex').slice(0, 8);
}
function stamped(html) { return html.replace(RE, (m, a, rel, q) => a + rel + '?v=' + hashOf(rel) + q); }

if (require.main === module) {
  const html = fs.readFileSync(indexPath, 'utf8');
  const out = stamped(html);
  if (process.argv.includes('--check')) {
    if (out !== html) { console.error('Carimbos de versão desatualizados: rode `node tools/stamp.js`.'); process.exit(1); }
    console.log('Carimbos de versão em dia.');
  } else if (out !== html) { fs.writeFileSync(indexPath, out); console.log('index.html atualizado com novos carimbos.'); }
  else console.log('Nada a atualizar.');
}
module.exports = { stamped, hashOf, RE };
