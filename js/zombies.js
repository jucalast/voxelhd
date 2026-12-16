'use strict';
/* zombies.js — zumbis da noite e a vida do jogador.
   Zumbi: skin pixelada no esqueleto do personagem (cabeça 8×8, corpo 8×12×4, braços e pernas 4×12×4; 1 px = 1,8 m / 32):
   pele podre verde-oliva com hematomas e sangue, órbitas escuras com olhos brancos que brilham no escuro, boca aberta ensanguentada,
   camisa clara encardida e rasgada (furos mostram a pele), mangas curtas esfarrapadas, calça escura com o joelho rasgado.
   Nasce à noite longe da luz, anda arrastando com os braços esticados, persegue o jogador e bate; pega fogo no sol (céu aberto),
   a água apaga. Morre com qualquer arma; tiro na cabeça dá dano dobrado (weapons.js). Solta pólvora e às vezes munição.
   A luz do zumbi é calculada por zumbi: ambiente + luz de bloco da célula (lanternas, fogo) + facho da lanterna tática + clarões. */

/* ---------- tipo (física, colisão e tiros usam MOB_TYPES; o desenho é o daqui) ---------- */
MOB_TYPES.zombie = { hp: 20, hw: 0.3, h: 1.85, speed: 1.15, drop: [152, 1, 2], skin: true, parts: [[0, 0.9, 0, 0.6, 1.8, 0.3, lin([120, 24, 16]), 0]] };
const Z_MAX = 8, Z_DAY = 4, Z_SIGHT = 30;                                     // até 8 à noite, 4 de dia
let zSpawnT = 3;

/* ---------- vida do jogador ---------- */
const HP = { max: 20, regenT: 0, hurtT: 0, dead: false, spawn: null, fireT: 0, shown: -1, el: null, vig: null, deathEl: null };
P.hp = 20;
function hurtPlayer(d, fx, fz, why) {
  if (creative || HP.dead || !ready || d <= 0) return false;
  P.hp = Math.max(0, P.hp - d); HP.regenT = 7; HP.hurtT = 0.45;
  if (fx !== undefined && typeof pushPlayer === 'function') { const ax = P.x - fx, az = P.z - fz, l = Math.hypot(ax, az) || 1; pushPlayer(ax / l * 6, 4.5, az / l * 6, 0.2); }
  puff(220, 0.16, 0.7, 1.2); puff(900, 0.06, 0.25, 2);
  if (P.hp <= 0) playerDie(why || 'Você morreu');
  return true;
}
function playerDie(why) {
  HP.dead = true; hpEls();
  HP.deathEl.querySelector('p').textContent = why;
  HP.deathEl.style.display = 'flex';
  WPN.adsHeld = false; held = -1;
  if (document.pointerLockElement) document.exitPointerLock();
  if (touchMode) locked = false;
}
function playerRespawn() {
  const s = HP.spawn || { x: P.x, y: P.y, z: P.z };
  P.x = s.x; P.y = s.y; P.z = s.z; P.vx = P.vy = P.vz = 0; P.launch = 0;
  P.hp = HP.max; HP.dead = false; HP.hurtT = 0; HP.deathEl.style.display = 'none';
  for (let i = mobs.length - 1; i >= 0; i--) if (mobs[i].type === 'zombie' && Math.hypot(mobs[i].x - P.x, mobs[i].z - P.z) < 24) mobs.splice(i, 1);   // renasce em paz
  startPlay(touchMode);
}
// corações em pixel art (canvas → data URL): cheio, metade, vazio
const HEART = ['.XX.XX.', 'XrrXrrX', 'XrwrrrX', 'XrrrrrX', '.XrrrX.', '..XrX..', '...X...'];
function heartURL(kind) {
  const c = document.createElement('canvas'); c.width = 7; c.height = 7; const g = c.getContext('2d');
  HEART.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    let col = ch === 'X' ? '#1a0606' : ch === 'w' ? '#ffb4b4' : '#d8261e';
    if (ch !== 'X' && (kind === 'empty' || (kind === 'half' && x > 3))) col = '#3a2222';
    g.fillStyle = col; g.fillRect(x, y, 1, 1);
  }));
  return c.toDataURL();
}
function hpEls() {
  if (HP.el) return;
  const css = document.createElement('style');
  css.textContent = `#hearts{position:fixed;left:50%;bottom:76px;transform:translateX(-50%) translateX(-88px);display:flex;gap:2px;pointer-events:none;z-index:5}
#hearts img{width:16px;height:16px;image-rendering:pixelated}
#hearts.low img{animation:hbeat .6s infinite}
@keyframes hbeat{50%{transform:translateY(-2px)}}
#hurtvig{position:fixed;inset:0;pointer-events:none;z-index:4;background:radial-gradient(ellipse at center,transparent 45%,rgba(160,0,0,.75) 100%);opacity:0}
#death{position:fixed;inset:0;z-index:9999;display:none;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:rgba(90,0,0,.55);font-family:inherit;color:#fff;text-shadow:2px 2px 0 #000}
#death h1{font-size:42px;margin:0}#death p{margin:0;font-size:16px}
#death button{font:inherit;font-size:18px;padding:10px 28px;background:#5a5a5a;color:#fff;border:2px solid #111;cursor:pointer}
#death button:hover{background:#6e8a4a}`;
  document.head.append(css);
  HP.el = document.createElement('div'); HP.el.id = 'hearts'; document.body.append(HP.el);
  HP.vig = document.createElement('div'); HP.vig.id = 'hurtvig'; document.body.append(HP.vig);
  HP.deathEl = document.createElement('div'); HP.deathEl.id = 'death';
  HP.deathEl.innerHTML = '<h1>Você morreu!</h1><p></p><button>Renascer</button>';
  HP.deathEl.addEventListener('click', (e) => e.stopPropagation());
  HP.deathEl.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); playerRespawn(); });
  document.body.append(HP.deathEl);
  HP.img = { full: heartURL('full'), half: heartURL('half'), empty: heartURL('empty') };
}
function updatePlayerHealth(dt) {
  hpEls();
  if (!HP.spawn && ready) HP.spawn = { x: P.x, y: P.y + 0.5, z: P.z };
  if (creative) P.hp = HP.max;
  HP.hurtT = Math.max(0, HP.hurtT - dt);
  if (!HP.dead) {
    HP.regenT -= dt;
    if (HP.regenT <= 0 && P.hp < HP.max) { P.hp = Math.min(HP.max, P.hp + 1); HP.regenT = 3; }    // regenera devagar sem levar dano
    HP.fireT -= dt;                                                                               // pisando no fogo do molotov
    if (HP.fireT <= 0) for (const f of WPN.fires) if (Math.hypot(P.x - f.x, P.z - f.z) < f.r && Math.abs(P.y - f.y) < 1.5 && f.t < f.life - 1) { hurtPlayer(1, undefined, undefined, 'Queimado no fogo'); HP.fireT = 0.5; break; }
    if (P.y < -20) hurtPlayer(99, undefined, undefined, 'Caiu no vazio');
  }
  const show = !creative && locked;
  HP.el.style.display = show ? 'flex' : 'none';
  const key = Math.ceil(P.hp);
  if (show && key !== HP.shown) {
    HP.shown = key; HP.el.innerHTML = '';
    for (let i = 0; i < HP.max / 2; i++) { const im = document.createElement('img'); im.src = key >= (i + 1) * 2 ? HP.img.full : key === i * 2 + 1 ? HP.img.half : HP.img.empty; HP.el.append(im); }
    HP.el.classList.toggle('low', key <= 6);
  }
  HP.vig.style.opacity = creative ? 0 : Math.min(1, HP.hurtT * 2 + (P.hp <= 6 ? 0.25 + 0.15 * Math.sin(performance.now() / 160) : 0));
}

/* ---------- comportamento ---------- */
function zSkyOpen(m) {                                             // nada sólido nem folha até o céu
  for (let y = Math.floor(m.y + 2); y < 128; y++) { const b = getBlock(Math.floor(m.x), y, Math.floor(m.z)); if (b === -1) return false; if (b !== 0 && !isPlant(b) && b !== 10) return false; }
  return true;
}
function zGroan(m, hurt) {
  const d = Math.hypot(m.x - P.x, m.y - P.y, m.z - P.z), v = Math.max(0, 1 - d / 26);
  if (v <= 0 || typeof wTone !== 'function') return;
  const f = hurt ? 150 : 85 + Math.random() * 30;
  wTone(f, f * 0.6, hurt ? 0.35 : 0.9 + Math.random() * 0.5, 0.05 * v, 'sawtooth');
  wTone(f * 1.5, f * 0.8, hurt ? 0.3 : 0.8, 0.025 * v, 'square');
  puff(300, 0.5, 0.18 * v, 0.7);
}
function stepZombie(m, dt) {
  const t = MOB_TYPES.zombie;
  m.panic = 0;
  m.atkT = (m.atkT || 0) - dt; m.swing = Math.max(0, (m.swing || 0) - dt);
  m.groanT = (m.groanT === undefined ? 2 + Math.random() * 6 : m.groanT) - dt;
  if (m.groanT <= 0) { zGroan(m, false); m.groanT = 4 + Math.random() * 7; }
  if (m.hurtT > 0.28 && !m.yelled) { zGroan(m, true); m.yelled = true; } else if (m.hurtT <= 0) m.yelled = false;
  const dx = P.x - m.x, dz = P.z - m.z, dist = Math.hypot(dx, dz), dy = P.y - m.y;
  m.chase = !HP.dead && dist < Z_SIGHT && Math.abs(dy) < 10;
  if (m.chase) {
    m.dirx = dx / (dist || 1); m.dirz = dz / (dist || 1); m.moving = dist > 0.8; m.timer = 1;
    m.spd = t.speed * (dist < 7 ? 1.45 : 1);                        // perto, avança mais rápido
    if (!m.moving) m.yaw = Math.atan2(m.dirx, m.dirz);
    if (dist < 1.3 && dy > -1.4 && dy < 1.9 && m.atkT <= 0) { m.atkT = 1.1; m.swing = 0.4; hurtPlayer(3, m.x, m.z, 'Um zumbi te pegou'); }
  }
  // o sol não queima: vivem de dia também (só fogo de verdade — molotov, explosão — os queima)
}
const Z_CITY = 14;
// zonas do mundo onde os zumbis são muitos (world.zones, ex.: a Cidade Abandonada do Chalé na Neve)
function zInCity() {
  const zs = typeof currentWorld !== 'undefined' && currentWorld && currentWorld.zones;
  if (!zs) return false;
  for (const q of zs) if (P.x >= q.x0 && P.x <= q.x1 && P.z >= q.z0 && P.z <= q.z1) return true;
  return false;
}
function trySpawnZombies(dt) {
  zSpawnT -= dt;
  if (zSpawnT > 0) return;
  zSpawnT = 3 + Math.random() * 4;
  let n = 0; for (const m of mobs) if (m.type === 'zombie') n++;
  const day = Math.sin(timeA) > -0.05, city = zInCity();
  if (n >= (city ? Z_CITY : day ? Z_DAY : Z_MAX) || HP.dead) return;
  if (city) zSpawnT = 1.5 + Math.random() * 2;                                     // cidade abandonada: infestada, de dia e de noite
  else if (day) zSpawnT += 4 + Math.random() * 6;                                  // de dia aparecem bem menos
  for (let tries = 0; tries < 6; tries++) {
    const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 22;
    const x = Math.floor(P.x + Math.sin(a) * r), z = Math.floor(P.z + Math.cos(a) * r);
    let y = -1;
    for (let yy = Math.min(120, Math.floor(P.y) + (city ? 3 : 24)); yy > Math.floor(P.y) - 24 && yy > 1; yy--) {   // na cidade: no nível do jogador (ruas e andares), não em cima dos telhados
      const b = getBlock(x, yy, z);
      if (b === -1) break;
      if (b === 0 || isPlant(b)) continue;
      if (b === 10 || b === 6 || !solid(b)) break;                                   // água e copa de árvore não
      if (getBlock(x, yy + 1, z) === 0 || isPlant(getBlock(x, yy + 1, z))) if (getBlock(x, yy + 2, z) === 0) y = yy + 1;
      break;
    }
    if (y < 0) continue;
    if (typeof rainLightAt === 'function' && rainLightAt(x + 0.5, y + 0.5, z + 0.5) > 0.3) continue;   // não nasce perto de lanterna/fogo
    const g = Math.random() < 0.3 ? 2 : 1;
    for (let i = 0; i < g; i++) { const m = spawnMob('zombie', x + 0.5 + (i ? 0.9 : 0), y, z + 0.5); if (m) { m.age = 0; m.style = zPickStyle(); } }
    return;
  }
}

/* ---------- skin pintada pixel a pixel, em resolução dobrada (rosto 16×16, corpo 16×24×8, braços e pernas 8×24×8) ----------
   Referência: zumbi de pele cáqui/oliva manchada em placas (não ruído pixel a pixel), órbitas fundas escuras com olhos brancos
   rasgados, boca escura aberta com sangue escorrendo no queixo, um lado da cabeça ensanguentado; camisa bege encardida com mancha
   de sangue no peito e barra esfarrapada; braços nus com as mãos vermelhas de sangue; calça azul-marinho gasta com um rasgo na coxa. */
const ZR = 2;                                                       // texels por pixel do esqueleto
// cores comuns a todos os estilos
const ZC = { blood: ['#2e0e0a', '#461510', '#5e1c14', '#76281b'], sock: ['#14120c', '#211e14', '#2e2a1c'], mouth: '#150605', bone: ['#a89e86', '#c4baa2', '#d8d0bc'], meat: ['#5a1a14', '#7a2a22', '#8e3428'], teeth: '#cbbf9e' };
/* estilos de zumbi:
   m — homem: pele pálida se decompondo, camisa bege encardida, calça jeans clara (o primeiro)
   f — mulher: cabelo comprido escuro embaraçado com sangue (caixas com relevo), blusa vinho rasgada, saia escura esfarrapada,
       pernas nuas com feridas, sapatilha vermelho-escura, lábios escuros
   d — podre ("acabado"): crânio aberto com o cérebro para fora (caixa com relevo das dobras), um olho vazado, bochecha rasgada
       mostrando os dentes, costelas expostas no peito, osso do antebraço aparecendo, farrapos verde-musgo, calça marrom toda rasgada */
const ZV = {
  m: { name: 'Zumbi', skin: ['#6b5850', '#86706a', '#9e877c', '#b29a8b', '#c3ab9a', '#d2bcac'], rot: ['#5c4a58', '#6e5c68', '#7a7058', '#8a7f5e'], rotT: 0.74,
    shirt: ['#6e6a5a', '#8a8572', '#a29c86', '#b5ae98', '#c6bfa9'], pants: ['#46597c', '#566b90', '#667ea4', '#7a92b8'], shoe: ['#1a1613', '#2a2420'] },
  f: { name: 'Zumbi (mulher)', skin: ['#74605a', '#8e766e', '#a68c82', '#ba9f94', '#caafa4', '#d8c2b6'], rot: ['#5c4a58', '#6e5c68', '#7a7058', '#8a7f5e'], rotT: 0.78,
    shirt: ['#5e2832', '#78343e', '#90424a', '#a65058', '#b86266'], pants: ['#34323e', '#43414e', '#53515f', '#646272'], shoe: ['#5a1c22', '#76262c'], hair: ['#2a1c12', '#3c2818', '#503622', '#66462e'] },
  d: { name: 'Zumbi podre (cérebro de fora)', skin: ['#685c60', '#7e7074', '#948488', '#a8989a', '#b8aaaa', '#c8bcba'], rot: ['#56485e', '#685a72', '#76724e', '#888258'], rotT: 0.6,
    shirt: ['#3c4636', '#4b5644', '#5a6652', '#6a7660', '#7a866e'], pants: ['#54483a', '#645846', '#756852', '#867860'], shoe: ['#2c2620', '#3c342c'] }
};
const Z_STYLES = ['m', 'f', 'd'], Z_STYLE_W = [0.45, 0.3, 0.25];
const zPickStyle = () => { let r = Math.random(); for (let i = 0; i < Z_STYLES.length; i++) { r -= Z_STYLE_W[i]; if (r <= 0) return Z_STYLES[i]; } return 'm'; };
const ZSH = { front: 1, back: 1, right: 1, left: 1, top: 1, bottom: 1 };   // sem sombra pintada: o relevo é iluminado de verdade (shader)
// ruído de valor suave (placas), 0..1
function zNoise(x, y, sc, s) {
  const fx = x / sc, fy = y / sc, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
  const h = (a, b) => avHash(a, b, s), sm = (t) => t * t * (3 - 2 * t);
  const a = h(ix, iy) + (h(ix + 1, iy) - h(ix, iy)) * sm(tx), b = h(ix, iy + 1) + (h(ix + 1, iy + 1) - h(ix, iy + 1)) * sm(tx);
  return a + (b - a) * sm(ty);
}
const zTone = (pal, v) => pal[Math.max(0, Math.min(pal.length - 1, Math.floor(v * pal.length)))];
// cérebro: dobras (giros saltados, sulcos fundos), rosa-acinzentado com sangue
function zBrain(x, y, s) {
  const w = Math.sin(x * 0.95 + zNoise(x, y, 3, s) * 6.5) * Math.cos(y * 0.8 + zNoise(x, y, 4, s + 1) * 5.5);
  if (Math.abs(w) < 0.22) return ['#4e2232', 0.14];                                       // sulco
  const v = zNoise(x, y, 2.5, s + 2) * 0.7 + avHash(x, y, s + 3) * 0.3;
  if (zNoise(x, y, 3, s + 4) > 0.78) return [ZC.blood[2 + (avHash(x, y, s + 5) > 0.5 ? 1 : 0)], 0.36];
  return [zTone(['#8a5560', '#a06a72', '#b8848a', '#c99aa0'], v), Math.abs(w) > 0.6 ? 0.5 : 0.38];
}
function zPaint(v) {
  v = v || 'm';
  const S = ZV[v], F_ = v === 'f', D_ = v === 'd';
  const cv = document.createElement('canvas'); cv.width = AV_TW * ZR; cv.height = AV_TH * ZR;
  const g = cv.getContext('2d');
  const lc = (c, k) => Math.round(Math.pow(c / 255, 2.2) * k * 255);           // sRGB -> linear (o shader do jogo não converte)
  const put = (x, y, hex, k) => { const n = parseInt(hex.slice(1), 16); g.fillStyle = `rgb(${lc(n >> 16, k)},${lc((n >> 8) & 255, k)},${lc(n & 255, k)})`; g.fillRect(x, y, 1, 1); };
  // fn(face, x, y, w, h, gx, gy) -> cor | [cor, altura] | null. Altura em px do esqueleto, 0 (fundo) a ZD (casca); sem altura vale a padrão da peça.
  const HM = new Float32Array(cv.width * cv.height).fill(-1), HDEF = { head: 0.38, body: 0.5, armR: 0.38, armL: 0.38, legR: 0.3, legL: 0.3 };
  const setPx = (x, y, c, def) => { const arr = Array.isArray(c); put(x, y, arr ? c[0] : c, 1); HM[y * cv.width + x] = arr ? c[1] : def; };
  const paint = (key, fn) => { const F = avFaces(...AV_UV[key].map((q) => q * ZR)); for (const f in F) { const [x0, y0, w, h] = F[f]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(f, x, y, w, h, x0 + x, y0 + y); if (c) setPx(x0 + x, y0 + y, c, HDEF[key] !== undefined ? HDEF[key] : 0.38); } } };
  const tile = (i, fn) => { const [tx, ty] = AV_TILE(i); for (let y = 0; y < 8 * ZR; y++) for (let x = 0; x < 8 * ZR; x++) { const c = fn(x, y); if (c) setPx(tx * ZR + x, ty * ZR + y, c, 0.38); } };
  cv.hm = { w: cv.width, h: cv.height, a: HM };
  // pele: placas grandes + manchas médias + grão fino; sangue onde passa do limiar; manchas de decomposição
  const flesh = (gx, gy, s, blood) => {
    const q = zNoise(gx, gy, 5, s) * 0.55 + zNoise(gx, gy, 2.2, s + 9) * 0.3 + avHash(gx, gy, s + 3) * 0.15;
    if (blood > 0) { const b = blood + zNoise(gx, gy, 2.5, s + 21) * 0.5 - 0.5; if (b > 0.18) return zTone(ZC.blood, Math.min(0.99, (b - 0.18) * 1.6 + avHash(gx, gy, s + 4) * 0.3)); }
    const rot = zNoise(gx, gy, 3.2, s + 50);
    if (rot > S.rotT) return zTone(S.rot, Math.min(0.99, (rot - S.rotT) * 2.6 + avHash(gx, gy, s + 51) * 0.3));
    return zTone(S.skin, q * 1.05 - 0.05);
  };
  const isBlood = (c) => ZC.blood.includes(c);
  // ---- cabeça (rosto 16×16; coluna 0 = esquerda de quem olha) ----
  paint('head', (f, x, y, w, h, gx, gy) => {
    if (D_ && f === 'top') return (x <= 1 || x >= 14 || y <= 1 || y >= 14) ? [zTone(ZC.bone, avHash(x, y, 70)), 0.5] : zBrain(x, y, 71);   // crânio aberto: borda de osso, cérebro
    if (f === 'front') {
      const eyeL = x >= 2 && x <= 5, eyeR = x >= 10 && x <= 13;
      if (D_ && eyeL && y >= 6 && y <= 9) return [ZC.sock[0], 0.02];                // olho vazado: buraco fundo, sem brilho
      if ((eyeL || eyeR) && (y === 7 || y === 8)) return ['#ece6d2', 0.06];         // olho: retângulo branco 4×2, no fundo (a malha acesa fica ali)
      const sockL = x >= 1 && x <= 6, sockR = x >= 9 && x <= 14;
      if ((sockL || sockR) && y >= 6 && y <= 9) return [ZC.sock[0], 0.14];
      if ((sockL || sockR) && y === 10) return [ZC.sock[1], 0.26];
      if (F_ && y <= 3) return [zTone(S.hair, avHash(x, y, 91)), 0.38];              // testa da mulher: raiz do cabelo (a franja é uma caixa por cima)
      if (D_ && y <= 1 && x >= 3 && x <= 12) return [zTone(ZC.bone, avHash(x, y, 72)), 0.5];   // borda do crânio quebrado
      if (y === 5 && x >= 0 && x <= 15 && !(x === 7 || x === 8)) return [zTone(S.skin, 0.02 + avHash(x, y, 6) * 0.15), F_ ? 0.42 : 0.5];
      if ((x === 7 || x === 8) && y >= 5 && y <= 8) return [S.skin[0], 0.3];
      if ((x === 7 || x === 8) && y >= 9 && y <= 10) return S.skin[1];
      if (D_ && x >= 11 && x <= 14 && y >= 10 && y <= 13) {                          // bochecha rasgada: dentes à mostra
        if (y === 11 || y === 12) return x % 2 ? [ZC.teeth, 0.3] : [ZC.mouth, 0.1];
        return [ZC.meat[avHash(x, y, 73) > 0.5 ? 1 : 0], 0.2];
      }
      const MOUTH = F_ ? ['', '', '', '', '', '', '', '', '', '', '', '', '......xmmmx.....', '.......xxx......', '']
        : D_ ? ['', '', '', '', '', '', '', '', '', '', '', '....xtmtmtmx....', '....mmmmmmmm....', '.....xtmtmx.....', '......xmmx......']
          : ['', '', '', '', '', '', '', '', '', '', '', '', '.....xmmmmmx....', '......mmmmmx....', '.......xmx......'];
      const mk = (MOUTH[y] || '')[x];
      if (mk === 'm') return [avHash(x, y, 8) > 0.8 ? ZC.blood[0] : ZC.mouth, 0.04];
      if (mk === 't') return [ZC.teeth, 0.2];
      if (mk === 'x') return [F_ ? '#3a0a10' : ZC.blood[avHash(x, y, 7) > 0.5 ? 1 : 0], 0.2];
      const drip = (x === 5 || x === 6 || x === 10) && y >= 14 && avHash(x, 0, 9) > 0.2;
      if (drip) return ZC.blood[y === 15 ? 1 : 2];
      const bl = Math.max(0, (x - 11) / 6) * (y < 8 ? 1 : 0.5) + (y >= 10 && x >= 3 && x <= 12 ? 0.35 : 0);
      return flesh(gx, gy, 11, F_ ? bl * 0.6 : bl);
    }
    if (f === 'right') { const c = flesh(gx, gy, 12, 0.25 + zNoise(gx, gy, 4, 13) * 0.5); return isBlood(c) && zNoise(gx, gy, 1.6, 15) > 0.55 ? [c, 0.2] : c; }
    if (f === 'bottom') return S.skin[1];
    return flesh(gx, gy, 14, f === 'top' ? 0.18 : 0.05);
  });
  paint('hat', () => null);
  // ---- tronco (16×24×8) ----
  const shirt = (f, x, y, w, h, gx, gy) => {
    if (f === 'bottom') return S.pants[1];
    if (f === 'top') return x >= w / 2 - 3 && x < w / 2 + 3 && y >= 2 && y <= 5 ? flesh(gx, gy, 31, 0) : S.shirt[2];
    if (D_ && f === 'front' && x >= 3 && x <= 12 && y >= 5 && y <= 15) {              // peito aberto: costelas
      const edge = x === 3 || x === 12 || y === 5 || y === 15;
      if (edge) return [ZC.meat[avHash(x, y, 74) > 0.5 ? 2 : 1], 0.3];
      if ((y - 6) % 3 === 0 && x !== 7 && x !== 8) return [zTone(ZC.bone, 0.3 + avHash(x, y, 75) * 0.7), 0.42];   // costela
      if (x === 7 || x === 8) return [zTone(ZC.bone, 0.5), 0.4];                    // esterno
      return [avHash(x, y, 76) > 0.6 ? ZC.meat[0] : '#2a0806', 0.06];               // fundo escuro da caixa torácica
    }
    if (D_ && zNoise(gx, gy, 2.2, 77) < 0.42) return [flesh(gx, gy, 78, 0.12), 0.3];   // farrapos: pele aparecendo em toda parte
    const hem = h - 1 - Math.floor(zNoise(x + (f === 'back' ? 40 : 0), 0, 1.6, 33) * 4);
    if (y > hem) return [y >= h - 1 ? S.pants[1] : flesh(gx, gy, 32, 0.1), 0.3];
    const neck = F_ ? (f === 'front' && y <= 4 - Math.abs(x - 7.5) * 0.35 && x >= 2 && x <= 13) : (f === 'front' && y <= 3 - Math.abs(x - 7.5) * 0.6 && x >= 4 && x <= 11);
    if (neck) return [flesh(gx, gy, 34, 0.15), 0.34];                               // decote (blusa) / gola em V
    const hole = (f === 'front' && Math.hypot((x - 11) / 1.6, (y - 14) / 1.3) < 1 + (avHash(x, y, 39) - 0.5) * 0.6) || (f === 'back' && Math.hypot((x - 4) / 1.4, (y - 9) / 1.8) < 1) || (f === 'left' && Math.hypot((x - 3.5) / 1.2, (y - 16) / 1.2) < 1);
    if (hole) { const edge = avHash(x, y, 40) > 0.6; return edge ? [S.shirt[0], 0.4] : [zTone(ZC.blood, avHash(x, y, 41) * 0.5), 0.16]; }
    let q = zNoise(gx, gy, 3.5, 35) * 0.6 + avHash(gx, gy, 36) * 0.25 + 0.15;
    if (y > h - 6) q -= 0.25;
    let bl = 0;
    if (f === 'front') bl = Math.max(0, 1 - Math.hypot((x - 5) / 4.5, (y - 8) / 6)) * (F_ ? 0.9 : 1.3) + (x <= 2 && y > 10 ? 0.4 : 0);
    if (f === 'right') bl = Math.max(0, (y - 6) / 18);
    if (bl > 0) { const b = bl + zNoise(gx, gy, 2, 37) * 0.6 - 0.45; if (b > 0.15) return zTone(ZC.blood, Math.min(0.99, b + avHash(gx, gy, 38) * 0.25)); }
    return zTone(S.shirt, q);
  };
  paint('body', shirt); paint('jacket', () => null);
  // ---- braços nus (manga curta); no podre o antebraço esquerdo mostra o osso ----
  const arm = (side) => (f, x, y, w, h, gx, gy) => {
    if (f === 'top') return S.shirt[2];
    if (f !== 'bottom' && y < 4 - (avHash(x, side, 41) > 0.5 ? 1 : 0)) return [zTone(S.shirt, 0.4 + avHash(gx, gy, 42) * 0.5), 0.5];
    if (D_ && side && (f === 'front' || f === 'right') && y >= 11 && y <= 19) {
      if (x >= 3 && x <= 4) return [zTone(ZC.bone, 0.4 + avHash(x, y, 79) * 0.6), 0.44];   // osso do antebraço
      return [ZC.meat[avHash(x, y, 80) > 0.5 ? 1 : 2], 0.22];                       // músculo exposto
    }
    const hand = y >= h - 6 || f === 'bottom', bl = hand ? 0.52 : y > h * 0.5 ? (y - h * 0.5) / h * 0.8 : 0.03;
    const c = flesh(gx, gy, 43 + side, bl + (side && f === 'front' && y > 8 && y < 13 ? 0.3 : 0));
    return !hand && isBlood(c) ? [c, 0.22] : c;
  };
  paint('armR', arm(0)); paint('armL', arm(1)); paint('sleeveR', () => null); paint('sleeveL', () => null);
  // ---- pernas: calça (homem, podre) ou pernas nuas com sapatilha (mulher; a saia é uma caixa por cima) ----
  const leg = (torn) => (f, x, y, w, h, gx, gy) => {
    if (F_) {
      if (y >= h - 3 || f === 'bottom') return [S.shoe[y === h - 1 || f === 'bottom' ? 0 : 1], 0.36];
      const c = flesh(gx, gy, 56 + (torn ? 1 : 0), f === 'front' && y > 9 && y < 14 ? 0.55 : 0.08);   // joelho ralado
      return isBlood(c) ? [c, 0.2] : c;
    }
    if (f === 'top') return S.pants[1];
    if (y >= h - 3 || f === 'bottom') return [S.shoe[y === h - 1 || f === 'bottom' ? 0 : 1], 0.36];
    const rip = torn ? Math.hypot((x - 3.5) / 2.6, (y - 7) / 3) : Math.hypot((x - 4) / 1.8, (y - 12) / 1.5);
    const rip2 = D_ ? Math.hypot((x - (torn ? 2 : 5)) / 2, (y - (torn ? 15 : 4)) / 2.4) : 9;   // podre: mais rasgos
    if ((f === 'front' || (D_ && f === 'right')) && Math.min(rip, rip2) < 1 + (avHash(x, y, 51) - 0.5) * 0.5) return Math.min(rip, rip2) > 0.8 ? [S.pants[3], 0.26] : [flesh(gx, gy, 52, 0.3), 0.12];
    const q = zNoise(gx, gy, 3, 53) * 0.6 + avHash(gx, gy, 54) * 0.3 + (y < 3 ? 0.1 : 0);
    const bl = zNoise(gx, gy, 2.5, 55) + (torn ? 0.1 : 0);
    if (bl > 0.78) return zTone(ZC.blood, (bl - 0.78) * 4);
    return zTone(S.pants, q);
  };
  paint('legR', leg(true)); paint('legL', leg(false)); paint('pantsR', () => null); paint('pantsL', () => null);
  // ---- ladrilhos das peças 3D ----
  const [ex, ey] = AV_TILE(0); g.fillStyle = '#ffffff'; g.fillRect(ex * ZR, ey * ZR, 8 * ZR, 8 * ZR);   // 0: olhos (branco puro, malha que brilha)
  if (F_) {
    tile(1, (x, y) => {                                                              // 1: saia escura com a barra esfarrapada
      if (y >= 12 + Math.floor(zNoise(x, 0, 1.4, 81) * 4)) return null;
      if (zNoise(x, y, 2, 82) > 0.8) return [zTone(ZC.blood, avHash(x, y, 83)), 0.3];
      return [zTone(S.pants, zNoise(x, y, 2.5, 84) * 0.7 + avHash(x, y, 85) * 0.3), 0.3 + (x % 4 === 0 ? -0.12 : 0)];   // pregas
    });
    tile(3, (x, y) => {                                                              // 3: cabelo em mechas verticais embaraçadas
      const st = zNoise(x * 3, y * 0.4, 2.2, 86);
      if (zNoise(x, y, 3, 87) > 0.82) return [ZC.blood[1 + (avHash(x, y, 88) > 0.5 ? 1 : 0)], 0.42];   // grumos de sangue
      return [zTone(S.hair, st * 0.8 + avHash(x, y, 89) * 0.2), st > 0.5 ? 0.46 : 0.24];
    });
  }
  if (D_) tile(2, (x, y) => zBrain(x, y, 90));                                       // 2: cérebro saltando do crânio
  return cv;
}
function zRig(v) {
  v = v || 'm';
  const T = { tile: 0 }, eye = (x0, x1, z0, z1) => ({ b: [x0, 3.5, z0, x1, 4.5, z1], uv: T });
  const deep = [-(4 - ZD + 0.075), -(4 - ZD + 0.065)];
  const head = [{ b: [-4, 0, -4, 4, 8, 4], uv: 'head' }], body = [{ b: [-4, 0, -2, 4, 12, 2], uv: 'body' }];
  if (v === 'f') {
    const H = { tile: 3 };
    head.push({ b: [-4.6, 7.6, -4.6, 4.6, 8.9, 4.6], uv: H }, { b: [-4.6, -5, 4, 4.6, 8.4, 5.4], uv: H },        // topo e cabelo comprido nas costas
      { b: [4, -1.5, -3.8, 5.1, 8.4, 4.2], uv: H }, { b: [-5.1, -1.5, -3.8, -4, 8.4, 4.2], uv: H },                // laterais caindo até o ombro
      { b: [-4.6, 6, -4.9, 4.6, 8.6, -3.9], uv: H }, { b: [2.2, 4.2, -4.85, 4.6, 6.2, -4.0], uv: H });              // franja e uma mecha mais comprida
    body.push({ b: [-4.5, -4.5, -2.5, 4.5, 1, 2.5], uv: { tile: 1 } });                                         // saia
  }
  if (v === 'd') head.push({ b: [-3.4, 7.6, -3, 3.2, 9.5, 3.2], uv: { tile: 2 } });                             // cérebro para fora do crânio
  const eyesF = v === 'd' ? [eye(-3, -1, -4.08, -4.02)] : [eye(1, 3, -4.08, -4.02), eye(-3, -1, -4.08, -4.02)];
  const eyesD = v === 'd' ? [eye(-3, -1, ...deep)] : [eye(1, 3, ...deep), eye(-3, -1, ...deep)];              // o podre tem um olho só
  return {
    head: { pivot: [0, 24, 0], boxes: head },
    eyes: { pivot: [0, 24, 0], boxes: eyesF },
    eyesDeep: { pivot: [0, 24, 0], boxes: eyesD },
    body: { pivot: [0, 12, 0], boxes: body },
    armR: { pivot: [6, 24, 0], boxes: [{ b: [-2, -12, -2, 2, 0, 2], uv: 'armR' }] },
    armL: { pivot: [-6, 24, 0], boxes: [{ b: [-2, -12, -2, 2, 0, 2], uv: 'armL' }] },
    legR: { pivot: [2, 12, 0], boxes: [{ b: [-2, -12, -2, 2, 0, 2], uv: 'legR' }] },
    legL: { pivot: [-2, 12, 0], boxes: [{ b: [-2, -12, -2, 2, 0, 2], uv: 'legL' }] }
  };
}
// vértices de um esqueleto de caixas texturizadas: [x, y, z, u, v, sombra] por vértice, em metros (k = metros por pixel do esqueleto)
// Relevo da skin (como na referência): cada texel vira um bloquinho com altura própria saindo da face; onde o vizinho é mais baixo
// (ou na borda da face) entra a parede lateral, então a silhueta fica serrilhada e a luz cria sombra entre os pixels.
const FACE_N = { front: [0, 0, -1], back: [0, 0, 1], right: [1, 0, 0], left: [-1, 0, 0], top: [0, 1, 0], bottom: [0, -1, 0] };
// altura (em px do esqueleto) de cada texel da skin: claro sobe, escuro afunda; órbitas, boca e olhos ficam no fundo; sangue empelota
const ZD = 0.5;                                                     // espessura da casca de relevo (px do esqueleto; 1 texel)
function zHeights(cv) { return cv.hm; }
// hm = alturas por texel (0..ZD): a caixa encolhe ZD e cada texel sobe até a sua altura; o liso vira retângulos grandes (corridas da mesma altura),
// paredes só onde o vizinho é mais baixo (furos, olhos, boca, rasgos, degrau da camisa). Nas bordas da face o texel se estende até o canto.
function rigVerts(rig, k, res, tw, th, hm) {
  const parts = {}, e = 0.02;
  for (const name in rig) {
    const out = [];
    for (const box of rig[name].boxes) {
      const flat = !hm || box.uv.tile === 0;                                  // o ladrilho dos olhos é liso; cabelo, saia e cérebro têm relevo
      const bb = flat ? box.b : [box.b[0] + ZD, box.b[1] + ZD, box.b[2] + ZD, box.b[3] - ZD, box.b[4] - ZD, box.b[5] - ZD];
      const C = avCorners(bb.map((v) => v * k)), R = avFaceRects(box);
      for (const f in C) {
        const [sx, sy, sw, sh] = R[f].map((v) => v * res), q = C[f];
        if (flat) {
          const uv = [[sx + e, sy + e], [sx + sw - e, sy + e], [sx + sw - e, sy + sh - e], [sx + e, sy + sh - e]].map(([u, v]) => [u / tw, v / th]);
          for (const i of [0, 1, 2, 0, 2, 3]) out.push(q[i][0], q[i][1], q[i][2], uv[i][0], uv[i][1], 1);
          continue;
        }
        const n = FACE_N[f], W = Math.round(sw), Hh = Math.round(sh);
        const lu = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]), lv = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]);
        const raw = (i, j) => hm.a[(sy + j) * hm.w + sx + i];
        const Ht = (i, j) => Math.max(0, raw(i, j)) * k;
        const pt = (u, v, hh) => [0, 1, 2].map((c) => q[0][c] + (q[1][c] - q[0][c]) * u + (q[3][c] - q[0][c]) * v + n[c] * hh);
        const quad = (A, B, Cc, D, ua, va, ub, vb) => { const T = [[ua, va], [ub, va], [ub, vb], [ua, vb]], Pq = [A, B, Cc, D]; for (const i of [0, 1, 2, 0, 2, 3]) out.push(Pq[i][0], Pq[i][1], Pq[i][2], T[i][0], T[i][1], 1); };
        for (let j = 0; j < Hh; j++) {
          for (let i = 0; i < W;) {                                             // tampo: corrida de texels com a mesma altura
            const hh = Ht(i, j); let i2 = i + 1; while (i2 < W && Math.abs(Ht(i2, j) - hh) < 1e-6) i2++;
            let u0 = i / W, u1 = i2 / W, v0 = j / Hh, v1 = (j + 1) / Hh;
            const t0 = (sx + i + e) / tw, t1 = (sx + i2 - e) / tw, s0 = (sy + j + e) / th, s1 = (sy + j + 1 - e) / th;
            if (i === 0) u0 -= hh / lu; if (i2 === W) u1 += hh / lu; if (j === 0) v0 -= hh / lv; if (j === Hh - 1) v1 += hh / lv;   // fecha o canto com a face vizinha
            quad(pt(u0, v0, hh), pt(u1, v0, hh), pt(u1, v1, hh), pt(u0, v1, hh), t0, s0, t1, s1);
            i = i2;
          }
          for (let i = 0; i < W; i++) {                                         // paredes dos degraus (dentro da face)
            const hh = Ht(i, j); if (hh <= 0) continue;
            const u0 = i / W, u1 = (i + 1) / W, v0 = j / Hh, v1 = (j + 1) / Hh, uu = (sx + i + 0.5) / tw, vv = (sy + j + 0.5) / th;
            const wall = (A, B, Cc, D) => quad(A, B, Cc, D, uu, vv, uu, vv);
            let hn;
            if (i > 0 && (hn = Ht(i - 1, j)) < hh) wall(pt(u0, v0, hn), pt(u0, v0, hh), pt(u0, v1, hh), pt(u0, v1, hn));
            if (i < W - 1 && (hn = Ht(i + 1, j)) < hh) wall(pt(u1, v0, hn), pt(u1, v0, hh), pt(u1, v1, hh), pt(u1, v1, hn));
            if (j > 0 && (hn = Ht(i, j - 1)) < hh) wall(pt(u0, v0, hn), pt(u0, v0, hh), pt(u1, v0, hh), pt(u1, v0, hn));
            if (j < Hh - 1 && (hn = Ht(i, j + 1)) < hh) wall(pt(u0, v1, hn), pt(u0, v1, hh), pt(u1, v1, hh), pt(u1, v1, hn));
          }
        }
      }
    }
    parts[name] = { verts: out, pivot: rig[name].pivot.map((v) => v * k) };
  }
  return parts;
}
const ZS = { v: {}, unit: 11, K: 1.9 / 32, prog: null, U: null };   // v[estilo] = { tex, parts (com relevo), flat (liso, longe) }
function zBuild(v) {
  const cv = zPaint(v);
  const hm = zHeights(cv), mk = (P2) => { const o = {}; for (const name in P2) { o[name] = makeMesh(P2[name].verts); o[name].pivot = P2[name].pivot; } return o; };
  ZS.v[v] = { tex: glTex(cv, ZS.unit), parts: mk(rigVerts(zRig(v), ZS.K, ZR, AV_TW * ZR, AV_TH * ZR, hm)), flat: mk(rigVerts(zRig(v), ZS.K, ZR, AV_TW * ZR, AV_TH * ZR)) };
  if (ZS.prog) return;
  ZS.prog = program(`#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec2 aUV;
uniform mat4 uVP, uM; out vec2 vUV; out vec3 vW;
void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vUV = aUV; gl_Position = uVP * w; }`, `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec3 uAmb, uL1, uC1, uL2, uC2; uniform float uEmit;
in vec2 vUV; in vec3 vW; out vec4 o;
void main(){
  vec4 t4 = texture(uTex, vUV); if (t4.a < 0.5) discard;              // barra esfarrapada da saia
  vec3 c = t4.rgb;
  if (uEmit > 0.5) { o = vec4(c * uAmb, 1.0); return; }
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));                     // normal da face de cada bloquinho: o relevo aparece na luz
  vec3 l = uAmb * (0.75 + 0.25 * n.y) + uC1 * max(dot(n, uL1), 0.0) + uC2 * max(dot(n, uL2), 0.0);
  o = vec4(c * l, 1.0);
}`);
  ZS.U = uniforms(ZS.prog, ['uVP', 'uM', 'uTex', 'uAmb', 'uL1', 'uC1', 'uL2', 'uC2', 'uEmit']);
}
// pose (usada no jogo e na galeria): ângulos das partes para um instante
function zPose(t, walkPh, moving, swing, side) {
  const walk = moving ? Math.sin(walkPh) * 0.55 : 0, hit = swing > 0 ? Math.sin((1 - swing / 0.4) * Math.PI) : 0;
  const reach = Math.PI / 2 - 0.25 + Math.sin(t * 2.1) * 0.06 - hit * 0.8, hang = 0.25 + Math.sin(t * 1.7 + 1) * 0.08 - walk * 0.3 + hit * 1.2;
  const a = side > 0 ? [reach, hang] : [hang, reach];                                     // um braço esticado para a frente, o outro caído
  return { walk, armR: a[0], armL: a[1], lean: 0.1 + Math.sin(walkPh * 0.5) * 0.03, sway: Math.sin(walkPh * 0.5) * 0.06,
    headZ: 0.22 + Math.sin(t * 1.3) * 0.05, headX: 0.05 + Math.sin(t * 0.9) * 0.05 };
}

/* ---------- luz por zumbi ---------- */
const zSmooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// facho da lanterna tática num ponto do mundo (0..~3); spot = weaponSpot() relativo ao olho
function spotAt(spot, x, y, z, ex, ey, ez) {
  if (!spot) return 0;
  const rx = x - ex - spot[0], ry = y - ey - spot[1], rz = z - ez - spot[2], d = Math.hypot(rx, ry, rz) || 1;
  const c = (rx * spot[4] + ry * spot[5] + rz * spot[6]) / d;
  return spot[3] * (zSmooth(0.9, 0.975, c) + 0.28 * zSmooth(0.78, 0.9, c)) / (1 + 0.02 * d * d);
}
function zLight(m, ex, ey, ez, base, spot, wl) {
  const cx = m.x, cy = m.y + 1.2, cz = m.z;
  let r = base[0] * 0.9, g = base[1] * 0.9, b = base[2] * 0.9;
  const bl = typeof rainLightAt === 'function' ? rainLightAt(cx, cy, cz) : 0, lamp = bl * bl * 2.2;
  r += lamp; g += lamp * 0.72; b += lamp * 0.42;
  const s = spotAt(spot, cx, cy, cz, ex, ey, ez) * 0.5; r += s * 0.92; g += s * 0.95; b += s;   // facho branco-frio: não amarela a pele
  for (const L of wl) { const d2 = (L.x - cx) ** 2 + (L.y - cy) ** 2 + (L.z - cz) ** 2, k = L.w * 0.5 / (1 + d2 * 0.12); r += k; g += k * 0.6; b += k * 0.28; }
  if (m.burn > 0) { r += 0.9; g += 0.45; b += 0.1; }
  r = Math.max(0.22, r); g = Math.max(0.21, g); b = Math.max(0.22, b);   // nunca some de todo no escuro
  if (m.hurtT > 0) { r = r * 0.6 + 0.9; g *= 0.35; b *= 0.35; }
  return [Math.min(2.2, r), Math.min(2.2, g), Math.min(2.2, b)];
}

/* ---------- desenho ---------- */
function drawZombies(VP, ex, ey, ez, light, spot, S) {
  let any = false; for (const m of mobs) if (m.type === 'zombie') { any = true; break; }
  if (!any) return;
  if (!progMini) initMini();
  const wl = typeof weaponLights === 'function' ? weaponLights() : [];
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  if (!ZS.v.m) zBuild('m');
  gl.useProgram(ZS.prog); gl.activeTexture(gl.TEXTURE0 + ZS.unit); gl.uniform1i(ZS.U.uTex, ZS.unit);
  gl.uniformMatrix4fv(ZS.U.uVP, false, VP);
  const sky = S || { L: [0.4, 0.8, 0.4], LCol: [0, 0, 0] };
  gl.uniform3f(ZS.U.uL1, sky.L[0], sky.L[1], sky.L[2]);                               // sol ou lua: luz direcional que desenha o relevo
  let mesh = null;
  const draw = (name, M) => { const p = mesh[name]; gl.uniformMatrix4fv(ZS.U.uM, false, M); gl.bindVertexArray(p.vao); gl.drawArrays(gl.TRIANGLES, 0, p.n); };
  for (const m of mobs) {
    if (m.type !== 'zombie') continue;
    const dd = (m.x - ex) ** 2 + (m.z - ez) ** 2; if (dd > 90 * 90) continue;
    const L = zLight(m, ex, ey, ez, light, null, wl), now = m.age;
    if (!m.style) m.style = zPickStyle();
    if (!ZS.v[m.style]) { zBuild(m.style); gl.useProgram(ZS.prog); }
    const V = ZS.v[m.style]; gl.bindTexture(gl.TEXTURE_2D, V.tex);
    mesh = dd < 16 * 16 ? V.parts : V.flat;
    const sp = spotAt(spot, m.x, m.y + 1.2, m.z, ex, ey, ez) * 0.85, hk = m.hurtT > 0 ? [1.6, 0.35, 0.35] : [1, 1, 1];   // facho: luz vinda da câmera
    const sun = Math.sin(timeA) > -0.05 ? 1.2 : 1.6;                                    // de noite a lua pesa mais que o ambiente
    gl.uniform3f(ZS.U.uC1, sky.LCol[0] * sun * hk[0], sky.LCol[1] * sun * hk[1], sky.LCol[2] * sun * hk[2]);
    if (spot) gl.uniform3f(ZS.U.uL2, -spot[4], -spot[5], -spot[6]); else gl.uniform3f(ZS.U.uL2, 0, 1, 0);
    gl.uniform3f(ZS.U.uC2, sp * 0.92 * hk[0], sp * 0.95 * hk[1], sp * hk[2]);
    gl.uniform1f(ZS.U.uEmit, 0);
    if (m.side === undefined) m.side = Math.random() < 0.5 ? 1 : -1;
    const ps = zPose(now, m.leg, m.moving, m.swing || 0, m.side);
    const base = m4.chain(m4.t(m.x - ex, m.y - ey, m.z - ez), m4.ry(m.yaw + Math.PI), m4.rz(ps.sway));
    const at = (name, ...rot) => m4.chain(base, m4.t(...mesh[name].pivot), ...rot);
    gl.uniform3f(ZS.U.uAmb, L[0] * 1.7, L[1] * 1.7, L[2] * 1.7);
    draw('legR', at('legR', m4.rx(-ps.walk)));
    draw('legL', at('legL', m4.rx(ps.walk)));
    const body = m4.chain(base, m4.t(0, 12 * ZS.K, 0), m4.rx(-ps.lean));                  // tronco curvado para a frente; braços e cabeça vão junto
    const up = (name, ...rot) => m4.chain(body, m4.t(mesh[name].pivot[0], mesh[name].pivot[1] - 12 * ZS.K, mesh[name].pivot[2]), ...rot);
    draw('body', body);
    draw('armR', up('armR', m4.ry(-0.08), m4.rx(ps.armR), m4.rz(0.05)));
    draw('armL', up('armL', m4.ry(0.1), m4.rx(ps.armL), m4.rz(-0.05)));
    const head = up('head', m4.rz(ps.headZ), m4.rx(-ps.headX));
    draw('head', head);
    const glow = m.hurtT > 0 ? 0.6 : 2.4 + 0.3 * Math.sin(now * 3);                       // olhos brancos acesos (o bloom faz o halo)
    gl.uniform3f(ZS.U.uAmb, glow, glow, glow * 0.92); gl.uniform1f(ZS.U.uEmit, 1);
    draw(mesh === V.parts ? 'eyesDeep' : 'eyes', head);
  }
  gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
}
