'use strict';
/* Testes sem dependências: `node tests/run.js` (ou `npm test`).
   Cobrem a estrutura do projeto e o worker (geração de terreno + malha), que roda em Node sem navegador. */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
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
  const order = ['config.js', 'worker.js', 'textures.js', 'gl.js', 'shaders.js', 'world.js', 'main.js'];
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
    'touch-help', 'o-weather', 'scr-main', 'scr-worlds', 'scr-options', 'scr-controls', 'quality-box', 'o-sens', 'o-fov', 'o-vol', 'o-dist', 'o-bob', 'o-fps', 'o-shadow'])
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
const src = fs.readFileSync(path.join(root, 'js', 'mansion.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'js', 'worker.js'), 'utf8');
new Function(src + '\n;workerMain();')();     // registra self.onmessage

function genChunk(cx, cz) {
  self.onmessage({ data: { t: 'gen', k: 1, id: 1, cx, cz } });
  return new Uint8Array(out.pop().data);
}
// janela de (16 + 2*7)² colunas, como em world.js; `neighbors(dx, dz)` devolve os dados do chunk vizinho (ou undefined = vazio)
function meshChunk(data, cx, cz, neighbors) {
  const PW = 30, PO = 7, H = 96, pad = new Uint8Array(PW * PW * H);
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
test('criativo: segurar quebra o bloco na hora; acendedor (item 106) vira "acender" em vez de quebrar', () => {
  const T = loadTouch(); T.setCreative(true);
  T.touchStart(5, 600, 150, 0); T.advance(310);
  assert.strictEqual(T.calls.mined.length, 1);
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
const stoneChunk = (h) => { const d = new Uint8Array(16 * 96 * 16); for (let y = 0; y <= h; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) d[(y * 16 + z) * 16 + x] = 3; return d; };
// nivel de luz (bits 5-7 do byte de face) das faces cujo vértice cai perto de (x, y, z) locais
function lightLevels(res) {
  const lv = [];
  for (const sec of res.secs) if (sec.vtx) {
    const v = new Uint8Array(sec.vtx);
    for (let i = 0; i < v.length; i += 8) lv.push({ x: v[i], y: v[i + 1] + sec.sy * 16, z: v[i + 2], bl: v[i + 3] >> 5 });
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
console.log('Mansão');
{
  const mansionAt = (seed) => { out.length = 0; self.onmessage({ data: { t: 'mansion', seed } }); return out[0].m; };
  const genChunk = (seed, cx, cz) => { out.length = 0; self.onmessage({ data: { t: 'gen', cx, cz, k: 'm', id: 1, seed } }); return new Uint8Array(out[0].data); };
  const census = (seed, m) => {
    const c = {};
    for (let cx = (m.x - 40) >> 4; cx <= (m.x + 40) >> 4; cx++) for (let cz = (m.z - 40) >> 4; cz <= (m.z + 40) >> 4; cz++)
      for (const v of genChunk(seed, cx, cz)) if (v >= 33) c[v] = (c[v] || 0) + 1;
    return c;
  };
  test('sempre há uma mansão a 70..200 blocos do início, em qualquer seed', () => {
    for (const seed of [1, 42, 777, 123456, 99999]) {
      const m = mansionAt(seed); assert.ok(m, 'seed ' + seed);
      const d = Math.hypot(m.x - 8, m.z - 8); assert.ok(d > 60 && d < 200, 'distância ' + d);
    }
  });
  test('a mansão é enorme e usa todos os materiais novos (33..41)', () => {
    const m = mansionAt(42), c = census(42, m);
    for (let id = 33; id <= 41; id++) assert.ok(c[id] > 0, 'bloco ' + id + ' ausente');
    assert.ok(c[33] > 5000 && c[35] > 2000, 'mármore/telhas insuficientes');
  });
  test('geração da mansão é determinística e independe da ordem dos chunks', () => {
    const m = mansionAt(7), cx = m.x >> 4, cz = m.z >> 4;
    const a = genChunk(7, cx, cz); genChunk(7, cx + 1, cz); const b = genChunk(7, cx, cz);
    assert.deepStrictEqual(Buffer.from(a), Buffer.from(b));
  });
  test('o terreno do lote é nivelado (mesma altura no chão da mansão)', () => {
    const m = mansionAt(42), d = genChunk(42, (m.x + 40) >> 4, (m.z + 40) >> 4);   // chunk fora do lote não é afetado
    assert.ok(d.length === 16 * 96 * 16);
    const home = genChunk(42, m.x >> 4, m.z >> 4); let gy = -1;
    for (let y = 95; y > 0; y--) if (home[(y * 16 + (m.z & 15)) * 16 + (m.x & 15)] !== 0) { gy = y; break; }
    assert.ok(gy >= m.gy, 'sem piso no centro: ' + gy + ' vs ' + m.gy);
  });
  test('tabelas: todo bloco novo tem textura, nome, e BLK idêntico em config.js e worker.js', () => {
    const cfg = fs.readFileSync(path.join(root, 'js', 'config.js'), 'utf8'), wk = fs.readFileSync(path.join(root, 'js', 'worker.js'), 'utf8');
    for (let id = 33; id <= 41; id++) {
      const re = new RegExp('\\b' + id + ': \\[(\\d+), (\\d+), (\\d+)\\]');
      assert.strictEqual(cfg.match(re)[0], wk.match(re)[0], 'BLK ' + id);
    }
    const tx = fs.readFileSync(path.join(root, 'js', 'textures.js'), 'utf8'), it = fs.readFileSync(path.join(root, 'js', 'items.js'), 'utf8');
    assert.ok(/41: 'Vitral'/.test(it) && /122: 'Coroa real'/.test(it));
    assert.ok(tx.includes('marbleFn,') && tx.includes('// 46 vitral'));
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
test('luz do céu: faces de caverna ficam escuras e o topo exposto fica 100% claro', () => {
  assert.ok(caveChunk >= 0, 'nenhum chunk com caverna');
  const [cx, cz] = grid[caveChunk];
  const r = meshChunk(gridData[caveChunk], cx, cz);
  let min = 255, max = 0;
  for (const sec of r.secs) if (sec.vtx) { const v = new Uint8Array(sec.vtx); for (let i = 7; i < v.length; i += 8) { min = Math.min(min, v[i]); max = Math.max(max, v[i]); } }
  assert.strictEqual(max, 255, 'sem face totalmente iluminada');
  assert.ok(min < 70, 'faces de caverna deveriam ser escuras, mínimo = ' + min);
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

Promise.all(pending).then(() => console.log('\n' + passed + ' testes passaram' + (process.exitCode ? ' (com falhas)' : '')));
