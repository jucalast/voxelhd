'use strict';
/* Testes sem dependências: `node tests/run.js` (ou `npm test`).
   Cobrem a estrutura do projeto e o worker (geração de terreno + malha), que roda em Node sem navegador. */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.error('  FALHOU  ' + name + '\n    ' + (e && e.stack || e)); process.exitCode = 1; }
}

// ---------- estrutura ----------
const jsFiles = fs.readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const tags = [...html.matchAll(/<script src="js\/([^"]+)"><\/script>/g)].map((m) => m[1]);

console.log('Estrutura');
test('todo arquivo de js/ é carregado pelo index.html (e vice-versa)', () => {
  assert.deepStrictEqual([...tags].sort(), [...jsFiles].sort());
});
test('errors.js carrega primeiro (captura erros dos demais)', () => assert.strictEqual(tags[0], 'errors.js'));
test('ordem de dependências: config < worker < textures < gl < shaders < world < main', () => {
  const order = ['config.js', 'worker.js', 'textures.js', 'gl.js', 'shaders.js', 'world.js', 'main.js'];
  const idx = order.map((f) => tags.indexOf(f));
  assert.ok(idx.every((i) => i >= 0), 'arquivo ausente');
  assert.deepStrictEqual([...idx].sort((a, b) => a - b), idx);
});
test('todos os módulos têm sintaxe válida', () => {
  for (const f of jsFiles) new Function(fs.readFileSync(path.join(root, 'js', f), 'utf8'));
});
test('css/style.css existe e está referenciado', () => {
  assert.ok(fs.existsSync(path.join(root, 'css', 'style.css')));
  assert.ok(html.includes('css/style.css'));
});

// ---------- worker ----------
console.log('Worker (terreno + malha)');
const out = [];
global.self = { postMessage: (d) => out.push(d) };
const src = fs.readFileSync(path.join(root, 'js', 'worker.js'), 'utf8');
new Function(src + '\n;workerMain();')();     // registra self.onmessage

function genChunk(cx, cz) {
  self.onmessage({ data: { t: 'gen', k: 1, id: 1, cx, cz } });
  return new Uint8Array(out.pop().data);
}
function meshChunk(data, cx, cz) {
  const PW = 18, H = 96, pad = new Uint8Array(PW * PW * H);
  for (let y = 0; y < H; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) pad[(y * PW + z + 1) * PW + x + 1] = data[(y * 16 + z) * 16 + x];
  self.onmessage({ data: { t: 'mesh', k: 1, id: 1, ver: 1, cx, cz, pad: pad.buffer } });
  return out.pop();
}

const coords = [[0, 0], [3, 2], [-4, 1], [7, -5], [10, 10], [-9, -9]];
const chunksData = coords.map(([cx, cz]) => genChunk(cx, cz));

test('geração é determinística (mesmo chunk = mesmos blocos)', () => {
  assert.deepStrictEqual(genChunk(3, 2), chunksData[1]);
});
test('terreno tem grama, terra e pedra', () => {
  const seen = new Set(); for (const d of chunksData) for (const v of d) seen.add(v);
  for (const id of [1, 2, 3]) assert.ok(seen.has(id), 'bloco ' + id + ' ausente');
});
test('há vegetação (plantas 11–14) e minérios (20–21) no mundo', () => {
  const seen = new Set(); for (const d of chunksData) for (const v of d) seen.add(v);
  assert.ok([11, 12, 13, 14].some((id) => seen.has(id)), 'sem plantas');
  assert.ok([20, 21].some((id) => seen.has(id)), 'sem minérios');
});
test('o gerador só produz ids que existem na tabela BLK (js/config.js)', () => {
  const cfg = fs.readFileSync(path.join(root, 'js', 'config.js'), 'utf8');
  const block = cfg.slice(cfg.indexOf('const BLK = {'), cfg.indexOf('};', cfg.indexOf('const BLK = {')));
  const known = new Set([0, ...[...block.matchAll(/(\d+):\s*\[/g)].map((m) => +m[1])]);
  for (const d of chunksData) for (const v of d) assert.ok(known.has(v), 'id desconhecido ' + v);
});
test('malha: buffers consistentes (vértice de 8 bytes, índices dentro do limite)', () => {
  let secs = 0, plants = 0;
  coords.forEach(([cx, cz], i) => {
    const r = meshChunk(chunksData[i], cx, cz);
    for (const s of r.secs) {
      secs++;
      for (const [v, idx, n] of [[s.vtx, s.idx, s.n], [s.wvtx, s.widx, s.wn], [s.pvtx, s.pidx, s.pn]]) {
        if (!v) { assert.ok(!n); continue; }
        assert.strictEqual(v.byteLength % 8, 0);
        const verts = v.byteLength / 8, ind = new Uint32Array(idx);
        assert.strictEqual(ind.length, n);
        assert.strictEqual(ind.length % 3, 0);
        for (let k = 0; k < ind.length; k++) assert.ok(ind[k] < verts, 'índice fora do buffer');
      }
      if (s.pn) plants++;
    }
  });
  assert.ok(secs > 0, 'nenhuma seção gerada');
  assert.ok(plants > 0, 'nenhuma malha de plantas');
});
test('greedy meshing mantém a contagem de triângulos baixa (< 8000 por chunk)', () => {
  coords.forEach(([cx, cz], i) => {
    let tri = 0; for (const s of meshChunk(chunksData[i], cx, cz).secs) tri += (s.n + s.wn + s.pn) / 3;
    assert.ok(tri < 8000, 'chunk ' + cx + ',' + cz + ' com ' + tri + ' triângulos');
  });
});

// ---------- qualidade / resolução dinâmica (settings.js com ambiente simulado) ----------
console.log('Qualidade (settings.js)');
function loadSettings(env) {
  const code = fs.readFileSync(path.join(root, 'js', 'settings.js'), 'utf8');
  const fn = new Function('env', `
    const { toast, document, navigator, localStorage } = env;
    let SM = env.SM, R = 8, shadowsOn = true, touchMode = env.touch, ready = true, locked = true;
    function allocShadow(n) { SM = n; env.allocs.push(n); }   // como o real: atualiza SM
    ${code}
    return { Q, setQuality, adaptQuality, cycleQuality, state: () => ({ R, shadowsOn, SM }) };
  `);
  const toasts = [], allocs = [];
  return Object.assign(fn({
    SM: 2048, touch: !!env.touch, allocs,
    toast: (m) => toasts.push(m),
    document: { querySelectorAll: () => [], getElementById: () => null, hidden: false },
    navigator: { hardwareConcurrency: env.cores || 8 },
    localStorage: { getItem: () => null, setItem() {} }
  }), { toasts, allocs });
}
test('Auto escolhe o preset pelo aparelho (celular=Baixa, 4 núcleos=Média, 8 núcleos=Alta)', () => {
  assert.strictEqual(loadSettings({ touch: true }).Q.name, 'low');
  assert.strictEqual(loadSettings({ cores: 4 }).Q.name, 'med');
  assert.strictEqual(loadSettings({ cores: 8 }).Q.name, 'high');
});
test('Auto: FPS baixo reduz a escala até o mínimo e depois o preset', () => {
  const s = loadSettings({ cores: 8 });
  for (let i = 0; i < 40; i++) s.adaptQuality(25);
  assert.ok(Math.abs(s.Q.scale - s.Q.minScale) < 1e-9, 'escala deveria ter chegado ao mínimo: ' + s.Q.scale);
  assert.strictEqual(s.Q.name, 'low', 'preset deveria ter caído para Baixa');
  assert.strictEqual(s.state().shadowsOn, false);
});
test('Auto: FPS folgado devolve a resolução aos poucos, sem passar de 100%', () => {
  const s = loadSettings({ cores: 8 });
  for (let i = 0; i < 6; i++) s.adaptQuality(25);
  const baixa = s.Q.scale; assert.ok(baixa < 1);
  for (let i = 0; i < 400; i++) s.adaptQuality(60);
  assert.ok(s.Q.scale > baixa && s.Q.scale <= 1);
});
test('modo manual nunca muda a resolução sozinho', () => {
  const s = loadSettings({ cores: 8 }); s.setQuality('high', true);
  for (let i = 0; i < 40; i++) s.adaptQuality(10);
  assert.strictEqual(s.Q.scale, 1); assert.strictEqual(s.Q.name, 'high');
});
test('trocar de preset realoca o mapa de sombras só quando o tamanho muda', () => {
  const s = loadSettings({ cores: 8 }); s.allocs.length = 0;
  s.setQuality('med', true); s.setQuality('low', true); s.setQuality('high', true);
  assert.deepStrictEqual(s.allocs, [1024, 2048]);   // alta→média realoca, média→baixa não, baixa→alta realoca
});

console.log('\n' + passed + ' testes passaram' + (process.exitCode ? ' (com falhas)' : ''));
