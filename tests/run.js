'use strict';
/* Testes sem dependências: `node tests/run.js` (ou `npm test`).
   Cobrem a estrutura do projeto e o worker (geração de terreno + malha), que roda em Node sem navegador. */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const modelsSrc = fs.readFileSync(path.join(root, 'js', 'models.js'), 'utf8') + '\n';   // makeModels(): usado por config.js e pelo worker
let passed = 0;
const pending = [];
function test(name, fn) {
  const ok = () => { passed++; console.log('  ok  ' + name); };
  const bad = (e) => { console.error('  FALHOU  ' + name + '\n    ' + (e && e.stack || e)); process.exitCode = 1; };
  try {
    const r = fn();
    if (r && typeof r.then === 'function') pending.push(r.then(ok, bad)); else ok();
  } catch (e) { bad(e); }
}

// ---------- estrutura ----------
const jsFiles = fs.readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const tags = [...html.matchAll(/<script src="js\/([^"?]+)(?:\?v=[0-9a-f]+)?"><\/script>/g)].map((m) => m[1]);

console.log('Estrutura');
test('todo arquivo de js/ é carregado pelo index.html (e vice-versa)', () => {
  assert.deepStrictEqual([...tags].sort(), [...jsFiles].sort());
});
test('errors.js carrega primeiro (captura erros dos demais)', () => assert.strictEqual(tags[0], 'errors.js'));
test('ordem de dependências: config < worker < textures < gl < shaders < world < main', () => {
  const order = ['models.js', 'config.js', 'worker.js', 'textures-modern.js', 'textures-nature.js', 'textures-urban.js', 'textures.js', 'gl.js', 'shaders.js', 'world.js', 'main.js'];
  const idx = order.map((f) => tags.indexOf(f));
  assert.ok(idx.every((i) => i >= 0), 'arquivo ausente');
  assert.deepStrictEqual([...idx].sort((a, b) => a - b), idx);
});
test('ordem das novas dependências: textures < theme; items < inventory < ui; input < settings < menu', () => {
  const at = (f) => tags.indexOf(f);
  assert.ok(at('textures.js') < at('theme.js'));
  assert.ok(at('items.js') < at('inventory.js') && at('inventory.js') < at('ui.js'));
  assert.ok(at('input.js') < at('settings.js') && at('settings.js') < at('menu.js'));
  assert.ok(at('camera.js') < at('drops.js') && at('drops.js') < at('main.js'));
  assert.ok(at('input.js') < at('touch.js') && at('touch.js') < at('settings.js'));
  assert.ok(at('world.js') < at('fluids.js') && at('fluids.js') < at('main.js'));
  assert.ok(at('drops.js') < at('mobs.js') && at('mobs.js') < at('main.js'));
});
test('index.html tem os elementos que os módulos de interface procuram', () => {
  for (const id of ['hotbar', 'inv', 'cursor-item', 'tip', 'item-name', 'menu', 'btn-play', 'status', 'w-list', 'w-name', 'w-seed', 'w-create', 'w-save',
    'touch-help', 'o-hora', 'o-parado', 'weather-box', 'scr-main', 'scr-worlds', 'scr-options', 'scr-controls', 'quality-box', 'o-sens', 'o-fov', 'o-vol', 'o-dist', 'o-bob', 'o-fps', 'o-shadow', 'o-hand'])
    assert.ok(html.includes('id="' + id + '"'), 'falta #' + id);
});
test('carimbos de versão (?v=hash) do index.html estão em dia (rode `node tools/stamp.js`)', () => {
  const { stamped } = require(path.join(root, 'tools', 'stamp.js'));
  assert.strictEqual(stamped(html), html, 'index.html com carimbos desatualizados');
  assert.ok(/src="js\/main\.js\?v=[0-9a-f]{8}"/.test(html), 'main.js sem carimbo');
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
new Function(modelsSrc + src + '\n;workerMain();')();     // registra self.onmessage

test('biomas (mundos novos): gera madeiras, flores e rochas novas sem ids inválidos; mundos antigos não mudam', () => {
  const seen = new Set();
  for (const [cx, cz] of [[0, 0], [40, -30], [-60, 25], [90, 90], [-120, -80], [150, -10], [-20, 160], [200, 200]]) {
    self.onmessage({ data: { t: 'gen', k: 1, id: 1, cx, cz, seed: 777, gv: 2 } });
    const r = out.pop(); assert.ok(r.bio && r.bio.byteLength === 1024, 'cor por coluna');
    for (const v of new Uint16Array(r.data)) { assert.ok(Number.isInteger(v)); seen.add(v); }
  }
  assert.ok(seen.size > 14, 'variedade de blocos: ' + seen.size);
  // natureza coerente: cacto só nasce em areia e nunca há neve na superfície ao redor dele
  const AV = new Function(modelsSrc + ';return makeModels()')().cubes.areia_v;
  for (let cz = -8; cz < 8; cz++) for (let cx = -8; cx < 8; cx++) {
    self.onmessage({ data: { t: 'gen', k: 1, id: 1, cx: cx * 3, cz: cz * 3, seed: 2026, gv: 2 } });
    const d = new Uint16Array(out.pop().data), top = (x, z) => { let y = 95; while (y > 0 && d[(y * 16 + z) * 16 + x] === 0) y--; return y; };
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      let y = top(x, z); if (d[(y * 16 + z) * 16 + x] !== 32) continue;
      while (d[(y * 16 + z) * 16 + x] === 32) y--;
      assert.ok([4, AV].includes(d[(y * 16 + z) * 16 + x]), 'cacto fora da areia');
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < 16 && Z < 16) assert.notStrictEqual(d[(top(X, Z) * 16 + Z) * 16 + X], 31, 'neve ao lado de cacto'); }
    }
  }
  self.onmessage({ data: { t: 'gen', k: 1, id: 1, cx: 3, cz: 3, seed: 777 } });
  const a = out.pop(); assert.strictEqual(a.bio, undefined, 'mundo clássico sem cor de bioma');
  self.onmessage({ data: { t: 'gen', k: 1, id: 1, cx: 0, cz: 0, seed: 0 } }); out.pop();   // volta à seed 0 para os outros testes
});
function genChunk(cx, cz) {
  self.onmessage({ data: { t: 'gen', k: 1, id: 1, cx, cz } });
  return new Uint16Array(out.pop().data);
}
// janela de (16 + 2*7)² colunas, como em world.js; `neighbors(dx, dz)` devolve os dados do chunk vizinho (ou undefined = vazio)
function meshChunk(data, cx, cz, neighbors) {
  const PW = 30, PO = 7, H = 96, pad = new Uint16Array(PW * PW * H);
  for (let pz = 0; pz < PW; pz++) for (let px = 0; px < PW; px++) {
    const wx = px - PO, wz = pz - PO, dx = wx < 0 ? -1 : wx > 15 ? 1 : 0, dz = wz < 0 ? -1 : wz > 15 ? 1 : 0;
    const d = dx === 0 && dz === 0 ? data : (neighbors ? neighbors(dx, dz) : undefined);
    if (!d) continue;
    const lx = (wx + 16) & 15, lz = (wz + 16) & 15;
    for (let y = 0; y < H; y++) pad[(y * PW + pz) * PW + px] = d[(y * 16 + lz) * 16 + lx];
  }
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


console.log('Durabilidade das ferramentas');
test('ferramentas nascem com durabilidade cheia, por nível (madeira < diamante); outros itens não têm', () => {
  const I = loadInventory();
  I.invAdd(110, 1); I.invAdd(119, 1); I.invAdd(1, 5);
  assert.strictEqual(I.inv.slots[0].dur, I.maxDur(110));
  assert.strictEqual(I.inv.slots[1].dur, I.maxDur(119));
  assert.ok(I.maxDur(110) < I.maxDur(119));
  assert.strictEqual(I.inv.slots[2].dur, undefined);
});
test('invDamage desgasta e a ferramenta quebra exatamente ao chegar a zero', () => {
  const I = loadInventory(); I.invAdd(110, 1);
  const max = I.maxDur(110);
  for (let k = 0; k < max - 1; k++) assert.strictEqual(I.invDamage(0, 1), false);
  assert.strictEqual(I.inv.slots[0].dur, 1);
  assert.strictEqual(I.invDamage(0, 1), true);              // quebrou
  assert.strictEqual(I.inv.slots[0], null);
  assert.strictEqual(I.invDamage(0, 1), false);             // slot vazio: nada acontece
});
test('invDamage ignora itens sem durabilidade', () => {
  const I = loadInventory(); I.invAdd(1, 5);
  assert.strictEqual(I.invDamage(0, 1), false);
  assert.strictEqual(I.inv.slots[0].count, 5);
});
test('durabilidade sobrevive ao save e carregamento', () => {
  const I = loadInventory(); I.invAdd(110, 1); I.invDamage(0, 7); I.invAdd(1, 3);
  const saved = JSON.parse(JSON.stringify(I.invSerialize()));
  const J = loadInventory(); J.invLoad(saved);
  assert.strictEqual(J.inv.slots[0].dur, I.maxDur(110) - 7);
  assert.strictEqual(J.inv.slots[1].dur, undefined);
});
test('save antigo sem durabilidade vira ferramenta nova; valor inválido é limitado', () => {
  const I = loadInventory(); I.invLoad({ slots: [[110, 1]] });
  assert.strictEqual(I.inv.slots[0].dur, I.maxDur(110));
  const J = loadInventory(); J.invLoad({ slots: [[110, 1, 99999]] });
  assert.strictEqual(J.inv.slots[0].dur, J.maxDur(110));
});
test('invAddStack preserva a durabilidade (não dá para "consertar" arrastando a ferramenta)', () => {
  const I = loadInventory(); I.invAdd(110, 1); I.invDamage(0, 10);
  const st = I.inv.slots[0]; I.inv.slots[0] = null;          // pega com o mouse
  assert.strictEqual(I.invAddStack(st), true);
  assert.strictEqual(I.inv.slots[0].dur, I.maxDur(110) - 10);
});

console.log('Itens soltos (drops.js)');
function loadDrops(opts = {}) {
  const inv = fs.readFileSync(path.join(root, 'js', 'inventory.js'), 'utf8');
  const code = fs.readFileSync(path.join(root, 'js', 'drops.js'), 'utf8');
  return new Function('opts', `
    const TOOL = { 110: { k: 'pick', t: 1 } };
    const NAMES = { 1: 'Grama', 2: 'Terra', 110: 'Picareta' };
    let uiOpen = false; const updateHotbar = () => {}; const renderUI = () => {};
    const toasts = []; const toast = (m) => toasts.push(m); const puff = () => {};
    const getBlock = (x, y, z) => (y <= 10 ? 1 : 0);          // chão sólido até y=10
    const solid = (id) => id > 0 && id !== 10;
    const P = { x: 50, y: 11, z: 50 }; let ready = true;
    ${inv}
    ${code}
    return { drops, spawnDrop, updateDrops, inv, invAdd, toasts, P, DROP_LIFE, DROP_DELAY, invRoomFor, invLoad };
  `)(opts);
}
const step = (D, secs) => { for (let t = 0; t < secs; t += 0.016) D.updateDrops(0.016); };
test('o item cai, pousa no chão (y≈11) e para', () => {
  const D = loadDrops(); D.P.x = 500;                         // jogador longe: não coleta
  D.spawnDrop(1, 3, 0.5, 20, 0.5);
  step(D, 3);
  const d = D.drops[0];
  assert.ok(d.y > 10.9 && d.y < 11.3, 'y final ' + d.y);
  assert.strictEqual(d.vy, 0);
});
test('só é coletado depois do atraso e quando o jogador está perto', () => {
  const D = loadDrops();
  D.spawnDrop(1, 4, 50, 11, 50);
  step(D, 0.3);
  assert.strictEqual(D.drops.length, 1, 'coletou antes do atraso');
  step(D, 1);
  assert.strictEqual(D.drops.length, 0);
  assert.strictEqual(D.inv.n[1], 4);
  const E = loadDrops(); E.spawnDrop(1, 4, 80, 11, 80); step(E, 2);
  assert.strictEqual(E.drops.length, 1, 'coletou de longe');
});
test('pilhas próximas do mesmo item se juntam; itens diferentes não', () => {
  const D = loadDrops(); D.P.x = 500;
  D.spawnDrop(1, 10, 0, 12, 0); D.spawnDrop(1, 5, 0.3, 12, 0.3); D.spawnDrop(2, 1, 0.2, 12, 0.2);
  assert.strictEqual(D.drops.length, 2);
  assert.strictEqual(D.drops.find((d) => d.id === 1).count, 15);
});
test('inventário cheio: o item fica no chão com a sobra, sem perder nada', () => {
  const D = loadDrops();
  D.invAdd(2, 36 * 64);                                       // enche tudo de terra
  D.spawnDrop(1, 5, 50, 11, 50); step(D, 1.5);
  assert.strictEqual(D.drops.length, 1);
  assert.strictEqual(D.drops[0].count, 5);
  D.inv.slots[0] = null; D.invLoad({ slots: D.inv.slots.map((s) => (s ? [s.id, s.count] : null)) });   // libera um slot
  step(D, 1.5);
  assert.strictEqual(D.drops.length, 0);
});
test('ferramenta solta mantém a durabilidade ao ser coletada', () => {
  const D = loadDrops();
  D.spawnDrop(110, 1, 50, 11, 50, { dur: 7 }); step(D, 1.5);
  assert.strictEqual(D.drops.length, 0);
  assert.strictEqual(D.inv.slots.find(Boolean).dur, 7);
});
test('itens esquecidos somem depois de 5 minutos', () => {
  const D = loadDrops(); D.P.x = 500;
  D.spawnDrop(1, 1, 0.5, 12, 0.5);
  D.drops[0].age = D.DROP_LIFE - 0.01; step(D, 0.1);
  assert.strictEqual(D.drops.length, 0);
});

// ---------- gestos de toque (touch.js com relógio simulado) ----------
console.log('Toque (touch.js)');
function loadTouch(opts = {}) {
  const code = fs.readFileSync(path.join(root, 'js', 'touch.js'), 'utf8');
  const env = { t: 0, tid: 0, timers: [], hit: opts.hit !== false, width: 800, height: 400 };
  const api = new Function('env', `
    const window = { innerWidth: env.width, innerHeight: env.height };
    const performance = { now: () => env.t };
    const setTimeout = (fn, ms) => { const id = ++env.tid; env.timers.push({ id, at: env.t + ms, fn }); return id; };
    const clearTimeout = (id) => { const i = env.timers.findIndex((x) => x.id === id); if (i >= 0) env.timers.splice(i, 1); };
    const navigator = {};
    const document = { documentElement: { style: { setProperty() {} } }, body: { classList: { remove() {}, add() {} } }, getElementById: () => null };
    let held = -1, target = null, breakCool = 0, brk = null, ignite = null, creative = false, locked = true, touchMode = true;
    let joyX = 0, joyY = 0, tJump = false, tSprint = false, fovCur = 72;
    const P = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fly: false, vy: 0 }, EYE = 1.62, OPT = { sens: 1 };
    const brkEl = { style: {} }, brkBar = { style: {} }, menu = { style: {} };
    const toast = () => {}, saveCurrentWorld = () => {}, showScreen = () => {};
    let selected = 1; const selItem = () => selected;
    const calls = { placed: 0, mined: [], rays: [] };
    const raycast = (ox, oy, oz, dx, dy, dz) => { calls.rays.push([dx, dy, dz]); return env.hit ? { x: 1, y: 2, z: 3, px: 1, py: 3, pz: 3 } : null; };
    const placeBlock = () => { calls.placed++; };
    const mineBlock = (x, y, z) => calls.mined.push([x, y, z]);
    ${code}
    return { cam, touchAim, touchStart, touchMove, touchEnd, aimRay, calls, P,
      state: () => ({ held, target, joyX, joyY, tJump, tSprint, joyTouch }),
      setCreative: (v) => { creative = v; }, setSel: (v) => { selected = v; } };
  `)(env);
  api.env = env;
  api.advance = (ms) => { env.t += ms; env.timers.filter((x) => x.at <= env.t).sort((a, b) => a.at - b.at).forEach((x) => { env.timers.splice(env.timers.indexOf(x), 1); x.fn(); }); };
  return api;
}
test('mira: o centro da tela aponta para a frente e a borda direita gira para a direita', () => {
  const T = loadTouch(); T.cam.tan = 1; T.cam.asp = 1;
  const c = T.aimRay(400, 200), r = T.aimRay(800, 200), top = T.aimRay(400, 0);
  assert.ok(Math.abs(c[0]) < 1e-9 && Math.abs(c[1]) < 1e-9 && Math.abs(c[2] + 1) < 1e-9);
  assert.ok(r[0] > 0.6 && r[2] < 0 && Math.abs(Math.hypot(...r) - 1) < 1e-9);
  assert.ok(top[1] > 0.6);                                   // topo da tela olha para cima
});
test('esquerda: arrastar anda (joystick invisível); soltar zera; arrastar bem longe corre', () => {
  const T = loadTouch();
  T.touchStart(1, 100, 300, 0);
  T.touchMove(1, 100, 270);                                  // 30 px para cima = andar para frente
  assert.ok(T.state().joyY < -0.3 && T.state().joyY > -1 && !T.state().tSprint);
  T.touchMove(1, 130, 300 - 140);                            // bem longe = correr
  assert.ok(T.state().joyY < -0.9 && T.state().tSprint);
  T.touchEnd(1, 900, false);
  assert.deepStrictEqual([T.state().joyX, T.state().joyY, T.state().tSprint], [0, 0, false]);
});
test('esquerda: toque rápido pula; duplo toque liga o voo', () => {
  const T = loadTouch();
  T.env.t = 1000; T.touchStart(1, 100, 300, T.env.t); T.env.t += 80; T.touchEnd(1, T.env.t, false);
  assert.strictEqual(T.state().tJump, true);
  T.advance(150); assert.strictEqual(T.state().tJump, false);
  T.env.t += 20; T.touchStart(2, 100, 300, T.env.t);
  T.env.t += 80; T.touchEnd(2, T.env.t, false);          // ~250 ms depois do primeiro toque
  assert.strictEqual(T.P.fly, true, 'segundo toque rápido deveria ligar o voo');
});
test('direita: toque curto coloca o bloco onde está o dedo (uma vez, sem quebrar)', () => {
  const T = loadTouch();
  T.touchStart(5, 600, 150, 0); T.advance(120); T.touchEnd(5, T.env.t, false);
  assert.strictEqual(T.calls.placed, 1);
  assert.deepStrictEqual(T.calls.mined, []);
  assert.notStrictEqual(T.state().held, 0);
  const d = T.calls.rays[0]; assert.ok(d[0] > 0, 'o raio deveria apontar para a direita do centro');
});
test('direita: segurar quebra (held=0, mira acompanha o dedo); soltar para tudo', () => {
  const T = loadTouch();
  T.touchStart(5, 600, 150, 0);
  T.advance(299); assert.strictEqual(T.state().held, -1, 'ainda não deveria ter começado');
  T.advance(5);   assert.strictEqual(T.state().held, 0);
  assert.strictEqual(T.touchAim.active, true);
  T.touchMove(5, 640, 170);                                  // deslizar um pouco com o dedo: continua quebrando e mira acompanha
  assert.deepStrictEqual([T.touchAim.x, T.touchAim.y, T.state().held], [640, 170, 0]);
  T.touchEnd(5, T.env.t + 50, false);
  assert.strictEqual(T.state().held, -1); assert.strictEqual(T.touchAim.active, false);
  assert.strictEqual(T.calls.placed, 0, 'segurar não pode colocar bloco ao soltar');
});
test('direita: arrastar vira "olhar" (gira a câmera) e não coloca nem quebra', () => {
  const T = loadTouch();
  T.touchStart(5, 600, 150, 0);
  T.touchMove(5, 660, 150); T.touchMove(5, 700, 120);
  assert.ok(T.P.yaw < 0 && T.P.pitch > 0, 'yaw ' + T.P.yaw + ' pitch ' + T.P.pitch);
  T.advance(1000); assert.strictEqual(T.state().held, -1, 'arrastar cancela o "segurar"');
  T.touchEnd(5, T.env.t, false); assert.strictEqual(T.calls.placed, 0);
});
test('criativo: segurar começa a quebrar (o tempo corre no laço do jogo, sem quebra instantânea); acendedor (item 106) vira "acender"', () => {
  const T = loadTouch(); T.setCreative(true);
  T.touchStart(5, 600, 150, 0); T.advance(310);
  assert.strictEqual(T.state().held, 0);
  assert.strictEqual(T.calls.mined.length, 0);
  const U = loadTouch(); U.setSel(106);
  U.touchStart(5, 600, 150, 0); U.advance(310);
  assert.strictEqual(U.state().held, 3);
});
test('sem bloco sob o dedo: tocar não coloca nada', () => {
  const T = loadTouch({ hit: false });
  T.touchStart(5, 600, 150, 0); T.touchEnd(5, 100, false);
  assert.strictEqual(T.calls.placed, 0);
});
test('walk + place ao mesmo tempo: o dedo esquerdo anda enquanto o direito coloca', () => {
  const T = loadTouch();
  T.touchStart(1, 100, 300, 0); T.touchMove(1, 100, 260);
  T.touchStart(2, 650, 150, 10); T.advance(50); T.touchEnd(2, T.env.t, false);
  assert.strictEqual(T.calls.placed, 1);
  assert.ok(T.state().joyY < 0, 'o joystick deveria continuar ativo');
});

// ---------- luz de bloco propagada ----------
console.log('Luz de bloco (worker)');
const stoneChunk = (h) => { const d = new Uint16Array(16 * 96 * 16); for (let y = 0; y <= h; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) d[(y * 16 + z) * 16 + x] = 3; return d; };
// nivel de luz (bits 5-7 do byte de face) das faces cujo vértice cai perto de (x, y, z) locais
function lightLevels(res) {
  const lv = [];
  for (const sec of res.secs) if (sec.vtx) {
    const v = new Uint8Array(sec.vtx);
    for (let i = 0; i < v.length; i += 8) lv.push({ x: v[i] / 8, y: v[i + 1] / 8 + sec.sy * 16, z: v[i + 2] / 8, bl: v[i + 3] >> 5 });   // posições em oitavos de bloco
  }
  return lv;
}
const nearestLevel = (lv, x, y, z) => { let best = null, bd = 1e9; for (const p of lv) { const d = Math.abs(p.x - x) + Math.abs(p.y - y) + Math.abs(p.z - z); if (d < bd) { bd = d; best = p; } } return best.bl; };
test('sem emissores nenhuma face recebe luz de bloco', () => {
  const lv = lightLevels(meshChunk(stoneChunk(20), 0, 0));
  assert.ok(lv.length > 0 && lv.every((p) => p.bl === 0));
});
test('lanterna ilumina as faces vizinhas e a luz diminui com a distância', () => {
  const d = stoneChunk(20);
  for (let y = 21; y <= 28; y++) for (let z = 4; z <= 12; z++) for (let x = 2; x <= 14; x++) d[(y * 16 + z) * 16 + x] = 0;   // sala de ar
  d[(21 * 16 + 8) * 16 + 8] = 29;                                          // lanterna no chão
  const lv = lightLevels(meshChunk(d, 0, 0));
  const perto = nearestLevel(lv, 8, 22, 8), medio = nearestLevel(lv, 12, 21, 8), longe = nearestLevel(lv, 2, 21, 12);
  assert.ok(perto >= 6, 'perto da lanterna: ' + perto);
  assert.ok(perto > medio && medio > longe && longe >= 0, [perto, medio, longe].join(' > '));
});
test('paredes barram a luz: o outro lado de um bloco opaco fica escuro', () => {
  const d = stoneChunk(20);
  for (let y = 21; y <= 24; y++) for (let x = 2; x <= 14; x++) { d[(y * 16 + 6) * 16 + x] = 0; d[(y * 16 + 10) * 16 + x] = 0; }   // duas salas
  for (let y = 21; y <= 24; y++) for (let x = 2; x <= 14; x++) d[(y * 16 + 8) * 16 + x] = 3;                                       // parede entre elas
  d[(21 * 16 + 6) * 16 + 8] = 29;                                                                                                    // lanterna na sala A
  for (let y = 21; y <= 24; y++) for (let x = 2; x <= 14; x++) d[(y * 16 + 7) * 16 + x] = 0;                                         // sala A (z 6-7)
  for (let y = 21; y <= 24; y++) for (let x = 2; x <= 14; x++) d[(y * 16 + 9) * 16 + x] = 0;                                         // sala B (z 9-10)
  const lv = lightLevels(meshChunk(d, 0, 0));
  assert.ok(nearestLevel(lv, 8, 22, 7) >= 5, 'sala da lanterna deveria estar clara');
  assert.strictEqual(nearestLevel(lv, 8, 22, 9), 0, 'depois da parede deveria estar escuro');
});
test('a luz atravessa a borda entre chunks (emissor no vizinho ilumina este chunk)', () => {
  const a = stoneChunk(20), b = stoneChunk(20);
  for (let y = 21; y <= 26; y++) for (let z = 4; z <= 12; z++) for (let x = 8; x <= 15; x++) a[(y * 16 + z) * 16 + x] = 0;   // sala em A encostada na borda x=16
  for (let y = 21; y <= 26; y++) for (let z = 4; z <= 12; z++) for (let x = 0; x <= 7; x++) b[(y * 16 + z) * 16 + x] = 0;    // continua em B
  a[(21 * 16 + 8) * 16 + 14] = 29;                                                                                          // lanterna perto da borda, em A
  const resB = meshChunk(b, 1, 0, (dx, dz) => (dx === -1 && dz === 0 ? a : undefined));
  const lv = lightLevels(resB);
  const naBorda = nearestLevel(lv, 1, 22, 8), distante = nearestLevel(lv, 7, 22, 8);
  assert.ok(naBorda >= 4, 'borda do chunk B deveria receber luz do emissor em A: ' + naBorda);
  assert.ok(naBorda > distante, 'e diminuir para dentro: ' + naBorda + ' > ' + distante);
});
test('sem limite de fontes: dezenas de lanternas no mesmo chunk iluminam tudo', () => {
  const d = stoneChunk(20);
  for (let y = 21; y <= 24; y++) for (let z = 1; z <= 14; z++) for (let x = 1; x <= 14; x++) d[(y * 16 + z) * 16 + x] = 0;
  for (let z = 2; z <= 13; z += 3) for (let x = 2; x <= 13; x += 3) d[(21 * 16 + z) * 16 + x] = 29;   // 16 lanternas
  const lv = lightLevels(meshChunk(d, 0, 0));
  assert.ok(nearestLevel(lv, 5, 22, 5) >= 4 && nearestLevel(lv, 11, 22, 11) >= 4);
});

// ---------- água que flui (fluids.js com mundo simulado) ----------
console.log('Água (fluids.js)');
function loadFluids() {
  const code = fs.readFileSync(path.join(root, 'js', 'fluids.js'), 'utf8');
  return new Function(`
    const W = new Map(); const k = (x, y, z) => x + ',' + y + ',' + z;
    const isPlant = (b) => b >= 11 && b <= 14;
    const getBlock = (x, y, z) => { if (x < 0 || x > 40 || z < 0 || z > 40 || y < 0 || y > 40) return 3; const v = W.get(k(x, y, z)); return v !== undefined ? v : (y <= 10 ? 3 : 0); };
    let saved = 0;
    const setBlock = (x, y, z, id, noSave) => { W.set(k(x, y, z), id); if (!noSave) { saved++; if (id !== 10) flow.delete(fk(x, y, z)); fluidPoke(x, y, z); } };
    ${code}
    const settle = (max = 400) => { let t = 0; while (fluidQ.size && t++ < max) tickFluids(FL_STEP + 0.01); return t; };
    const water = () => [...W.entries()].filter(([, v]) => v === 10).map(([key]) => key);
    return { W, getBlock, setBlock, flow, fk, fluidQ, fluidPoke, tickFluids, settle, water, FL_STEP, saved: () => saved, level: (x, y, z) => flow.get(fk(x, y, z)) };
  `)();
}
test('fonte numa bacia espalha em losango com nível decrescente e para a 7 blocos', () => {
  const F = loadFluids();
  F.setBlock(20, 11, 20, 10);                                  // fonte colocada pelo jogador sobre o chão (y=10)
  F.settle();
  assert.strictEqual(F.level(21, 11, 20), 7);
  assert.strictEqual(F.level(23, 11, 20), 5);
  assert.strictEqual(F.level(27, 11, 20), 1);
  assert.strictEqual(F.getBlock(28, 11, 20), 0, 'não deveria passar de 7 blocos');
  assert.strictEqual(F.level(22, 11, 21), 5, 'distância de Manhattan 3 => nível 5');
});
test('a água corrente não é salva como edição do jogador', () => {
  const F = loadFluids(); F.setBlock(20, 11, 20, 10);
  const antes = F.saved(); F.settle();
  assert.strictEqual(F.saved(), antes, 'a água corrente não pode virar edição salva');
  assert.ok(F.water().length > 50);
});
test('água cai por buracos e se espalha ao chegar no chão', () => {
  const F = loadFluids();
  F.setBlock(20, 25, 20, 10); F.settle();
  for (let y = 11; y <= 24; y++) assert.strictEqual(F.level(20, y, 20), 7, 'coluna em y=' + y);
  assert.ok(F.level(21, 11, 20) >= 5, 'espalha no chão');
});
test('removendo a fonte, toda a água corrente seca', () => {
  const F = loadFluids(); F.setBlock(20, 11, 20, 10); F.settle();
  assert.ok(F.flow.size > 20);
  F.setBlock(20, 11, 20, 0); F.settle(600);
  assert.strictEqual(F.flow.size, 0, 'sobrou água corrente: ' + F.flow.size);
  assert.strictEqual(F.water().length, 0);
});
test('a água não sobe, não atravessa paredes e não sobrescreve blocos sólidos', () => {
  const F = loadFluids();
  for (let z = 0; z <= 40; z++) for (let y = 11; y <= 14; y++) F.W.set(24 + ',' + y + ',' + z, 3);   // parede em x=24
  F.setBlock(20, 11, 20, 10); F.settle();
  assert.strictEqual(F.getBlock(20, 12, 20), 0, 'subiu');
  assert.strictEqual(F.getBlock(25, 11, 20), 0, 'atravessou a parede');
  assert.strictEqual(F.getBlock(24, 11, 20), 3, 'sobrescreveu a parede');
});
test('colocar um bloco na água corrente remove aquela célula e a água contorna', () => {
  const F = loadFluids(); F.setBlock(20, 11, 20, 10); F.settle();
  F.setBlock(22, 11, 20, 3); F.settle();
  assert.strictEqual(F.getBlock(22, 11, 20), 3);
  assert.ok(!F.flow.has(F.fk(22, 11, 20)));
  assert.ok(F.level(23, 11, 20) >= 1, 'a água contorna o obstáculo pelos lados');
});
test('oceano (muitas fontes) só flui para o buraco escavado, sem lâmina sobre a água', () => {
  const F = loadFluids();
  for (let x = 5; x <= 14; x++) for (let z = 5; z <= 14; z++) for (let y = 11; y <= 12; y++) F.W.set(x + ',' + y + ',' + z, 10);   // lago 10x10x2 (fontes)
  F.settle(); assert.strictEqual(F.flow.size, 0, 'sem escavar, nada flui');
  F.setBlock(15, 11, 10, 0);                                    // jogador escava um bloco encostado no lago... (era ar fora do lago)
  F.setBlock(15, 11, 10, 0); F.fluidPoke(15, 11, 10); F.settle();
  assert.ok(F.flow.size > 0, 'a água deveria entrar no buraco');
  for (let x = 5; x <= 14; x++) for (let z = 5; z <= 14; z++) assert.strictEqual(F.getBlock(x, 13, z), 0, 'lâmina sobre o lago em ' + x + ',' + z);
});
test('há um teto de células de água corrente (encosta infinita não trava o jogo)', () => {
  const F = loadFluids();
  for (let x = 0; x <= 40; x++) for (let z = 0; z <= 40; z++) for (let y = 3; y <= 10; y++) F.W.set(x + ',' + y + ',' + z, 0);   // chão vazado: a água cai e espalha por muitas camadas
  F.setBlock(20, 25, 20, 10); F.settle(2000);
  assert.ok(F.flow.size <= 5000, 'passou do teto: ' + F.flow.size);
});
test('célula em chunk não carregado é reenfileirada e depois descartada (sem laço infinito)', () => {
  const F = loadFluids();
  F.fluidQ.set('x', [1, 1, 1, 0]);
  const real = F.getBlock; F.getBlock = real;                   // getBlock do mock nunca devolve -1: valida só que o laço termina
  assert.ok(F.settle(50) < 50);
});

// ---------- animais (mobs.js com mundo simulado) ----------
console.log('Animais (mobs.js)');
function loadMobs(opts = {}) {
  const code = fs.readFileSync(path.join(root, 'js', 'mobs.js'), 'utf8');
  return new Function('opts', `
    let seed = 12345; const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const M = globalThis.Math; const Math = new Proxy(M, { get: (t, k) => (k === 'random' ? rng : t[k]) });
    const W = new Map(); const k = (x, y, z) => x + ',' + y + ',' + z;
    const floor = opts.floor || (() => true);
    const getBlock = (x, y, z) => {
      if (x < -50 || x > 200 || z < -50 || z > 200) return -1;
      const v = W.get(k(x, y, z)); if (v !== undefined) return v;
      if (y < 0) return 3;
      if (y < 10) return floor(x, z) ? 3 : 0;
      if (y === 10) return floor(x, z) ? 1 : 0;                  // grama no topo do chão (y=10)
      return 0;
    };
    const solid = (id) => id !== 0 && id !== 10 && !(id >= 11 && id <= 14);
    const isPlant = (id) => id >= 11 && id <= 14;
    const P = { x: 100, y: 11, z: 100 }; let timeA = 1.2, creative = false; const selTool = () => null;
    const sounds = []; const puff = () => sounds.push(1);
    const drops = []; const spawnDrop = (id, count, x, y, z) => drops.push({ id, count, x, y, z });
    ${code}
    return { mobs, MOB_TYPES, spawnMob, updateMobs, stepMob, pickMob, attackMob, mobVerts, mobSurface, trySpawnMobs, W, P, drops, sounds, setTime: (v) => { timeA = v; }, setCreative: (v) => { creative = v; },
      mobDamage, mobBuf, getBlock, resetSpawn: () => { mobSpawnT = 0; } };
  `)(opts);
}
const runMobs = (M, m, secs, dt = 0.05) => { for (let t = 0; t < secs; t += dt) M.stepMob(m, dt); };
test('o animal cai, pousa no chão (y≈11) e fica em pé', () => {
  const M = loadMobs(); const m = M.spawnMob('pig', 20.5, 25, 20.5); m.moving = false; m.timer = 99;
  runMobs(M, m, 3);
  assert.ok(Math.abs(m.y - 11) < 0.01, 'y final ' + m.y); assert.strictEqual(m.onGround, true);
});
test('passeia sozinho: anda pelo chão e não cai nem some', () => {
  const M = loadMobs(); const m = M.spawnMob('sheep', 20.5, 11, 20.5);
  const x0 = m.x, z0 = m.z; let moved = 0;
  for (let t = 0; t < 60; t += 0.05) { M.stepMob(m, 0.05); moved = Math.max(moved, Math.hypot(m.x - x0, m.z - z0)); assert.ok(Math.abs(m.y - 11) < 0.05, 'saiu do chão: y=' + m.y); }
  assert.ok(moved > 1.5, 'andou só ' + moved.toFixed(2));
});
test('não pula de penhasco: fica na plataforma mesmo andando 2 minutos', () => {
  const M = loadMobs({ floor: (x, z) => x <= 22 });             // plataforma até x=22; depois é um abismo
  const m = M.spawnMob('pig', 21.5, 11, 20.5); m.dirx = 1; m.dirz = 0; m.moving = true; m.timer = 5;
  for (let t = 0; t < 120; t += 0.05) { M.stepMob(m, 0.05); assert.ok(m.y > 10.9 && m.x < 23.1, 'caiu: ' + m.x.toFixed(2) + ',' + m.y.toFixed(2)); }
});
test('não entra na água ao passear', () => {
  const M = loadMobs(); for (let x = 25; x <= 40; x++) for (let z = 0; z <= 60; z++) { M.W.set(x + ',10,' + z, 10); }
  const m = M.spawnMob('pig', 22.5, 11, 20.5); m.dirx = 1; m.dirz = 0; m.moving = true; m.timer = 30;
  for (let t = 0; t < 20; t += 0.05) { M.stepMob(m, 0.05); assert.ok(m.x < 25.1, 'entrou na água em x=' + m.x.toFixed(2)); m.moving = true; m.timer = 30; m.dirx = 1; m.dirz = 0; }
});
test('sobe degrau de 1 bloco pulando, mas não atravessa parede de 2 blocos', () => {
  const M = loadMobs(); M.W.set('24,11,20', 3);                  // degrau de 1
  const a = M.spawnMob('sheep', 21.5, 11, 20.5); a.dirx = 1; a.dirz = 0; let maxY = 0;
  for (let t = 0; t < 6; t += 0.05) { a.moving = true; a.timer = 30; a.dirx = 1; a.dirz = 0; M.stepMob(a, 0.05); maxY = Math.max(maxY, a.y); }
  assert.ok(a.x > 25 && maxY > 11.9, 'não passou pelo degrau: x=' + a.x.toFixed(2) + ' alturaMax=' + maxY.toFixed(2));   // sobe no bloco e desce do outro lado
  const N = loadMobs(); N.W.set('24,11,20', 3); N.W.set('24,12,20', 3);                 // parede de 2
  const b = N.spawnMob('sheep', 21.5, 11, 20.5);
  for (let t = 0; t < 8; t += 0.05) { b.moving = true; b.timer = 30; b.dirx = 1; b.dirz = 0; N.stepMob(b, 0.05); }
  assert.ok(b.x < 24, 'atravessou a parede: x=' + b.x.toFixed(2));
});
test('ataque: tira vida, empurra para longe, faz fugir; a morte solta o item certo e remove o animal', () => {
  const M = loadMobs(); const m = M.spawnMob('sheep', 101.5, 11, 100.5); M.P.x = 100; M.P.z = 100.5;
  m.moving = false; m.timer = 99;
  assert.strictEqual(M.attackMob(m, 2, M.P.x, M.P.z), false);
  assert.strictEqual(m.hp, 6); assert.ok(m.panic > 0 && m.kx > 1, 'deveria fugir/ser empurrado');
  const x0 = m.x; runMobs(M, m, 0.5); assert.ok(m.x > x0 + 0.5, 'deveria se afastar do jogador');
  assert.strictEqual(M.attackMob(m, 99, M.P.x, M.P.z), true);
  assert.strictEqual(M.mobs.length, 0);
  assert.strictEqual(M.drops.length, 1); assert.strictEqual(M.drops[0].id, 28); assert.ok(M.drops[0].count >= 1 && M.drops[0].count <= 2);
});
test('porco solta carne crua e galinha solta pena; no criativo um golpe basta', () => {
  const M = loadMobs(); M.setCreative(true);
  const pig = M.spawnMob('pig', 50.5, 11, 50.5), hen = M.spawnMob('chicken', 52.5, 11, 50.5);
  assert.strictEqual(M.mobDamage(), 99);
  assert.strictEqual(M.attackMob(pig, M.mobDamage(), 0, 0), true); assert.strictEqual(M.attackMob(hen, M.mobDamage(), 0, 0), true);
  assert.deepStrictEqual(M.drops.map((d) => d.id).sort(), [107, 109]);
});
test('mira: o raio acerta o animal mais próximo, erra quando aponta para o lado e respeita o alcance', () => {
  const M = loadMobs(); const a = M.spawnMob('pig', 100.5, 11, 102.5), b = M.spawnMob('sheep', 100.5, 11, 104.5);
  const hit = M.pickMob(100.5, 12.6, 100, 0, -0.3, 1, 6);
  assert.ok(hit && hit.m === a, 'deveria acertar o porco, o mais perto');
  assert.ok(hit.t > 1 && hit.t < 3);
  assert.strictEqual(M.pickMob(100.5, 12.6, 100, 1, 0, 0, 6), null, 'apontando para o lado');
  assert.strictEqual(M.pickMob(100.5, 12.6, 100, 0, -0.3, 1, 1.0), null, 'fora do alcance');
});
test('nasce só de dia, só em grama com espaço livre, respeitando o máximo', () => {
  const M = loadMobs();
  M.setTime(-1.0);                                              // noite
  for (let i = 0; i < 40; i++) { M.resetSpawn(); M.trySpawnMobs(0.01); }
  assert.strictEqual(M.mobs.length, 0, 'nasceu de noite');
  M.setTime(1.2);
  for (let i = 0; i < 80; i++) { M.resetSpawn(); M.trySpawnMobs(0.01); }
  assert.ok(M.mobs.length > 0 && M.mobs.length <= 10, 'qtd ' + M.mobs.length);
  for (const m of M.mobs) { assert.ok(Math.abs(m.y - 11) < 0.01); const d = Math.hypot(m.x - M.P.x, m.z - M.P.z); assert.ok(d > 12 && d < 46, 'distância ' + d); }
  M.W.set('50,11,50', 3); M.W.set('50,12,50', 3); assert.strictEqual(M.mobSurface(50, 50), -1, 'sem espaço livre em cima');
  M.W.set('60,10,60', 3); assert.strictEqual(M.mobSurface(60, 60), -1, 'só grama serve de chão');
});
test('animais muito longe somem; os próximos ficam', () => {
  const M = loadMobs(); M.spawnMob('pig', 100.5, 11, 101.5); M.spawnMob('pig', 190.5, 11, 190.5);
  M.updateMobs(0.05);
  assert.strictEqual(M.mobs.length, 1);
});
test('geometria: 36 vértices por caixa, a frente gira com o rumo e as pernas balançam em oposição', () => {
  const M = loadMobs(); const m = M.spawnMob('sheep', 0, 0, 0); m.hurtT = 0;
  const parts = M.MOB_TYPES.sheep.parts.length;
  const n = M.mobVerts(m, M.mobBuf, 0, 0, 0, 0);
  assert.strictEqual(n, parts * 36 * 6);
  const headPos = (yaw) => { m.yaw = yaw; const out = new Float32Array(36 * 6 * 20); M.mobVerts(m, out, 0, 0, 0, 0); const o = 36 * 6; let sx = 0, sz = 0; for (let i = 0; i < 36; i++) { sx += out[o + i * 6]; sz += out[o + i * 6 + 2]; } return [sx / 36, sz / 36]; };
  const f0 = headPos(0), f90 = headPos(Math.PI / 2);
  assert.ok(f0[1] > 0.4 && Math.abs(f0[0]) < 0.05, 'yaw 0: cabeça à frente (+z) ' + f0);
  assert.ok(f90[0] > 0.4 && Math.abs(f90[1]) < 0.05, 'yaw 90°: cabeça em +x ' + f90);
  m.yaw = 0; m.moving = true; m.leg = Math.PI / 2;
  const out = new Float32Array(36 * 6 * 20); M.mobVerts(m, out, 0, 0, 0, 0);
  const legZ = (idx) => { let s = 0; const o = (4 + idx) * 36 * 6; for (let i = 0; i < 36; i++) s += out[o + i * 6 + 2]; return s / 36; };
  assert.ok(legZ(0) * legZ(1) < 0 || Math.abs(legZ(0) - legZ(1)) > 0.01, 'pernas de lados opostos balançam em fases opostas');
});

// ---------- cavernas, biomas e luz do céu ----------
console.log('Lajes, escadas e mundos embutidos');
{
  const one = (id) => { const d = new Uint16Array(16 * 96 * 16); d[(10 * 16 + 5) * 16 + 5] = id; return meshChunk(d, 0, 0); };
  const verts = (r) => r.secs.reduce((n, s) => n + (s.vtx ? s.vtx.byteLength / 8 : 0) + (s.mvtx ? s.mvtx.byteLength / 16 : 0), 0);   // cubos: 8 bytes/vértice · móveis: 16 bytes (16 bits)
  test('laje e escada geram geometria em 64avos de bloco (vértices de 16 bits); escada tem mais faces que laje', () => {
    const slab = one(42), stair = one(44), cube = one(3);
    assert.ok(verts(slab) === 24 && verts(stair) > verts(slab) && verts(cube) === 24, verts(slab) + ' ' + verts(stair));
    const v = new Uint16Array(slab.secs[0].mvtx); let maxY = 0; for (let i = 1; i < v.length; i += 8) maxY = Math.max(maxY, v[i] - 256 - 640);   // viés de 256 + bloco y=10 (10*64)
    assert.strictEqual(maxY, 32, 'laje de baixo deve ter meio bloco de altura (32 de 64)');
  });
  test('formas: laje = 1 caixa, escada = 2 caixas; ids 42..89 herdam as texturas do material', () => {
    const cfg = new Function(modelsSrc + fs.readFileSync(path.join(root, 'js', 'config.js'), 'utf8') + '\nreturn { partBoxes, isPart, BLK, PART0, PART1 };')();
    assert.strictEqual(cfg.PART0, 42); assert.strictEqual(cfg.PART1, 97);
    assert.strictEqual(cfg.partBoxes(42).length, 1); assert.strictEqual(cfg.partBoxes(44).length, 2);
    assert.deepStrictEqual(cfg.BLK[62], cfg.BLK[33]);
    assert.ok(!cfg.isPart(41) && !cfg.isPart(98) && cfg.isPart(90) && cfg.isPart(97));
    const dt = new Function(modelsSrc + fs.readFileSync(path.join(root, 'js', 'config.js'), 'utf8') + '\nreturn { doorToggled, partBoxes };')();
    for (let id = 90; id <= 97; id++) assert.strictEqual(dt.doorToggled(dt.doorToggled(id)), id, 'porta ' + id);
    assert.ok(dt.doorToggled(90) >= 90 && dt.doorToggled(94) >= 94 && dt.doorToggled(94) <= 97 && dt.doorToggled(90) <= 93);
  });
  test('models.js: caixas válidas, ids únicos, pares altos e portas consistentes', () => {
    const MD = new Function(modelsSrc + 'return makeModels();')();
    assert.ok(MD.items.length > 100 && MD.MODEL1 < 8192, 'itens ' + MD.items.length + ' ids até ' + MD.MODEL1);
    for (const id in MD.box) for (const b of MD.box[id]) {
      for (let a = 0; a < 3; a++) assert.ok(Number.isInteger(b.b[a]) && Number.isInteger(b.b[a + 3]) && b.b[a] < b.b[a + 3] && b.b[a] > -256 && b.b[a + 3] < 512, 'caixa inválida em ' + id + ' ' + MD.nm[id]);
      assert.ok(b.l.every((l) => Number.isInteger(l) && l >= 0 && l < MD.LAY0 + MD.TEXN.length), 'camada inválida em ' + id);
    }
    for (const id in MD.pair) { const pr = MD.pair[id], other = MD.pair[+id + (pr.dy > 0 ? 0 : 0)]; assert.ok(pr.dy === 1 || pr.dy === -1); assert.ok(MD.box[id]); }
    for (const id in MD.toggle) assert.strictEqual(MD.toggle[MD.toggle[id]], +id, 'porta ' + id);
    for (const d of Object.values(MD.byKey)) if (d.tall) for (let k = 0; k < d.ids.length; k++) assert.ok(MD.pair[d.ids[k]].dy === 1 && MD.pair[d.top[k]].dy === -1, d.key);
    const e0 = MD.TEXN.indexOf('led'); assert.deepStrictEqual(MD.TEXN.slice(e0, e0 + 7), ['led', 'ledg', 'ambar', 'lant', 'shade', 'tv_on', 'cook_on']);   // emissivas contíguas
    for (const k in MD.cubes) assert.ok(MD.blk[MD.cubes[k]][0] < 256 && MD.blk[MD.cubes[k]][2] < 256, 'cubo com camada > 255: ' + k);   // a camada de cubo cabe em 8 bits
    assert.strictEqual(MD.emL[0], MD.L.led); assert.strictEqual(MD.emL[1], MD.L.cook_on);
  });
  test('objetos urbanos (prop): peças cortadas por bloco, âncora primeiro, ids únicos e volume igual nas 4 rotações', () => {
    const MD = new Function(modelsSrc + 'return makeModels();')();
    const props = Object.values(MD.byKey).filter((d) => d.prop);
    assert.ok(props.length >= 40, 'objetos: ' + props.length);
    const seen = new Set(), vol = (list) => list.reduce((t, p) => t + MD.box[p.id].reduce((u, b) => u + (b.b[3] - b.b[0]) * (b.b[4] - b.b[1]) * (b.b[5] - b.b[2]), 0), 0);
    for (const d of props) {
      assert.strictEqual(d.pieces.length, d.rot ? 4 : 1, d.key);
      d.pieces.forEach((list, k) => {
        assert.deepStrictEqual([list[0].dx, list[0].dy, list[0].dz], [0, 0, 0], d.key + ': âncora primeiro');
        assert.strictEqual(list[0].id, d.ids[k]);
        for (const p of list) {
          assert.ok(!seen.has(p.id), 'id repetido ' + p.id); seen.add(p.id);
          assert.strictEqual(MD.canon[p.id], d.ids[0], d.key); assert.strictEqual(MD.propOf[p.id].d, d);
          for (const b of MD.box[p.id]) for (let a = 0; a < 3; a++) assert.ok(b.b[a] >= 0 && b.b[a + 3] <= 64, d.key + ': caixa fora do bloco');
        }
        assert.strictEqual(vol(list), vol(d.pieces[0]), d.key + ': girar não pode mudar o volume (k=' + k + ')');
      });
    }
    const car = MD.byKey.carro_verm; assert.deepStrictEqual(car.size, [2, 2, 5], 'carro: 2 de largura, 2 de altura, 5 de comprimento');
    assert.ok(MD.byKey.onibus.size[2] >= 11 && MD.byKey.poste_luz.size[1] >= 6);
  });
  test('Cidade Abandonada (v10): todo objeto de vários blocos está inteiro no mapa e há os principais tipos', () => {
    const MD = new Function(modelsSrc + 'return makeModels();')();
    const w = JSON.parse(fs.readFileSync(path.join(root, 'worlds', 'chale-na-neve-v10.json'), 'utf8')), grid = new Map(), K = (x, y, z) => x + ',' + y + ',' + z;
    for (const [ck, pairs] of w.edits) { const cx = Math.floor(ck / 65536) - 32768, cz = (ck % 65536) - 32768; for (const [idx, id] of pairs) grid.set(K(cx * 16 + (idx & 15), idx >> 8, cz * 16 + ((idx >> 4) & 15)), id); }
    const count = {}; let broken = 0;
    for (const [k, id] of grid) {
      const po = MD.propOf[id]; if (!po) continue;
      const [x, y, z] = k.split(',').map(Number), ax = x - po.dx, ay = y - po.dy, az = z - po.dz;
      if (po.dx === 0 && po.dy === 0 && po.dz === 0) count[po.d.key] = (count[po.d.key] || 0) + 1;
      for (const p of po.d.pieces[po.k]) if (grid.get(K(ax + p.dx, ay + p.dy, az + p.dz)) !== p.id) { broken++; break; }
    }
    assert.strictEqual(broken, 0, 'peças soltas (objeto cortado ao meio): ' + broken);
    const cars = Object.keys(count).filter((k) => /^(carro|taxi|van|picape|ambulancia)/.test(k)).reduce((t, k) => t + count[k], 0);
    assert.ok(cars >= 25, 'veículos: ' + cars);
    for (const k of ['onibus', 'caminhao_militar', 'poste_luz', 'semaforo', 'hidrante', 'lixeira_rua', 'alambrado', 'outdoor', 'abrigo_onibus', 'poste_energia']) assert.ok(count[k] >= 1, 'falta ' + k);
    for (const c of ['asfalto_rach', 'calcada_q', 'conc_sujo', 'gesso_sujo', 'tijolo_sujo', 'queimado']) { let n = 0; for (const id of grid.values()) if (id === MD.cubes[c]) n++; assert.ok(n > 50, 'poucos blocos de ' + c); }
  });
  test('Metrópole Retomada (v11): objetos inteiros, prédios altos, escada de incêndio, viaduto, água e muito verde', () => {
    const MD = new Function(modelsSrc + 'return makeModels();')();
    const w = JSON.parse(fs.readFileSync(path.join(root, 'worlds', 'chale-na-neve-v11.json'), 'utf8')), grid = new Map(), K = (x, y, z) => x + ',' + y + ',' + z;
    for (const [ck, pairs] of w.edits) { const cx = Math.floor(ck / 65536) - 32768, cz = (ck % 65536) - 32768; for (const [idx, id] of pairs) grid.set(K(cx * 16 + (idx & 15), idx >> 8, cz * 16 + ((idx >> 4) & 15)), id); }
    const zone = w.zones.find((z) => z.n === 'Metrópole Retomada'); assert.ok(zone, 'zona de zumbis da metrópole');
    assert.ok(w.zones.some((z) => z.n === 'Cidade Abandonada'), 'a Cidade Abandonada continua no mapa');
    const count = {}, n = {}; let broken = 0, top = 0;
    for (const [k, id] of grid) {
      const [x, y, z] = k.split(',').map(Number); if (x < zone.x0 || x > zone.x1 || z < zone.z0 || z > zone.z1) continue;
      n[id] = (n[id] || 0) + 1; if (id && y > top) top = y;
      const po = MD.propOf[id]; if (!po) continue;
      if (po.dx === 0 && po.dy === 0 && po.dz === 0) count[po.d.key] = (count[po.d.key] || 0) + 1;
      for (const p of po.d.pieces[po.k]) if (grid.get(K(x - po.dx + p.dx, y - po.dy + p.dy, z - po.dz + p.dz)) !== p.id) { broken++; break; }
    }
    assert.strictEqual(broken, 0, 'peças soltas: ' + broken);
    assert.ok(top >= 85 && top < 96, 'torres altas dentro do limite do mundo: ' + top);
    const cars = Object.keys(count).filter((k) => /^(carro|taxi|van|picape)/.test(k)).reduce((t, k) => t + count[k], 0);
    assert.ok(cars >= 15 && count.onibus >= 1 && count.barreira_concreto >= 3, 'veículos ' + cars + ', ônibus ' + count.onibus);
    const ids = (k) => MD.byKey[k].ids.reduce((t, i) => t + (n[i] || 0), 0);
    assert.ok(ids('sacada_ferro') > 40 && ids('escada_ferro_a') + ids('escada_ferro_b') > 40, 'escadas de incêndio');
    assert.ok(ids('trepadeira') > 1500 && ids('hera_teto') > 100 && ids('arame_farpado') >= 4, 'hera e arame farpado');
    assert.ok(n[10] > 200 && n[5] > 60 && n[6] > 600, 'canal de água e árvores');
  });
  test('porta nova tem espessura real (batente de ~4 cm + folha recuada), não é uma folha de papel', () => {
    const MD = new Function(modelsSrc + 'return makeModels();')();
    const d = MD.byKey.porta_c, boxes = MD.box[d.ids[0][0][0]], leaf = boxes.find((b) => b.b[2] >= 28 && b.b[5] <= 36 && b.b[5] - b.b[2] >= 2 && b.b[3] - b.b[0] >= 28);
    assert.strictEqual(d.cols, 2); assert.strictEqual(d.rows, 3);
    assert.ok(leaf && leaf.b[5] - leaf.b[2] <= 4, 'folha fina (~3 cm) no meio do bloco');
    assert.ok(boxes.filter((b) => b.b[5] - b.b[2] === 64).length >= 1, 'batente com a profundidade total da parede');
    assert.ok(MD.box[d.ids[0][0][1]].some((b) => b.nc), 'folha aberta não bloqueia a passagem');
    for (const id in MD.toggle) assert.ok(MD.doorOf[id] && MD.canon[id] !== undefined);
  });
  test('uso: lâmpadas/TV/fogão têm par ligado-desligado simétrico; móveis de guardar e assentos têm metadados', () => {
    const MD = new Function(modelsSrc + 'return makeModels();')();
    for (const id in MD.alt) assert.strictEqual(MD.alt[MD.alt[id]], +id, 'alt ' + id);
    for (const k of ['spot', 'plafon', 'pendente', 'abajur', 'arandela', 'lum_piso', 'tv', 'tvw', 'fogao', 'cooktop']) {
      const a = MD.byKey[k], b = MD.byKey[k === 'tv' ? 'tv_l' : k === 'tvw' ? 'tvw_l' : k + (/fogao|cooktop/.test(k) ? '_on' : '_off')];
      assert.ok(a && b, k); assert.strictEqual(MD.alt[a.ids[0]], b.ids[0], k);
    }
    for (const id in MD.usage) assert.ok(MD.usage[id].t && MD.usage[id].k >= 0 && MD.usage[id].k < 4, 'uso ' + id);
    assert.ok(MD.usage[MD.byKey.geladeira.ids[0]].t === 'storage' && MD.usage[MD.byKey.sofa_m_cinza.ids[0]].t === 'seat' && MD.usage[MD.byKey.cama_c_b.ids[0]].t === 'bed');
    assert.ok(MD.station[MD.byKey.fogao.ids[0]] === 19 && MD.station[MD.byKey.mesa_u_c.ids[0]] === 18);
    assert.ok(!MD.items.some((it) => /_off$|_on$|_l$/.test(Object.keys(MD.byKey).find((k) => MD.byKey[k].ids && MD.byKey[k].ids[0] === it.id) || '')), 'variantes escondidas não entram na paleta');
  });
  test('mansão: vidros viram painéis finos e a sala tem móveis 3D', () => {
    const MG = require(path.join(root, 'tools', 'mansion-gen.js')), M = MG.build(), ids = new Set(M.values());
    assert.ok(!ids.has(9), 'sobrou vidro cúbico');
    for (const k of ['geladeira', 'fogao', 'sofa_m_cinza', 'cama_c_b', 'vaso', 'pendente']) assert.ok(ids.has(MG.MM.byKey[k].ids[0]) || (MG.MM.byKey[k].ids.length === 4 && MG.MM.byKey[k].ids.some((i) => ids.has(i))), k);
  });
  test('mundo embutido worlds/mansao.json é um save válido com a mansão', () => {
    const w = JSON.parse(fs.readFileSync(path.join(root, 'worlds', 'mansao-moderna-v3.json'), 'utf8'));
    assert.ok(w.id && w.name && Number.isInteger(w.seed) && w.player && w.inv.slots.length === 36);
    const total = w.edits.reduce((n, e) => n + e[1].length, 0);
    assert.ok(total > 20000, 'edições: ' + total);
    for (const [k, pairs] of w.edits) for (const [i, id] of pairs) { assert.ok(i >= 0 && i < 16 * 96 * 16 && id >= 0 && id < 1000, 'id ' + id); }
    assert.ok(/importBundledWorlds/.test(fs.readFileSync(path.join(root, 'js', 'storage.js'), 'utf8')));
  });
  test('mundo embutido do apartamento é um save válido, importado pelo jogo e com portas duplas 2×3', () => {
    const w = JSON.parse(fs.readFileSync(path.join(root, 'worlds', 'apartamento-moderno-v2.json'), 'utf8'));
    assert.ok(w.id && w.name && w.player && w.inv.slots.length === 36 && w.inv.slots.filter(Boolean).length > 20);
    assert.ok(w.edits.reduce((n, e) => n + e[1].length, 0) > 5000);
    for (const [k, pairs] of w.edits) for (const [i, id] of pairs) assert.ok(i >= 0 && i < 16 * 96 * 16 && id >= 0 && id < 1000, 'id ' + id);
    assert.ok(/apartamento-moderno-v2/.test(fs.readFileSync(path.join(root, 'js', 'storage.js'), 'utf8')));
    const MD = new Function(modelsSrc + 'return makeModels();')(), used = new Set(); for (const [k, pairs] of w.edits) for (const [i, id] of pairs) used.add(id);
    for (const key of ['porta_c', 'porta_w', 'porta_g']) assert.ok(MD.byKey[key].ids.flat(2).some((id) => used.has(id)), key);
  });
  // energia (power.js) num mundo simulado: getBlock/setBlock/swapPair sobre um Map
  const powerSim = (grid) => {
    const MD = new Function(modelsSrc + 'return makeModels();')();
    const K = (x, y, z) => x + ',' + y + ',' + z, sim = { MD, grid };
    const getBlock = (x, y, z) => grid.get(K(x, y, z)) || 0;
    const setBlock = (x, y, z, id) => { const prev = getBlock(x, y, z); grid.set(K(x, y, z), id); if (prev !== id) sim.powerChanged(x, y, z, prev, id); };
    const swapPair = (x, y, z, b) => { setBlock(x, y, z, MD.alt[b]); const pr = MD.pair[b]; if (pr) { const ob = getBlock(x, y + pr.dy, z); if (MD.alt[ob] !== undefined) setBlock(x, y + pr.dy, z, MD.alt[ob]); } };
    const src = fs.readFileSync(path.join(root, 'js', 'power.js'), 'utf8');
    const r = new Function('MD', 'getBlock', 'setBlock', 'swapPair', 'ready', 'dirtySave', src + '\nreturn { powerChanged, PW };')(MD, getBlock, setBlock, swapPair, true, false);
    sim.powerChanged = r.powerChanged; sim.PW = r.PW;
    Object.assign(sim, { getBlock, setBlock, K });
    return sim;
  };
  test('energia: interruptor liga e desliga a lâmpada pelo fio; o fio acende só energizado', () => {
    const grid = new Map(), S = powerSim(grid), MD = S.MD;
    const lamp = MD.byKey.spot.ids[0], fio = MD.byKey.fio.ids[0], sw = MD.byKey.interruptor_off.ids[0];
    S.setBlock(0, 1, 0, lamp);
    for (let x = 1; x <= 4; x++) S.setBlock(x, 1, 0, fio);
    S.setBlock(5, 1, 0, sw);                                           // interruptor desligado: a lâmpada apaga
    assert.ok(!(MD.emit[S.getBlock(0, 1, 0)] > 0), 'lâmpada deveria apagar');
    S.setBlock(5, 1, 0, MD.alt[S.getBlock(5, 1, 0)]);                  // liga
    assert.ok(MD.emit[S.getBlock(0, 1, 0)] > 0, 'lâmpada deveria acender');
    assert.ok(MD.wireOn[S.getBlock(2, 1, 0)], 'fio deveria ficar aceso');
    S.setBlock(3, 1, 0, 0);                                            // corta o fio: o lado da lâmpada fica sem interruptor e não mexe; o fio que sobrou apaga
    assert.ok(MD.emit[S.getBlock(0, 1, 0)] > 0 && !MD.wireOn[S.getBlock(1, 1, 0)], 'rede sem interruptor não mexe na luz; fio sem energia apaga');
  });
  test('energia: bateria energiza a rede; rede sem interruptor nem bateria não mexe nas luzes', () => {
    const grid = new Map(), S = powerSim(grid), MD = S.MD;
    const lampOff = MD.byKey.spot_off.ids[0], fio = MD.byKey.fio.ids[0];
    S.setBlock(0, 1, 0, lampOff); S.setBlock(1, 1, 0, fio); S.setBlock(2, 1, 0, fio);
    assert.ok(!(MD.emit[S.getBlock(0, 1, 0)] > 0), 'sem fonte, a luz continua como estava');
    S.setBlock(3, 1, 0, MD.byKey.bateria.ids[0]);
    assert.ok(MD.emit[S.getBlock(0, 1, 0)] > 0, 'bateria deveria acender a luz');
  });
  test('energia: cabos embutidos de circuitos diferentes lado a lado não se misturam', () => {
    const grid = new Map(), S = powerSim(grid), MD = S.MD;
    const spot = MD.byKey.spot.ids[0], sw = MD.byKey.interruptor.ids[0], wall = 3;
    for (let x = 0; x <= 6; x++) for (const z of [0, 1]) grid.set(S.K(x, 2, z), wall);   // parede de pedra com dois cabos paralelos dentro
    for (let x = 0; x <= 6; x++) { S.PW.hidden.set(S.K(x, 2, 0), 'a'); S.PW.hidden.set(S.K(x, 2, 1), 'b'); }
    grid.set(S.K(0, 1, 0), spot); grid.set(S.K(0, 1, 1), spot);             // uma luz embaixo de cada cabo
    grid.set(S.K(6, 3, 0), sw); grid.set(S.K(6, 1, 1), sw);                 // um interruptor em cada cabo (sem se encostarem)
    S.setBlock(6, 3, 0, MD.alt[sw]);                                         // desliga o circuito a
    assert.ok(!(MD.emit[S.getBlock(0, 1, 0)] > 0), 'a luz do circuito a apaga');
    assert.ok(MD.emit[S.getBlock(0, 1, 1)] > 0, 'a luz do circuito b continua acesa');
  });
  // casas prontas com fiação embutida: cada luz obedece a exatamente um interruptor e nenhuma fica sem
  const checkSwitches = (file, nSw) => {
    const w = JSON.parse(fs.readFileSync(path.join(root, 'worlds', file), 'utf8'));
    const grid = new Map(), S = powerSim(grid), MD = S.MD;
    for (const [ck, pairs] of w.edits) { const cx = Math.floor(ck / 65536) - 32768, cz = (ck % 65536) - 32768; for (const [idx, id] of pairs) grid.set(S.K(cx * 16 + (idx & 15), idx >> 8, cz * 16 + ((idx >> 4) & 15)), id); }
    S.PW.hidden = new Map((w.wires || []).map((e) => (Array.isArray(e) ? e : [e, 0])));
    const isLamp = (id) => MD.lampLike[id] || (MD.usage[id] && MD.usage[id].t === 'lamp');
    const lit = () => { const s = new Set(); for (const [k, id] of grid) if (isLamp(id) && MD.emit[id] > 0) s.add(k); return s; };
    const all = lit(), sws = []; for (const [k, id] of grid) if (MD.switchOn[id]) sws.push(k.split(',').map(Number));
    assert.strictEqual(sws.length, nSw, 'interruptores ligados: ' + sws.length);
    const owner = new Map();
    for (const [x, y, z] of sws) {
      S.setBlock(x, y, z, MD.alt[S.getBlock(x, y, z)]);
      const now = lit(); let n = 0; for (const k of all) if (!now.has(k)) { assert.ok(!owner.has(k), 'luz em dois circuitos: ' + k); owner.set(k, 1); n++; }
      assert.ok(n > 0, 'interruptor que não apaga nada em ' + [x, y, z]);
      S.setBlock(x, y, z, MD.alt[S.getBlock(x, y, z)]);
      assert.strictEqual(lit().size, all.size, 'ao religar, todas voltam');
    }
    assert.strictEqual(owner.size, all.size, 'luzes sem interruptor: ' + [...all].filter((k) => !owner.has(k)).join(' '));
  };
  test('Chalé na Neve: interruptores já ligados às luzes de cada cômodo (fiação embutida)', () => checkSwitches('chale-na-neve-v10.json', 13));
  test('Loft Industrial: cada luz da casa obedece a exatamente um dos 4 interruptores', () => {
    const w = JSON.parse(fs.readFileSync(path.join(root, 'worlds', 'loft-industrial-v6.json'), 'utf8'));
    const grid = new Map(), S = powerSim(grid), MD = S.MD;
    for (const [ck, pairs] of w.edits) { const cx = Math.floor(ck / 65536) - 32768, cz = (ck % 65536) - 32768; for (const [idx, id] of pairs) grid.set(S.K(cx * 16 + (idx & 15), idx >> 8, cz * 16 + ((idx >> 4) & 15)), id); }
    const isLamp = (id) => MD.lampLike[id] || (MD.usage[id] && MD.usage[id].t === 'lamp');
    const lit = () => { const s = new Set(); for (const [k, id] of grid) if (isLamp(id) && MD.emit[id] > 0) s.add(k); return s; };
    const all = lit(), sws = []; for (const [k, id] of grid) if (MD.switchOn[id]) sws.push(k.split(',').map(Number));
    assert.strictEqual(sws.length, 4, 'interruptores ligados: ' + sws.length);
    const owner = new Map();
    for (const [x, y, z] of sws) {
      S.setBlock(x, y, z, MD.alt[S.getBlock(x, y, z)]);
      const now = lit(); for (const k of all) if (!now.has(k)) { assert.ok(!owner.has(k), 'luz em duas redes: ' + k); owner.set(k, 1); }
      S.setBlock(x, y, z, MD.alt[S.getBlock(x, y, z)]);
      assert.strictEqual(lit().size, all.size, 'ao religar, todas voltam');
    }
    assert.strictEqual(owner.size, all.size, 'luzes sem interruptor: ' + (all.size - owner.size));
  });
  test('itens: toda peça da paleta tem receita; todo bloco dos lofts solta um item que está na paleta e é fabricável (exceto naturais)', () => {
    const vm = require('vm');
    const ctx = { console, Math, document: { getElementById: () => null, createElement: () => ({ getContext: () => ({}) }) }, window: {}, localStorage: { getItem: () => null, setItem() {} } };
    vm.createContext(ctx);
    for (const f of ['models.js', 'config.js', 'items.js']) vm.runInContext(fs.readFileSync(path.join(root, 'js', f), 'utf8'), ctx, { filename: f });
    const R = vm.runInContext(`({ pal: [...Object.keys(BLK).map(Number).filter((id) => id < 200 && id !== 10 && !isDoor(id) && !(isPart(id) && ((id - PART0) % 6 !== 0 && (id - PART0) % 6 !== 2))), ...MD.items.map((it) => it.id)],
      rec: RECIPES.map((x) => x.out[0]), items: MD.items.map((it) => it.id), energia: RECIPES.filter((x) => ITEM_CAT[x.out[0]] === 'Energia').map((x) => Object.keys(x.need).map(Number)) })`, ctx);
    const pal = new Set(R.pal), rec = new Set(R.rec);
    for (const id of R.items) assert.ok(rec.has(id), 'sem receita: ' + id);
    for (const need of R.energia) assert.ok(need.includes(102), 'peça de energia deveria pedir ferro');
    const NATURAIS = new Set([1, 2, 9]);                                  // grama/terra (coleta) e vidro (quebra sem soltar, como no Minecraft)
    for (const file of ['loft-de-tijolos-v2.json', 'loft-industrial-v6.json']) {
      const w = JSON.parse(fs.readFileSync(path.join(root, 'worlds', file), 'utf8'));
      const ids = new Set(); for (const [, p] of w.edits) for (const [, id] of p) if (id > 0) ids.add(id);
      for (const id of ids) {
        if (NATURAIS.has(id)) continue;
        const d = vm.runInContext('dropOf(' + id + ', { k: "pick", t: 4 })', ctx);
        assert.ok(d, file + ': bloco ' + id + ' não solta item');
        assert.ok(pal.has(d[0]) && rec.has(d[0]), file + ': item ' + d[0] + ' (do bloco ' + id + ') fora da paleta ou sem receita');
      }
    }
  });
  // personagem (avatar.js): esqueleto, disposição da textura e pintura num canvas falso
  const avatarSim = () => {
    const pix = new Map();
    const fakeCanvas = { width: 0, height: 0, getContext: () => ({ set fillStyle(v) { this._c = v; }, fillRect(x, y) { pix.set(x + ',' + y, this._c); } }) };
    const src = fs.readFileSync(path.join(root, 'js', 'avatar.js'), 'utf8');
    const api = new Function('document', src + '\nreturn { avRig, avFaces, avFaceRects, avPaint, AV_UV, AV_TW, AV_TH, AVC };')({ createElement: () => fakeCanvas });
    return { api, pix };
  };
  test('personagem: toda face aponta para dentro da textura e as regiões da skin não se sobrepõem', () => {
    const { api } = avatarSim(), rig = api.avRig();
    for (const name in rig) for (const box of rig[name].boxes) {
      const R = api.avFaceRects(box);
      for (const f in R) { const [x, y, w, h] = R[f]; assert.ok(x >= 0 && y >= 0 && x + w <= api.AV_TW && y + h <= api.AV_TH, name + ' ' + f + ' fora da textura'); }
    }
    const used = new Map();
    for (const k in api.AV_UV) { const F = api.avFaces(...api.AV_UV[k]); for (const f in F) { const [x0, y0, w, h] = F[f]; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const p = x + ',' + y; assert.ok(!used.has(p), k + '.' + f + ' sobrepõe ' + used.get(p)); used.set(p, k + '.' + f); } } }
  });
  test('personagem: resolução do Minecraft (rosto 8×8), olhos de 2 linhas, sem boca; cordões e logo; listras; sola branca', () => {
    const { api, pix } = avatarSim(); api.avPaint();
    const at = (key, face, x, y) => { const F = api.avFaces(...api.AV_UV[key])[face]; return pix.get((F[0] + x) + ',' + (F[1] + y)); };
    assert.deepStrictEqual(api.AV_UV.head, [0, 0, 8, 8, 8]);
    assert.strictEqual(at('head', 'front', 1, 4), api.AVC.white, 'branco do olho');
    assert.strictEqual(at('head', 'front', 2, 4), api.AVC.eyeD, 'íris');
    assert.strictEqual(at('head', 'front', 2, 5), api.AVC.eyeD, 'íris de 2 linhas');
    for (let x = 0; x < 8; x++) for (const y of [6, 7]) assert.strictEqual(at('head', 'front', x, y), api.AVC.skin, 'sem boca');
    assert.strictEqual(at('body', 'front', 2, 2), api.AVC.stripe, 'cordão');
    assert.strictEqual(at('body', 'front', 6, 4), api.AVC.stripe, 'logo');
    assert.strictEqual(at('armR', 'front', 1, 6), api.AVC.stripe, 'listra da manga');
    assert.strictEqual(at('armR', 'front', 1, 11), api.AVC.skin, 'mão');
    assert.strictEqual(at('legR', 'front', 1, 11), api.AVC.sole, 'sola');
    assert.strictEqual(at('pantsR', 'front', 1, 11), undefined, 'a calça larga não cobre o tênis');
  });
  test('mundo embutido Loft Industrial é válido, tem as peças da referência e está registrado no jogo', () => {
    const w = JSON.parse(fs.readFileSync(path.join(root, 'worlds', 'loft-industrial-v6.json'), 'utf8'));
    const MD = new Function(modelsSrc + 'return makeModels();')();
    const used = new Set(); for (const [, pairs] of w.edits) for (const [, id] of pairs) { assert.ok(Number.isInteger(id), 'bloco inválido no mundo: ' + id); used.add(id); }
    const has = (k) => MD.byKey[k].ids.some((i) => used.has(i));
    assert.ok(w.id === 'w_loft_industrial_v6' && w.player && w.inv.slots.filter(Boolean).length > 20);
    for (const k of ['lareira_e', 'tv_xl', 'prat_hera', 'sofa2_c_a', 'mesa2_a', 'lanterna_g', 'corrente', 'degrau_z', 'guarda_vidro2', 'ilha_p_fim', 'laje_mez', 'laje_mez_led', 'armario_sup_n', 'torre_p_forno', 'pendente_box', 'banqueta3', 'jl_tL']) assert.ok(has(k), 'falta ' + k);
    assert.ok(used.has(MD.cubes.conc_pol) && used.has(MD.cubes.tijolo_g) && used.has(MD.cubes.conc_esc));
    const st = fs.readFileSync(path.join(root, 'js', 'storage.js'), 'utf8');
    assert.ok(/loft-industrial-v6/.test(st) && /w_loft_industrial_v6/.test(st));
  });
  test('mundo embutido Loft de Tijolos é válido, tem lanternas e tijolo aparente e está registrado no jogo', () => {
    const w = JSON.parse(fs.readFileSync(path.join(root, 'worlds', 'loft-de-tijolos-v2.json'), 'utf8'));
    const MD = new Function(modelsSrc + 'return makeModels();')();
    const used = new Set(); for (const [, pairs] of w.edits) for (const [, id] of pairs) used.add(id);
    assert.ok(w.id === 'w_loft_tijolos_v2' && w.player && w.inv.slots.filter(Boolean).length > 20);
    assert.ok(used.has(MD.cubes.tijolo_r) && used.has(MD.byKey.lanterna_p.ids[0]) && MD.byKey.cama_c_v.ids.some((i) => used.has(i)) && MD.byKey.sofa_m_verde.ids.some((i) => used.has(i)), 'faltam peças do loft');
    const st = fs.readFileSync(path.join(root, 'js', 'storage.js'), 'utf8');
    assert.ok(/loft-de-tijolos-v2/.test(st) && /w_loft_tijolos_v2/.test(st));
  });
  test('mundo embutido do apartamento aconchegante é válido e usa móveis/portas novos', () => {
    const w = JSON.parse(fs.readFileSync(path.join(root, 'worlds', 'apartamento-aconchegante-v2.json'), 'utf8'));
    assert.ok(w.id && w.name && w.player && w.inv.slots.filter(Boolean).length > 20 && /apartamento-aconchegante-v2/.test(fs.readFileSync(path.join(root, 'js', 'storage.js'), 'utf8')));
    const MD = new Function(modelsSrc + 'return makeModels();')(), used = new Set();
    for (const [k, pairs] of w.edits) for (const [i, id] of pairs) { assert.ok(i >= 0 && i < 16 * 96 * 16 && id >= 0 && id < 2000, 'id ' + id); used.add(id); }
    for (const key of ['sofa_m_boucle', 'cadeira_palha', 'cortina', 'baixo_f', 'banheira_e', 'pendente_off', 'sanca', 'poltrona_cognac']) { const d = MD.byKey[key]; assert.ok((d.ids.flat ? d.ids.flat(2) : d.ids).some((id) => used.has(id)), key); }
  });
  test('o jogo não carrega o gerador da mansão (só tools/)', () => {
    for (const f of jsFiles) assert.ok(!/mansionModule/.test(fs.readFileSync(path.join(root, 'js', f), 'utf8')), f);
    assert.ok(fs.existsSync(path.join(root, 'tools', 'mansion-gen.js')));
  });
}
console.log('Cavernas e biomas');
const SEA_LEVEL = 24, HH = 96;
const OPAQUE_SKIP = new Set([0, 6, 10, 11, 12, 13, 14, 30, 32]);   // ar, folhas, água, plantas, fogueira, cacto
const grid = [];
for (let cz = -56; cz <= 56; cz += 8) for (let cx = -56; cx <= 56; cx += 8) grid.push([cx, cz]);
const t0 = Date.now();
const gridData = grid.map(([cx, cz]) => genChunk(cx, cz));
const genMs = (Date.now() - t0) / grid.length;
const stats = { snow: 0, cactus: 0, inlandSand: 0, caveCells: 0, underground: 0, maxTrunks: 0, snowBiomeCols: 0 };
let caveChunk = -1, caveMost = 0;
gridData.forEach((d, ci) => {
  let trunks = 0, caves = 0;
  for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
    let top = HH - 1; while (top > 0 && OPAQUE_SKIP.has(d[(top * 16 + lz) * 16 + lx])) top--;
    const id = d[(top * 16 + lz) * 16 + lx];
    if (id === 31) stats.snow++;
    if (id === 31 && d[((top - 1) * 16 + lz) * 16 + lx] === 2) stats.snowBiomeCols++;     // neve sobre terra = bioma de neve
    if (id === 4 && top > SEA_LEVEL + 3 && d[((top - 2) * 16 + lz) * 16 + lx] === 4) stats.inlandSand++;
    for (let y = 0; y < HH; y++) {
      const v = d[(y * 16 + lz) * 16 + lx];
      if (v === 32) stats.cactus++;
      if (v === 5) trunks++;
      if (y >= 3 && y <= top - 3 && top > SEA_LEVEL + 2) { stats.underground++; if (v === 0) { stats.caveCells++; caves++; } }
    }
  }
  stats.maxTrunks = Math.max(stats.maxTrunks, trunks);
  if (caves > caveMost) { caveMost = caves; caveChunk = ci; }
});
test('o mundo tem neve, deserto (areia no interior) e cactos', () => {
  assert.ok(stats.snow > 0, 'sem neve');
  assert.ok(stats.snowBiomeCols > 0, 'sem bioma de neve (neve sobre terra)');
  assert.ok(stats.inlandSand > 0, 'sem deserto');
  assert.ok(stats.cactus > 0, 'sem cactos');
});
test('existem florestas bem mais densas que as planícies (muitos troncos num chunk)', () => assert.ok(stats.maxTrunks >= 35, 'máx. de troncos num chunk: ' + stats.maxTrunks));
test('cavernas ocupam uma fração razoável do subsolo (0,5% a 15%)', () => {
  const f = stats.caveCells / stats.underground;
  assert.ok(f > 0.005 && f < 0.15, 'fração de cavernas ' + (f * 100).toFixed(2) + '%');
});
test('a superfície é preservada: nenhuma caverna nos 2 blocos do topo', () => {
  gridData.slice(0, 40).forEach((d) => {
    for (let lz = 0; lz < 16; lz += 3) for (let lx = 0; lx < 16; lx += 3) {
      let top = HH - 1; while (top > 0 && OPAQUE_SKIP.has(d[(top * 16 + lz) * 16 + lx])) top--;
      if (top > SEA_LEVEL + 2) for (let y = top - 2; y <= top; y++) assert.notStrictEqual(d[(y * 16 + lz) * 16 + lx], 0, 'buraco na superfície');
    }
  });
});
test('geração por chunk é rápida o bastante (< 40 ms em média, com cavernas)', () => assert.ok(genMs < 40, genMs.toFixed(1) + ' ms por chunk'));
test('volume de luz do chunk: caverna escura (céu baixo) e topo exposto com céu máximo; faces sem escurecimento no vértice', () => {
  assert.ok(caveChunk >= 0, 'nenhum chunk com caverna');
  const [cx, cz] = grid[caveChunk];
  const r = meshChunk(gridData[caveChunk], cx, cz);
  assert.ok(r.light && r.light.byteLength === 16 * HH * 16 * 2, 'faltou o volume de luz do chunk');
  const lv = new Uint8Array(r.light); let minSky = 255, maxSky = 0;
  for (let i = 1; i < lv.length; i += 2) { minSky = Math.min(minSky, lv[i]); maxSky = Math.max(maxSky, lv[i]); }
  assert.strictEqual(maxSky, 255, 'sem célula totalmente exposta ao céu');
  assert.ok(minSky < 40, 'cavernas deveriam ter céu baixo, mínimo = ' + minSky);
  let max = 0;
  for (const sec of r.secs) if (sec.vtx) { const v = new Uint8Array(sec.vtx); for (let i = 7; i < v.length; i += 8) max = Math.max(max, v[i]); }
  assert.strictEqual(max, 255, 'sem face sem oclusão');
});
test('cada face leva o nível de céu nos bits altos do byte de face (0 = exposta, 3 = muito coberta)', () => {
  const [cx, cz] = grid[caveChunk]; const r = meshChunk(gridData[caveChunk], cx, cz);
  const levels = new Set();
  for (const sec of r.secs) if (sec.vtx) { const v = new Uint8Array(sec.vtx); for (let i = 3; i < v.length; i += 8) { assert.ok((v[i] & 7) <= 5, 'face inválida'); levels.add(v[i] >> 3); } }
  assert.ok(levels.has(0) && levels.has(3), 'níveis vistos: ' + [...levels]);
});
console.log('  (geração: ' + genMs.toFixed(1) + ' ms/chunk · cavernas: ' + (100 * stats.caveCells / stats.underground).toFixed(1) + '% do subsolo)');

// ---------- persistência: IndexedDB com tempo limite e alternativa em memória ----------
console.log('Persistência (storage.js)');
function loadDb(search, indexedDB) {
  const code = fs.readFileSync(path.join(root, 'js', 'storage.js'), 'utf8');
  const a = code.indexOf('let dbP = null;'), b = code.indexOf('function snapshotWorld()');
  const block = code.slice(a, b).replace('const DB_TIMEOUT = 2500;', 'const DB_TIMEOUT = 40;');
  const toasts = [];
  const api = new Function('location', 'indexedDB', 'toast', block + '\nreturn { dbAll, dbPut, dbDel, memWorlds };')({ search }, indexedDB, (m) => toasts.push(m));
  return Object.assign(api, { toasts });
}
test('IndexedDB que nunca responde (iOS): cai no tempo limite e o jogo segue com mundos em memória', async () => {
  const D = loadDb('', { open: () => ({}) });                 // open() sem nenhum callback = travado
  assert.deepStrictEqual(await D.dbAll(), []);
  await D.dbPut({ id: 'a', name: 'Teste', updatedAt: 1 });
  assert.strictEqual((await D.dbAll()).length, 1);
  assert.strictEqual(D.toasts.length, 1, 'deveria avisar uma única vez');
});
test('IndexedDB que lança exceção (modo privado) também cai para a memória', async () => {
  const D = loadDb('', { open: () => { throw new Error('SecurityError'); } });
  await D.dbPut({ id: 'x', name: 'Mundo', updatedAt: 5 });
  assert.strictEqual((await D.dbAll())[0].id, 'x');
  await D.dbDel('x');
  assert.strictEqual((await D.dbAll()).length, 0);
});
test('flags de teste ?nodb=1 e ?nodb=hang simulam as falhas', async () => {
  const a = loadDb('?nodb=1', { open: () => { throw new Error('não deveria chamar'); } });
  await a.dbPut({ id: '1', updatedAt: 1 }); assert.strictEqual((await a.dbAll()).length, 1);
  const b = loadDb('?nodb=hang', { open: () => { throw new Error('não deveria chamar'); } });
  assert.deepStrictEqual(await b.dbAll(), []);
});

// ---------- qualidade / resolução dinâmica (settings.js com ambiente simulado) ----------
console.log('Qualidade (settings.js)');
function loadSettings(env) {
  const code = fs.readFileSync(path.join(root, 'js', 'settings.js'), 'utf8');
  const fn = new Function('env', `
    const { toast, document, navigator, localStorage } = env;
    let SM = env.SM, R = 8, shadowsOn = true, touchMode = env.touch, ready = true, locked = true, fovBase = 72, master = null, muted = false;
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


// ---------- inventário (inventory.js com ambiente simulado) ----------
console.log('Inventário (inventory.js)');
function loadInventory() {
  const code = fs.readFileSync(path.join(root, 'js', 'inventory.js'), 'utf8');
  return new Function(`
    const TOOL = { 110: { k: 'pick', t: 1 }, 119: { k: 'pick', t: 4 } };
    const NAMES = { 1: 'a', 2: 'b', 3: 'c', 100: 'graveto', 106: 'acendedor', 110: 'picareta', 119: 'picareta2' };
    let uiOpen = false; const updateHotbar = () => {}; const renderUI = () => {};
    ${code}
    return { inv, invAdd, invTake, invTakeSlot, invHas, invRoomFor, invSerialize, invLoad, invFindHotbar, maxStack, INV_SIZE, invDamage, invAddStack, mkStack, maxDur };
  `)();
}
test('pilhas até 64: soma, transborda para o próximo slot e preenche a barra primeiro', () => {
  const I = loadInventory();
  assert.strictEqual(I.invAdd(1, 100), 0);
  assert.deepStrictEqual(I.inv.slots[0], { id: 1, count: 64 });
  assert.deepStrictEqual(I.inv.slots[1], { id: 1, count: 36 });
  assert.strictEqual(I.inv.n[1], 100);
});
test('ferramentas não empilham (cada uma ocupa um slot)', () => {
  const I = loadInventory();
  I.invAdd(110, 3);
  assert.strictEqual(I.inv.slots.filter((x) => x && x.id === 110).length, 3);
  assert.ok(I.inv.slots.filter(Boolean).every((x) => x.count === 1));
});
test('inventário cheio devolve a sobra em vez de perder itens em silêncio', () => {
  const I = loadInventory();
  assert.strictEqual(I.invRoomFor(1), 36 * 64);
  assert.strictEqual(I.invAdd(1, 36 * 64 + 10), 10);
  assert.strictEqual(I.invRoomFor(1), 0);
  assert.strictEqual(I.invRoomFor(2), 0);
});
test('invTake tira da mochila antes da barra rápida e libera slots vazios', () => {
  const I = loadInventory();
  I.invAdd(2, 70);                                   // 64 na barra + 6 no slot seguinte
  assert.strictEqual(I.invTake(2, 6), 6);
  assert.deepStrictEqual(I.inv.slots[0], { id: 2, count: 64 });
  assert.strictEqual(I.inv.slots[1], null);
  assert.strictEqual(I.invTake(2, 999), 64);          // só remove o que existe
  assert.ok(!I.invHas(2, 1));
});
test('invTakeSlot consome do slot escolhido (pilha na mão)', () => {
  const I = loadInventory();
  I.invAdd(3, 5); I.invAdd(1, 5);
  assert.strictEqual(I.invTakeSlot(1, 2), 2);
  assert.strictEqual(I.inv.slots[1].count, 3);
  assert.strictEqual(I.invTakeSlot(5, 1), 0);        // slot vazio
});
test('save: ida e volta preserva slots e limita pilhas acima de 64', () => {
  const I = loadInventory();
  I.invAdd(1, 80); I.invAdd(106, 1);
  const saved = JSON.parse(JSON.stringify(I.invSerialize()));
  const J = loadInventory(); J.invLoad(saved);
  assert.deepStrictEqual(J.inv.slots, I.inv.slots);
  const K = loadInventory(); K.invLoad({ slots: [[1, 500]] });
  assert.strictEqual(K.inv.slots[0].count, 64);
});
test('save antigo ({order, n}) é migrado e itens desconhecidos são ignorados', () => {
  const I = loadInventory();
  I.invLoad({ order: [1, 100, 9999], n: { 1: 70, 100: 3, 9999: 5 } });
  assert.strictEqual(I.inv.n[1], 70);
  assert.strictEqual(I.inv.n[100], 3);
  assert.ok(!(9999 in I.inv.n));
});
test('invFindHotbar só procura nos 9 primeiros slots', () => {
  const I = loadInventory();
  I.invLoad({ slots: [null, [1, 2], ...new Array(30).fill(null), [3, 1]] });
  assert.strictEqual(I.invFindHotbar(1), 1);
  assert.strictEqual(I.invFindHotbar(3), -1);        // está no slot 33 (mochila)
});

// ---------- armas (weapons.js + mobs.js com mundo simulado) ----------
console.log('Armas (weapons.js)');
function loadWeapons() {
  const code = fs.readFileSync(path.join(root, 'js', 'mobs.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'js', 'weapons.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'js', 'zombies.js'), 'utf8');
  return new Function(`
    const W = new Map(); const k = (x, y, z) => x + ',' + y + ',' + z;
    const getBlock = (x, y, z) => {
      if (x < -50 || x > 300 || z < -50 || z > 300) return -1;
      const v = W.get(k(x, y, z)); if (v !== undefined) return v;
      if (y < 0) return 3;
      if (y < 10) return 3;
      if (y === 10) return 1;
      return 0;
    };
    const setBlock = (x, y, z, id) => W.set(k(x, y, z), id);
    const solid = (id) => id !== 0 && id !== 10 && !(id >= 11 && id <= 14);
    const isPlant = (id) => id >= 11 && id <= 14, isModel = () => false, isDoor = () => false;
    const MD = { usage: {}, pair: {} }, H = 128, EYE = 1.62;
    const P = { x: 100.5, y: 11, z: 100.5, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, ground: true, launch: 0 };
    let timeA = 1.2, creative = false, held = -1, selId = 0; const selTool = () => null, selItem = () => selId;
    const sounds = []; const puff = () => sounds.push(1);
    const drops = []; const spawnDrop = (id, count, x, y, z) => drops.push({ id, count, x, y, z });
    const dropOf = (id) => [id, 1];
    const WEAPONS = { 140: { k: 'rocket', cd: 0.8 }, 141: { k: 'chicken', cd: 0.07 }, 142: { k: 'hook', cd: 0.3 }, 143: { k: 'thunder', cd: 1.0 }, 144: { k: 'hole', cd: 3.0 } };
    const GUNS = { 145: { ammo: 153, mag: 15, cd: 0.17, auto: false, dmg: 5, pellets: 1, hip: 0.02, ads: 0.004, recoil: 0.03, reload: 1.3, range: 90, zoom: 1.35 },
      146: { ammo: 154, mag: 30, cd: 0.095, auto: true, dmg: 4, pellets: 1, hip: 0.035, ads: 0.008, recoil: 0.018, reload: 2.1, range: 140, zoom: 1.6 } };
    const THROWN = { 149: { k: 'grenade' }, 150: { k: 'molotov' } }, FLASHLIGHT = 151, NAMES = { 153: 'Munição de pistola' }, MATFREQ = {};
    let ready = true, touchMode = false; const startPlay = () => {};
    let locked = true, uiOpen = false, sel = 0; const updateHotbar = () => {}, renderUI = () => {}, invChanged = () => {}, toasts = [], toast = (t) => toasts.push(t);
    const inv = { slots: [null], n: {} };
    const invTake = (id, c) => { const m = Math.min(c, inv.n[id] || 0); inv.n[id] = (inv.n[id] || 0) - m; return m; };
    const invTakeSlot = (i, c) => { inv.slots[i].count -= c; if (!inv.slots[i].count) inv.slots[i] = null; };
    const spawnDebris = () => {}, isSolidRay = (b) => b > 0 && b !== 10;
    const raycast = (ox, oy, oz, dx, dy, dz, maxD) => {         // passo fino (suficiente para os testes)
      for (let t = 0; t <= maxD; t += 0.01) { const x = Math.floor(ox + dx * t), y = Math.floor(oy + dy * t), z = Math.floor(oz + dz * t), b = getBlock(x, y, z);
        if (isSolidRay(b)) return { x, y, z, t, hx: ox + dx * t, hy: oy + dy * t, hz: oz + dz * t }; }
      return null;
    };
    ${code}
    return { W, P, mobs, drops, spawnMob, updateMobs, launchMob, stepFlyingMob, explode, weaponFire, updateWeapons, WPN, getBlock, inv, toasts, weaponReload,
      HP, hurtPlayer, setTime: (v) => { timeA = v; },
      setHeld: (h, id) => { held = h; selId = id; }, setSlot: (st) => { inv.slots[0] = st; selId = st ? st.id : 0; }, setCreative: (v) => { creative = v; } };
  `)();
}
test('animal arremessado voa, quica e pousa de pé (volta a andar)', () => {
  const A = loadWeapons(); const m = A.spawnMob('pig', 100.5, 11, 100.5);
  A.launchMob(m, 6, 9, 0);
  let maxY = 0; for (let t = 0; t < 6 && m.fly; t += 0.05) { A.stepFlyingMob(m, 0.05); maxY = Math.max(maxY, m.y); }
  assert.strictEqual(m.fly, false, 'deveria ter pousado'); assert.ok(Math.abs(m.y - 11) < 0.01, 'y ' + m.y);
  assert.ok(maxY > 12 && m.x > 102, 'deveria ter voado: alturaMax ' + maxY.toFixed(1) + ' x ' + m.x.toFixed(1));
  assert.strictEqual(A.mobs.length, 1);
});
test('queda de muito alto espatifa o animal e solta o item', () => {
  const A = loadWeapons(); const m = A.spawnMob('sheep', 100.5, 45, 100.5);
  A.launchMob(m, 0, 0, 0);
  for (let t = 0; t < 5 && A.mobs.length; t += 0.05) A.stepFlyingMob(m, 0.05);
  assert.strictEqual(A.mobs.length, 0); assert.strictEqual(A.drops[0].id, 28);
});
test('explosão: cratera dentro do raio, nada fora; arremessa o animal e dá rocket jump no jogador', () => {
  const A = loadWeapons(); const m = A.spawnMob('pig', 103.5, 11, 100.5); m.hp = 999;
  const n = A.explode(100.5, 10.5, 100.5, 3.2, 12);
  assert.ok(n > 60, 'quebrou só ' + n);
  assert.strictEqual(A.getBlock(100, 10, 100), 0); assert.strictEqual(A.getBlock(100, 8, 100), 0);
  assert.strictEqual(A.getBlock(105, 10, 100), 1, 'fora do raio não quebra'); assert.strictEqual(A.getBlock(100, 5, 100), 3);
  assert.ok(m.fly && m.vy > 5 && m.vx > 5, 'o animal deveria voar para longe');
  assert.ok(A.P.vy > 15 && A.P.launch > 0, 'rocket jump: vy ' + A.P.vy.toFixed(1));
});
test('foguete voa reto, explode na parede e não atravessa', () => {
  const A = loadWeapons();
  for (let y = 11; y <= 14; y++) for (let z = 95; z <= 106; z++) A.W.set('110,' + y + ',' + z, 3);   // parede em x=110
  A.weaponFire(140, [1, 0, 0]);
  for (let t = 0; t < 2 && A.WPN.proj.length; t += 0.02) A.updateWeapons(0.02);
  assert.strictEqual(A.WPN.proj.length, 0, 'o foguete deveria ter explodido');
  assert.strictEqual(A.getBlock(110, 12, 100), 0, 'abriu buraco na parede');
  assert.strictEqual(A.getBlock(116, 12, 100), 0, 'atrás da parede é ar mesmo'); assert.strictEqual(A.getBlock(114, 10, 100), 1, 'longe do impacto o chão fica');
});
test('metralhadora de galinhas: dispara em rajada e cada galinha vira um animal de verdade', () => {
  const A = loadWeapons(); A.P.pitch = -0.3;
  for (let t = 0; t < 0.5; t += 0.02) { A.weaponFire(141, [0.9, -0.43, 0]); A.updateWeapons(0.02); }
  for (let t = 0; t < 4; t += 0.05) { A.updateWeapons(0.05); A.updateMobs(0.05); }
  assert.strictEqual(A.WPN.proj.length, 0);
  const hens = A.mobs.filter((m) => m.type === 'chicken');            // (updateMobs também faz nascer bichos aleatórios de dia)
  assert.ok(hens.length >= 5, 'galinhas: ' + hens.length); assert.ok(hens.every((m) => !m.fly && Math.abs(m.y - 11) < 0.05), 'todas pousadas no chão');
});
test('gancho: prende no bloco e puxa o jogador enquanto o botão está apertado; soltar solta', () => {
  const A = loadWeapons(); A.W.set('100,20,110', 3);
  A.setHeld(0, 142);
  const d = [0, 20.5 - 12.62, 110 - 100.5], l = Math.hypot(...d);
  A.weaponFire(142, d.map((v) => v / l));
  for (let t = 0; t < 0.3 && !A.WPN.hook; t += 0.02) A.updateWeapons(0.02);
  assert.ok(A.WPN.hook && !A.WPN.hook.mob, 'deveria ter prendido no bloco');
  A.updateWeapons(0.02);
  assert.ok(A.P.vz > 2 && A.P.vy > 1, 'deveria puxar: v ' + A.P.vy.toFixed(1) + ' ' + A.P.vz.toFixed(1));
  A.setHeld(-1, 142); A.updateWeapons(0.02);
  assert.strictEqual(A.WPN.hook, null);
});

test('pistola: um tiro por clique, acerta o animal na mira e gasta o pente', () => {
  const A = loadWeapons(); const m = A.spawnMob('sheep', 100.5, 11, 106.5); m.hp = 999; m.moving = false; m.timer = 99;
  A.setSlot({ id: 145, count: 1, dur: 15 }); A.setHeld(0, 145);
  const d = [0, 11.6 - 12.62, 6], l = Math.hypot(...d), dir = d.map((v) => v / l);
  for (let i = 0; i < 20; i++) { A.weaponFire(145, dir); A.updateWeapons(0.02); }          // botão segurado: semiautomática dispara 1 vez
  assert.strictEqual(A.inv.slots[0].dur, 14); assert.strictEqual(m.hp, 994, 'deveria levar 5 de dano');
  A.setHeld(-1, 145); A.updateWeapons(0.3); A.setHeld(0, 145); A.weaponFire(145, dir);
  assert.strictEqual(A.inv.slots[0].dur, 13, 'novo clique, novo tiro');
});
test('metralhadora: automática dispara segurando; vidro estilhaça com o tiro', () => {
  const A = loadWeapons(); A.W.set('100,12,104', 9);                                       // vidro na frente
  A.setSlot({ id: 146, count: 1, dur: 30 }); A.setHeld(0, 146);
  for (let t = 0; t < 0.5; t += 0.01) { A.weaponFire(146, [0, 0, 1]); A.updateWeapons(0.01); }
  assert.ok(A.inv.slots[0].dur <= 26, 'deveria ter disparado várias: pente ' + A.inv.slots[0].dur);
  assert.strictEqual(A.getBlock(100, 12, 104), 0, 'o vidro deveria quebrar');
});
test('recarga: leva o tempo da arma e tira a munição da mochila (sem munição avisa)', () => {
  const A = loadWeapons(); A.setSlot({ id: 145, count: 1, dur: 2 }); A.setHeld(0, 145);
  assert.strictEqual(A.weaponReload(), false); assert.ok(A.toasts.length, 'deveria avisar que falta munição');
  A.inv.n[153] = 20;
  assert.strictEqual(A.weaponReload(), true);
  A.updateWeapons(0.05); assert.strictEqual(A.inv.slots[0].dur, 2, 'ainda recarregando');
  for (let t = 0; t < 1.4; t += 0.05) A.updateWeapons(0.05);
  assert.strictEqual(A.inv.slots[0].dur, 15); assert.strictEqual(A.inv.n[153], 7);
});
test('granada: quica no chão e só explode depois do pavio (~2,8 s)', () => {
  const A = loadWeapons(); A.setSlot({ id: 149, count: 3 }); A.setHeld(0, 149);
  A.weaponFire(149, [0, -0.2, 1]);
  assert.strictEqual(A.inv.slots[0].count, 2); const g = A.WPN.proj[0]; assert.ok(g && g.k === 'grenade');
  let minY = 99; for (let t = 0; t < 2.4; t += 0.02) { A.updateWeapons(0.02); minY = Math.min(minY, g.y); }
  assert.strictEqual(A.WPN.proj.length, 1, 'não deveria ter explodido ainda'); assert.ok(minY > 10.9, 'atravessou o chão: y ' + minY.toFixed(2));
  for (let t = 0; t < 0.6; t += 0.02) A.updateWeapons(0.02);
  assert.strictEqual(A.WPN.proj.length, 0); assert.strictEqual(A.getBlock(Math.floor(g.x), 10, Math.floor(g.z)), 0, 'cratera');
});
test('zumbi: à noite persegue o jogador e bate (perde vida); no criativo não machuca', () => {
  const A = loadWeapons(); A.setTime(4.7); A.mobs.length = 0;
  const z = A.spawnMob('zombie', 108.5, 11, 100.5);
  for (let t = 0; t < 8 && A.P.hp === 20; t += 0.05) A.updateMobs(0.05);
  assert.ok(A.P.hp < 20 && A.P.hp >= 14, 'deveria ter levado dano: hp ' + A.P.hp);
  assert.ok(Math.hypot(z.x - A.P.x, z.z - A.P.z) < 2, 'deveria ter chegado perto: ' + z.x.toFixed(1));
  A.setCreative(true); const hp = A.P.hp;
  for (let t = 0; t < 3; t += 0.05) A.updateMobs(0.05);
  assert.strictEqual(A.P.hp, hp, 'criativo não perde vida');
});
test('zumbi: vive de dia (o sol não queima); fogo de molotov mata e solta pólvora', () => {
  const A = loadWeapons(); A.setTime(1.2); A.mobs.length = 0; A.P.x = 150;
  const z = A.spawnMob('zombie', 100.5, 11, 100.5);
  for (let t = 0; t < 10; t += 0.05) { A.updateMobs(0.05); A.updateWeapons(0.05); }
  assert.ok(A.mobs.includes(z) && z.hp === 20 && !(z.burn > 0), 'deveria continuar vivo no sol (hp ' + z.hp + ')');
  z.burn = 30; z.hp = 3;
  for (let t = 0; t < 5 && A.mobs.includes(z); t += 0.05) { A.updateMobs(0.05); A.updateWeapons(0.05); }
  assert.ok(!A.mobs.includes(z), 'o fogo deveria matar');
  assert.ok(A.drops.some((d) => d.id === 152), 'deveria soltar pólvora');
});
test('zumbis não entram um no outro nem no jogador: cada um ocupa o seu espaço', () => {
  const A = loadWeapons(); A.setTime(4.7); A.mobs.length = 0; A.setCreative(true);
  const zs = []; for (let i = 0; i < 6; i++) zs.push(A.spawnMob('zombie', 104.5 + i * 0.05, 11, 100.5 + (i % 2) * 0.05));
  for (let t = 0; t < 6; t += 0.05) A.updateMobs(0.05);
  let minD = 9; for (let i = 0; i < zs.length; i++) for (let j = i + 1; j < zs.length; j++) minD = Math.min(minD, Math.hypot(zs[i].x - zs[j].x, zs[i].z - zs[j].z));
  const minP = Math.min(...zs.map((z) => Math.hypot(z.x - A.P.x, z.z - A.P.z)));
  assert.ok(minD > 0.5, 'dois zumbis sobrepostos: ' + minD.toFixed(2));
  assert.ok(minP > 0.9, 'zumbi dentro do jogador: ' + minP.toFixed(2));
});
test('tiro na cabeça do zumbi dá dano dobrado', () => {
  const A = loadWeapons(); A.setTime(4.7); A.mobs.length = 0;
  const z1 = A.spawnMob('zombie', 100.5, 11, 95.5); z1.hp = 1000;
  A.setSlot({ id: 145, count: 1, dur: 15 }); A.setHeld(0, 145); A.WPN.cool = 0; A.WPN.trig = false;
  const body = 11 + 0.9 - (11 + 1.62), dB = [0, body / 5, -1]; let l = Math.hypot(...dB); A.weaponFire(145, dB.map((v) => v / l));
  const dmgBody = 1000 - z1.hp; z1.hp = 1000; A.WPN.cool = 0; A.WPN.trig = false; A.WPN.bloom = 0;
  const head = 11 + 1.7 - (11 + 1.62), dH = [0, head / 5, -1]; l = Math.hypot(...dH); A.setHeld(-1, 145); A.updateWeapons(0.01); A.setHeld(0, 145); A.weaponFire(145, dH.map((v) => v / l));
  const dmgHead = 1000 - z1.hp;
  assert.ok(dmgBody > 0 && Math.abs(dmgHead - dmgBody * 2) < 0.01, 'corpo ' + dmgBody + ' cabeça ' + dmgHead);
});
test('molotov: quebra no chão, espalha fogo que queima o animal e some', () => {
  const A = loadWeapons(); const m = A.spawnMob('pig', 100.5, 11, 105.5); m.hp = 999; m.moving = false; m.timer = 99;
  A.setSlot({ id: 150, count: 1 }); A.setHeld(0, 150);
  A.weaponFire(150, [0, -0.45, 0.89]);
  for (let t = 0; t < 1.5 && !A.WPN.fires.length; t += 0.02) A.updateWeapons(0.02);
  assert.strictEqual(A.WPN.fires.length, 1, 'deveria ter fogo'); assert.strictEqual(A.inv.slots[0], null, 'gastou a garrafa');
  for (let t = 0; t < 3; t += 0.05) A.updateWeapons(0.05);
  assert.ok(m.hp < 999, 'o porco deveria queimar');
  for (let t = 0; t < 8; t += 0.05) A.updateWeapons(0.05);
  assert.strictEqual(A.WPN.fires.length, 0, 'o fogo apaga sozinho');
});

Promise.all(pending).then(() => console.log('\n' + passed + ' testes passaram' + (process.exitCode ? ' (com falhas)' : '')));
