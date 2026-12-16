'use strict';
/* main.js — Loop principal de renderização */
const dbg = document.getElementById('dbg'), waterEl = document.getElementById('water');
let last = performance.now(), fpsAcc = 0, fpsN = 0, fps = 0, lastDbg = 0, tris = 0, drawn = 0, gameTime = 0;
// buffers reutilizados a cada quadro (evita coleta de lixo em maquinas fracas)
const _V = new Float32Array(16), _Pm = new Float32Array(16), _VP = new Float32Array(16);
const _LVP = new Float32Array(16), _lastLVP = new Float32Array(16), _vis = [];
let windPhase = 0;   // fase do vento acumulada (muda de velocidade sem saltos ao trocar o clima)
let shFrames = 99, shLastRev = -1, shEx = 0, shEy = 0, shEz = 0;   // estado do mapa de sombras reaproveitado
updateHotbar();

/* Adaptação do olho. Na vida real, de dia, dentro de um cômodo o ambiente tem 1–10% da luz da rua, mas a pupila abre e o interior
   parece bem claro (e ao sair, a rua ofusca por um instante). Aqui: lançamos alguns raios para cima e para os lados; quanto mais
   fechado o lugar, mais o ambiente ganha brilho (até +70%), com transição lenta (~1 s). À noite e em céu aberto não muda nada. */
const ADAPT = { k: 1, target: 1, t: 0, dark: 0, darkTarget: 0 };
const ADAPT_DIRS = (() => { const d = [[0, 1, 0, 2]]; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; d.push([Math.cos(a) * 0.82, 0.57, Math.sin(a) * 0.82, 1]); } for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; d.push([Math.cos(a) * 0.34, 0.94, Math.sin(a) * 0.34, 1]); } return d; })();
function adaptUpdate(dt, ex, ey, ez, dayK, handLit) {
  ADAPT.t -= dt;
  if (ADAPT.t <= 0) {
    ADAPT.t = 0.15;
    let open = 0, tot = 0;
    for (const d of ADAPT_DIRS) { tot += d[3]; if (!raycast(ex, ey, ez, d[0], d[1], d[2], 26)) open += d[3]; }
    ADAPT.target = 1 + 0.7 * (1 - open / tot) * Math.max(0, Math.min(1, dayK));
    // ---- adaptação ao escuro: mede a luz na célula do olho (luz de bloco R, luz do céu G, ambas no volume de luz do chunk)
    const cx = Math.floor(ex / 16), cz = Math.floor(ez / 16), ch = chunks.get(key(cx, cz));
    let lum = 0;
    if (ch && ch.light) {
      const lx = Math.floor(ex) - cx * 16, lz = Math.floor(ez) - cz * 16, y = Math.max(0, Math.min(H - 1, Math.floor(ey)));
      const i = ((lz * H + y) * 16 + lx) * 2, bl = ch.light[i] / 255, sk = ch.light[i + 1] / 255;
      lum = Math.max(bl * 0.95, sk * (0.10 + 0.90 * Math.max(0, Math.min(1, dayK))));   // o céu só conta de dia; à noite ele vale ~10%
    }
    if (handLit) lum = Math.max(lum, 0.55);                                              // lanterna de mão acesa
    ADAPT.darkTarget = Math.max(0, Math.min(1, 1 - lum / (0.32 + 0.20 * Math.max(0, Math.min(1, dayK)))));   // de dia, cômodos só um pouco escuros já são clareados mais
  }
  ADAPT.k += (ADAPT.target - ADAPT.k) * (1 - Math.exp(-dt / 0.9));
  // escurece devagar para os olhos abrirem (~5 s) e fecha rápido ao ver luz (~0.5 s), como bastonetes/pupila
  const tau = ADAPT.darkTarget > ADAPT.dark ? 5.0 - 3.8 * Math.max(0, Math.min(1, dayK)) : 0.5;   // de dia, dentro de casa, abre em ~1 s (de noite, ~5 s)
  ADAPT.dark += (ADAPT.darkTarget - ADAPT.dark) * (1 - Math.exp(-dt / tau));
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.1); last = now;
  fpsAcc += dt; fpsN++; if (fpsAcc >= 0.5) { fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; adaptQuality(fps); }
  gameTime += dt;
  if (!dayPaused && locked) {
    timeA += dt * Math.PI * 2 / 720;
    weatherTimer -= dt;
    if (weatherTimer <= 0) {
      weatherMode = Math.random() < 0.55 ? 0 : (Math.random() < 0.5 ? 1 : 2);
      weatherTimer = 140 + Math.random() * 120;
      toast('Clima: ' + WEATHER_NAMES[weatherMode]);
    }
  }
  // clima local (mundos com biomas): onde há neve, neva sempre, faz frio e o céu fecha; no deserto e no cânion não chove
  const zone = localClimate();
  snowZone += (zone.snow - snowZone) * Math.min(1, dt * 0.35); dryZone += (zone.dry - dryZone) * Math.min(1, dt * 0.35); swampZone += (zone.swamp - swampZone) * Math.min(1, dt * 0.35);
  coldAmt += (Math.max(weatherMode >= 1 ? 1 : 0, snowZone) - coldAmt) * Math.min(1, dt * 0.45);
  rainAmt += ((weatherMode === 2 ? (1 - snowZone) * (1 - dryZone) : 0) - rainAmt) * Math.min(1, dt * 0.45);
  // na região de neve, metade das noites é limpa e gelada (sem nevasca): é nelas que aparece a aurora
  const nightNow = Math.sin(timeA) < -0.08, nightIdx = Math.floor((timeA + Math.PI / 2) / (Math.PI * 2));
  const clearNight = nightNow && ((Math.imul(nightIdx + 17, 2654435761) ^ Math.imul(worldSeed | 0, 40503)) >>> 0) / 4294967296 < 0.5;
  snowClear += ((clearNight ? 1 : 0) - snowClear) * Math.min(1, dt * 0.12);
  snowFall = snowZone * (1 - snowClear);
  const skyRain = Math.max(rainAmt, snowFall * 0.9);                // céu fechado: chuva ou nevasca
  wetAmt = Math.max(rainAmt, wetAmt - dt / 70);                 // o chão molha rápido com a chuva e seca devagar depois
  const windAmt = 1.0 + coldAmt * 0.5 + rainAmt * 1.1;
  windPhase += dt * windAmt;
  const seed = Math.random() * 100;

  const pcx = Math.floor(P.x) >> 4, pcz = Math.floor(P.z) >> 4;
  if (currentWorld) schedule(pcx, pcz);
  processResults(4);
  if (ready) { updateDrops(dt); tickFluids(dt); if (locked) { updateMobs(dt); updateWeapons(dt); } if (locked || HP.dead) updatePlayerHealth(dt); }

  if (!ready) {
    if (currentWorld) {
      const tc = chunks.get(key(pcx, pcz));
      let done = 0; for (const c of chunks.values()) if (c.secs.length && c.meshVer === c.ver) done++;
      statusEl.textContent = 'Gerando "' + currentWorld.name + '"… ' + done + ' chunks';
      if (tc && tc.data && tc.meshVer === tc.ver && done >= 9) {
        if (pendingSpawn) {
          let best = null;
          for (let z = 0; z < 16 && !best; z++) for (let x = 0; x < 16; x++) {
            let y = H - 1; while (y > 0 && (tc.data[(y * 16 + z) * 16 + x] === 0 || isPlant(tc.data[(y * 16 + z) * 16 + x]))) y--;
            const tb = tc.data[(y * 16 + z) * 16 + x]; if (tb === 1 || (worldGen >= 2 && tb !== 10 && tb !== 6 && !MD.trans[tb] && y > SEA)) { best = [x, y, z]; break; }   // mundos com biomas: qualquer chão firme fora d'água
          }
          if (!best) { let y = H - 1; while (y > 0 && tc.data[(y * 16 + 8) * 16 + 8] === 0) y--; best = [8, y, 8]; }
          P.x = best[0] + 0.5; P.y = best[1] + 1.01; P.z = best[2] + 0.5;
          pendingSpawn = false;
        }
        ready = true;
        btnPlay.disabled = false;
        statusEl.textContent = 'Pronto: ' + currentWorld.name;
        saveCurrentWorld(false);
        toast('Mundo pronto: ' + currentWorld.name);
      }
    }
  } else {
    if (locked) updatePlayer(dt);
    if (!window._autoSaveT) window._autoSaveT = 5;
    window._autoSaveT -= dt;
    if (window._autoSaveT <= 0) { window._autoSaveT = 5; if (dirtySave || locked) saveCurrentWorld(false); }
  }

  // ---- câmera ----
  const W = canvas.clientWidth, Hh = canvas.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2) * Q.scale;   // Q.scale = resolucao dinamica / preset
  const cw = Math.max(1, W * dpr | 0), ch2 = Math.max(1, Hh * dpr | 0);
  if (canvas.width !== cw || canvas.height !== ch2) { canvas.width = cw; canvas.height = ch2; }
  const zoomK = weaponZoom(dt);                                    // mira (clique direito com arma): aproxima (weapons.js)
  fovCur += ((fovBase + sprintAmt * 7 * (zoomK > 1.01 ? 0 : 1)) / zoomK - fovCur) * Math.min(1, dt * 14);
  // câmera: 0 = primeira pessoa, 1 = terceira por trás, 2 = terceira de frente (P / F5). A mira (lfx..) é sempre o olhar do jogador.
  const camMode = ready ? (OPT.cam || 0) : 0;
  const lcp = Math.cos(P.pitch), lfx = -Math.sin(P.yaw) * lcp, lfy = Math.sin(P.pitch), lfz = -Math.cos(P.yaw) * lcp;
  const cyaw = camMode === 2 ? P.yaw + Math.PI : P.yaw, cpitch = camMode === 2 ? -P.pitch : P.pitch;
  const cp = Math.cos(cpitch), sp = Math.sin(cpitch), sy = Math.sin(cyaw), cy = Math.cos(cyaw);
  const fx = -sy * cp, fy = sp, fz = -cy * cp;
  const sx = cy, sz = -sy;
  const ux = -sz * fy, uy = sz * fx - sx * fz, uz = sx * fy;
  _V[0] = sx; _V[1] = ux; _V[2] = -fx; _V[3] = 0; _V[4] = 0; _V[5] = uy; _V[6] = -fy; _V[7] = 0;
  _V[8] = sz; _V[9] = uz; _V[10] = -fz; _V[11] = 0; _V[12] = 0; _V[13] = 0; _V[14] = 0; _V[15] = 1;
  const aspect = canvas.width / canvas.height, fovR = fovCur * Math.PI / 180;
  cam.f[0] = fx; cam.f[1] = fy; cam.f[2] = fz; cam.r[0] = sx; cam.r[1] = 0; cam.r[2] = sz; cam.u[0] = ux; cam.u[1] = uy; cam.u[2] = uz;
  cam.tan = Math.tan(fovR / 2); cam.asp = aspect;                  // usado por touch.js para mirar com o dedo
  const VP = mul(perspective(fovR, aspect, 0.1, 700, _Pm), _V, _VP);
  extractPlanes(VP);
  const bob = Math.sin(bobPhase * 2) * 0.028 * bobAmp * (OPT.bob ? 1 : 0);
  let ex = P.x, ey = P.y + EYE + stepOff + (camMode ? 0 : bob), ez = P.z;
  const shk = weaponShake(); if (shk) { ex += shk[0]; ey += shk[1]; ez += shk[2]; }   // tremor das explosões (weapons.js)
  if (camMode) {                                                                  // terceira pessoa: recua até 4 blocos, parando antes de parede
    const cd = window.CAM_D || 4, hit = raycast(ex, ey, ez, -fx, -fy, -fz, cd + 0.3), d = hit ? Math.max(0.25, Math.min(cd, hit.t - 0.3)) : cd;
    ex -= fx * d; ey -= fy * d; ez -= fz * d;
  }
  const eyeBlk = getBlock(Math.floor(ex), Math.floor(P.y + EYE), Math.floor(ez));
  const under = eyeBlk === 10;
  waterEl.style.display = under ? 'block' : 'none';
  if (rainGain && AC) rainGain.gain.setTargetAtTime(rainAmt * (under ? 0.01 : 0.085), AC.currentTime, 0.15);

  // ---- iluminação ----
  const S = skyState(timeA, coldAmt, skyRain);
  if (typeof mapTick === 'function') mapTick(dt);                     // mapa e teletransporte (map.js)
  updateStorm(dt, ex, ey, ez, rainAmt, snowZone < 0.5 && dryZone < 0.5);   // raios e trovões (rain.js)
  if (storm.flash > 0.01) {                                         // clarão do raio: céu e mundo iluminados por um instante
    const f = storm.flash, add = (v, k) => v.map((c, i) => c + f * k[i]);
    S.ambS = add(S.ambS, [0.75, 0.8, 1.0]); S.ambG = add(S.ambG, [0.3, 0.32, 0.4]); S.zen = add(S.zen, [0.5, 0.55, 0.75]); S.hor = add(S.hor, [0.6, 0.65, 0.85]);
    S.fogC = add(S.fogC, [0.35, 0.38, 0.5]); S.fogS = add(S.fogS, [0.35, 0.38, 0.5]);
  }
  let fogC = S.fogC, fogS = S.fogS, fogNear, fogFar = (R * 16 - 6) * (1 - skyRain * 0.32);
  if (under) {
    const l = 0.15 + 0.85 * (1 - S.night);
    const ech = chunks.get(key(Math.floor(ex) >> 4, Math.floor(ez) >> 4)), eb = ech && ech.bio ? ech.bio[((Math.floor(ez) & 15) * 16 + (Math.floor(ex) & 15)) * 4 + 2] / 255 : 0;
    // embaixo d'água: azul-limpa no mar e nos rios; no pântano, verde-oliva e turva (enxerga pouco)
    fogC = [(0.02 + 0.03 * eb) * l + 0.004, (0.12 - 0.04 * eb) * l + 0.01, (0.2 - 0.17 * eb) * l + 0.02]; fogS = fogC; fogNear = 0; fogFar = 26 - 15 * eb;
    waterEl.classList.toggle('swamp', eb > 0.5);
  } else {
    fogNear = fogFar * (0.66 - skyRain * 0.26);
    if (swampZone > 0.01) {                                         // pântano: névoa baixa esverdeada e úmida
      fogFar *= 1 - swampZone * 0.38; fogNear = fogFar * (0.66 - skyRain * 0.26) * (1 - swampZone * 0.75);
      const g = (c) => [c[0] * (1 - swampZone * 0.18), c[1] * (1 - swampZone * 0.04), c[2] * (1 - swampZone * 0.3)];
      fogC = g(fogC); fogS = g(fogS);
    }
  }
  const LVP = lightMatrix(S.L, ex, ey, ez, _LVP);
  const useShadow = shadowsOn && !under && (S.LCol[0] + S.LCol[1] + S.LCol[2]) > 0.05 && skyRain < 0.75;

  // ---- passe de sombras (plantas não projetam sombra) ----
  const secR2 = (SHADOW_R * 1.45 + 14) * (SHADOW_R * 1.45 + 14);
  // o mapa so e redesenhado a cada N quadros, ou quando a geometria muda; entre um e outro e reaproveitado
  let drawShadow = false;
  if (useShadow) {
    shFrames++;
    if (shFrames >= Q.shadowEvery || worldRev !== shLastRev || shDirty) { drawShadow = true; shFrames = 0; shLastRev = worldRev; shDirty = false; }
  }
  if (drawShadow) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, shFbo);
    gl.viewport(0, 0, SM, SM);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3.0);
    gl.useProgram(progShadow);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.uniform1i(US.uTex, 0);
    gl.uniformMatrix4fv(US.uLVP, false, LVP); gl.uniform1f(US.uSc, 0.125); gl.uniform1f(US.uBias, 0);
    for (const ch of chunks.values()) {
      if (!ch.secs.length) continue;
      const ox = ch.cx * 16 + 8 - ex, oz = ch.cz * 16 + 8 - ez;
      if (ox * ox + oz * oz > secR2) continue;
      for (const s of ch.secs) {
        if (!s.vao) continue;
        gl.uniform3f(US.uOff, ox - 8, s.y0 - ey, oz - 8);
        gl.bindVertexArray(s.vao);
        gl.drawElements(gl.TRIANGLES, s.count, gl.UNSIGNED_INT, 0);
      }
    }
    gl.uniform1f(US.uSc, 1 / 64); gl.uniform1f(US.uBias, MBIAS);                       // móveis (vértices de 16 bits)
    for (const ch of chunks.values()) {
      if (!ch.secs.length) continue;
      const ox = ch.cx * 16 + 8 - ex, oz = ch.cz * 16 + 8 - ez;
      if (ox * ox + oz * oz > secR2) continue;
      for (const s of ch.secs) {
        if (!s.mvao) continue;
        gl.uniform3f(US.uOff, ox - 8, s.y0 - ey, oz - 8);
        gl.bindVertexArray(s.mvao);
        gl.drawElements(gl.TRIANGLES, s.mcount, gl.UNSIGNED_INT, 0);
      }
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    _lastLVP.set(LVP); shEx = ex; shEy = ey; shEz = ez;
  }

  // ---- cena principal ----
  postBegin(canvas.width, canvas.height);                       // com HDR, a cena vai para um alvo 16F (post.js resolve na tela)
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0, 0, 0, 1);
  gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (!under) {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.useProgram(progSky);
    gl.uniform3f(UK.uF, fx, fy, fz); gl.uniform3f(UK.uR, sx, 0, sz); gl.uniform3f(UK.uU, ux, uy, uz);
    gl.uniform3fv(UK.uSun, S.sun); gl.uniform3fv(UK.uZen, S.zen); gl.uniform3fv(UK.uHor, S.hor);
    gl.uniform3fv(UK.uSunGlow, S.sunGlow); gl.uniform3fv(UK.uAmbS, S.ambS);
    gl.uniform1f(UK.uTan, Math.tan(fovR / 2)); gl.uniform1f(UK.uAsp, aspect); gl.uniform1f(UK.uNight, S.night);
    gl.uniform1f(UK.uTime, gameTime); gl.uniform1f(UK.uEyeY, ey); gl.uniform1f(UK.uCloudH, 150); gl.uniform1f(UK.uOver, S.ov || 0);
    // fenômenos do céu: aurora (noite limpa e fria), arco-íris (sol baixo logo depois da chuva), halo de 22° (dia frio com nuvem fina)
    const coolHere = worldGen >= 2 ? Math.max(localCool(), snowZone) : coldAmt * 0.6;
    const auroraT = Math.pow(S.night, 2) * (1 - Math.min(1, skyRain * 1.6)) * Math.max(0, Math.min(1, (coolHere - 0.45) * 2.5));
    auroraAmt += (auroraT - auroraAmt) * Math.min(1, dt * 0.25);
    const sunUp = S.sy > 0.02 && S.sy < 0.62;                     // o arco só aparece com o sol abaixo de ~40°
    gl.uniform1f(UK.uAurora, auroraAmt);
    if (rainAmt > 0.5) rainbowT = 180; else rainbowT = Math.max(0, rainbowT - dt);   // arco-íris: até ~3 min depois que a chuva para
    gl.uniform1f(UK.uRainbow, sunUp ? Math.min(1, rainbowT / 30) * (1 - Math.min(1, rainAmt * 2.5)) * (1 - S.night) * (1 - Math.min(1, snowFall * 2)) : 0);
    gl.uniform1f(UK.uHalo, coldAmt * (1 - Math.min(1, skyRain * 1.4)) * (1 - S.night) * (S.ov > 0.2 ? 1 : 0.3));
    gl.uniform2f(UK.uEyeXZ, ex, ez); gl.uniform1f(UK.uSeed, seed); gl.uniform1f(UK.uCold, coldAmt);
    gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
  } else { gl.clearColor(fogC[0], fogC[1], fogC[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); }

  // busca luzes próximas (fogueiras, fornalhas, lanternas) e fontes de fumaça
  if (!window._smoke) window._smoke = { pts: [], scanT: 0, emitT: 0, smokeList: [], lightList: [] };
  const SM2 = window._smoke;
  if (ready) {
    SM2.scanT -= dt;
    if (SM2.scanT <= 0) {
      SM2.scanT = 0.45; SM2.smokeList.length = 0; SM2.lightList.length = 0;
      const px0 = Math.floor(P.x), py0 = Math.floor(P.y), pz0 = Math.floor(P.z);
      for (let dy = -5; dy <= 8; dy++) for (let dz = -14; dz <= 14; dz++) for (let dx = -14; dx <= 14; dx++) {
        const b = getBlock(px0 + dx, py0 + dy, pz0 + dz);
        if (b === 19 || b === 30) SM2.smokeList.push([px0 + dx, py0 + dy, pz0 + dz, b]);
        if (b === 19 || b === 29 || b === 30 || (MD.emit[b] && MD.usage[b] && MD.usage[b].t === 'lamp')) {   // só lâmpadas de verdade (TV ligada ilumina só por luz de bloco)
          const dist2 = (px0 + dx + 0.5 - ex) ** 2 + (py0 + dy + 0.5 - ey) ** 2 + (pz0 + dz + 0.5 - ez) ** 2;
          SM2.lightList.push({ x: px0 + dx + 0.5, y: py0 + dy + 0.65, z: pz0 + dz + 0.5, b, d2: dist2 });
        }
      }
      SM2.lightList.sort((a, b) => a.d2 - b.d2);
      // luz dinâmica não atravessa paredes: descarta as que o olho não enxerga (a luz propagada do bloco já ilumina cada cômodo)
      const vis = [];
      for (const L3 of SM2.lightList) {
        if (vis.length >= 12) break;
        const dx3 = L3.x - ex, dy3 = L3.y - ey, dz3 = L3.z - ez, dd = Math.hypot(dx3, dy3, dz3);
        if (dd < 1.5) { vis.push(L3); continue; }
        const hit = raycast(ex, ey, ez, dx3 / dd, dy3 / dd, dz3 / dd, dd - 0.7);
        if (!hit || hit.t > dd - 0.9) vis.push(L3);
      }
      SM2.lightList = vis;
    }
  }
  const LAMP_GAIN = 0.62;                                            // força da luz das lâmpadas (1 = original)
  const lightArr = new Float32Array(32);
  const handLit = ready && handLantern(dt);                            // lanterna de mão acesa: luz quente que anda com o jogador
  if (ready) rainDouseFires(dt);                                       // a chuva apaga fogo exposto (interact.js)
  const lights = [...weaponLights(), ...(handLit ? [{ x: ex - Math.sin(P.yaw) * 0.35, y: ey - 0.35, z: ez - Math.cos(P.yaw) * 0.35, b: 29 }] : []), ...SM2.lightList];   // clarões de tiro/explosão e fogo de molotov primeiro (weapons.js)
  const lightN = Math.min(8, lights.length);
  for (let i = 0; i < lightN; i++) {
    const L2 = lights[i];
    const led = !!MD.emit[L2.b] && L2.b !== 19 && L2.b !== 29 && L2.b !== 30, fl = led || L2.b === 29 ? 1.05 : (1.15 + 0.16 * Math.sin(gameTime * 9.5 + L2.x * 3 + L2.z * 5));
    lightArr[i * 4] = L2.x - ex; lightArr[i * 4 + 1] = L2.y - ey; lightArr[i * 4 + 2] = L2.z - ez;
    lightArr[i * 4 + 3] = L2.w !== undefined ? L2.w : (L2.b === 30 ? 1.45 : L2.b === 29 ? 1.3 : led ? -0.6 : 1.05) * fl * LAMP_GAIN;   // negativo = luz LED branco-quente; w = força pronta (weapons.js)
  }

  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
  const spot = weaponSpot(ex, ey, ez);                                // lanterna tática: [x, y, z, força, dx, dy, dz] ou null
  WSPOT = spot;                                                         // a chuva e a neve no facho brilham (rain.js) e os zumbis ficam iluminados
  adaptUpdate(dt, ex, ey, ez, 1 - S.night, !!handLit || !!spot);
  gl.useProgram(progWorld);
  gl.uniform1f(UW.uAdapt, ADAPT.k * (1 + 0.8 * ADAPT.dark)); gl.uniform1f(UW.uDark, ADAPT.dark); gl.uniform1f(UW.uDayK, Math.max(0, Math.min(1, 1 - S.night)));
  gl.uniform1f(UW.uSc, 0.125); gl.uniform1f(UW.uBias, 0);
  gl.uniformMatrix4fv(UW.uVP, false, VP); gl.uniformMatrix4fv(UW.uLVP, false, _lastLVP);
  gl.uniform3f(UW.uShOff, ex - shEx, ey - shEy, ez - shEz);
  gl.uniform4f(UW.uPom, Q.pomMax, Q.pomMin, Q.pomDist, Q.selfSteps);
  gl.uniform3fv(UW.uL, S.L); gl.uniform3fv(UW.uLCol, S.LCol); gl.uniform3fv(UW.uAmbS, S.ambS); gl.uniform3fv(UW.uAmbG, S.ambG);
  gl.uniform3fv(UW.uFogC, fogC); gl.uniform3fv(UW.uFogS, fogS); gl.uniform3fv(UW.uSun, S.sun);
  gl.uniform2f(UW.uFogR, fogNear, fogFar); gl.uniform2f(UW.uEyeXZ, ex, ez);
  gl.uniform1f(UW.uShOn, useShadow ? 1 : 0); gl.uniform1f(UW.uShTexel, 1 / SM);
  gl.uniform1f(UW.uTime, gameTime); gl.uniform1f(UW.uSeed, seed); gl.uniform1f(UW.uCold, coldAmt); gl.uniform1f(UW.uWind, windAmt); gl.uniform1f(UW.uWindT, windPhase); gl.uniform1f(UW.uWet, wetAmt);
  gl.uniform4fv(UW.uLights, lightArr); gl.uniform1i(UW.uLightN, lightN);
  if (spot) { gl.uniform4f(UW.uSpot, spot[0], spot[1], spot[2], spot[3]); gl.uniform3f(UW.uSpotD, spot[4], spot[5], spot[6]); } else gl.uniform4f(UW.uSpot, 0, 0, 0, 0);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.uniform1i(UW.uTex, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.uniform1i(UW.uShadow, 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, texN); gl.uniform1i(UW.uNorm, 2);
  lightVolSync(Math.floor(ex / 16), Math.floor(ez / 16)); gl.uniform1i(UW.uLV, 3); gl.uniform1i(UW.uBio, 8); gl.uniform1f(UW.uEyeY, ey);   // luz suave (lightvol.js)
  tris = 0; drawn = 0;
  const vis = _vis; vis.length = 0;
  const plantR2 = Q.plantR * Q.plantR;
  for (const ch of chunks.values()) {
    if (!ch.secs.length) continue;
    const ox = ch.cx * 16 - ex, oz = ch.cz * 16 - ez;
    for (const s of ch.secs) {
      const oy = s.y0 - ey;
      if (!boxVisible(ox, oy, oz, 16)) continue;
      vis.push(s, ox, oy, oz);
      if (!s.vao) continue;
      gl.uniform3f(UW.uOff, ox, oy, oz);
      gl.bindVertexArray(s.vao);
      gl.drawElements(gl.TRIANGLES, s.count, gl.UNSIGNED_INT, 0);
      tris += s.count / 3; drawn++;
    }
  }
  // móveis e peças finas (resolução de 1/64 de bloco, vértices de 16 bits)
  gl.uniform1f(UW.uSc, 1 / 64); gl.uniform1f(UW.uBias, MBIAS);
  for (let i = 0; i < vis.length; i += 4) {
    const s = vis[i]; if (!s.mvao) continue;
    gl.uniform3f(UW.uOff, vis[i + 1], vis[i + 2], vis[i + 3]);
    gl.bindVertexArray(s.mvao);
    gl.drawElements(gl.TRIANGLES, s.mcount, gl.UNSIGNED_INT, 0);
    tris += s.mcount / 3; drawn++;
  }
  gl.uniform1f(UW.uSc, 0.125); gl.uniform1f(UW.uBias, 0);
  // vegetação em X (sem culling, com vento)
  gl.disable(gl.CULL_FACE);
  for (let i = 0; i < vis.length; i += 4) {
    const s = vis[i]; if (!s.pvao) continue;
    const ox = vis[i + 1], oz = vis[i + 3];
    if ((ox + 8) * (ox + 8) + (oz + 8) * (oz + 8) > plantR2) continue;
    gl.uniform3f(UW.uOff, ox, vis[i + 2], oz);
    gl.bindVertexArray(s.pvao);
    gl.drawElements(gl.TRIANGLES, s.pcount, gl.UNSIGNED_INT, 0);
    tris += s.pcount / 3;
  }

  // itens soltos no chão
  drawDrops(VP, ex, ey, ez, Math.min(1, 0.3 + (S.ambS[0] + S.ambS[1] + S.ambS[2]) * 0.55));
  const mobLight = [Math.min(1.5, S.ambS[0] * 0.9 + S.LCol[0] * 0.4), Math.min(1.5, S.ambS[1] * 0.9 + S.LCol[1] * 0.4), Math.min(1.5, S.ambS[2] * 0.9 + S.LCol[2] * 0.4)];
  drawMobs(VP, ex, ey, ez, mobLight, fogC, fogNear, fogFar, seed);
  drawZombies(VP, ex, ey, ez, mobLight, spot, S);                         // zumbis com skin pixelada e olhos acesos (zombies.js)
  drawWeapons(VP, ex, ey, ez, mobLight, fogC, fogNear, fogFar, seed);   // foguetes, galinhas voando, gancho (weapons.js)
  drawWeaponFlames(VP, ex, ey, ez, fogC, fogNear, fogFar, seed);         // fogo do molotov em pixels, como o da fogueira (weapons.js)
  drawPlayerModel(VP, ex, ey, ez, vmLight(P.x, P.y + 1, P.z, S), dt);   // terceira pessoa: o próprio jogador

  // água
  gl.useProgram(progWater);
  gl.uniform1f(UT.uSc, 0.125); gl.uniform1f(UT.uBias, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  gl.uniformMatrix4fv(UT.uVP, false, VP); gl.uniformMatrix4fv(UT.uLVP, false, LVP);
  gl.uniform3fv(UT.uL, S.L); gl.uniform3fv(UT.uLCol, S.LCol); gl.uniform3fv(UT.uAmbS, S.ambS);
  gl.uniform3fv(UT.uFogC, fogC); gl.uniform3fv(UT.uFogS, fogS); gl.uniform3fv(UT.uSun, S.sun);
  gl.uniform3fv(UT.uZen, S.zen); gl.uniform3fv(UT.uHor, S.hor); gl.uniform3fv(UT.uSunGlow, S.sunGlow);
  gl.uniform2f(UT.uFogR, fogNear, fogFar); gl.uniform2f(UT.uEyeXZ, ex, ez); gl.uniform1f(UT.uTime, gameTime); gl.uniform1f(UT.uSeed, seed); gl.uniform1f(UT.uCold, coldAmt); gl.uniform1f(UT.uWind, windAmt); gl.uniform1i(UT.uBio, 8); gl.uniform1f(UT.uEyeY, ey);
  for (let i = 0; i < vis.length; i += 4) {
    const s = vis[i]; if (!s.wvao) continue;
    gl.uniform3f(UT.uOff, vis[i + 1], vis[i + 2], vis[i + 3]);
    gl.bindVertexArray(s.wvao);
    gl.drawElements(gl.TRIANGLES, s.wcount, gl.UNSIGNED_INT, 0);
    tris += s.wcount / 3;
  }
  gl.depthMask(true);

  // fumaça das fornalhas e fogueiras + faíscas + chuva 3D
  if (ready) {
    SM2.emitT -= dt;
    if (SM2.emitT <= 0 && SM2.smokeList.length) {
      SM2.emitT = 0.18;
      for (const [fx2, fy2, fz2, fb] of SM2.smokeList) {
        if (SM2.pts.length < 110 && getBlock(fx2, fy2 + 1, fz2) === 0) {
          SM2.pts.push({
            x: fx2 + 0.5 + (Math.random() - 0.5) * 0.22, y: fy2 + (fb === 30 ? 0.72 : 1.06), z: fz2 + 0.5 + (Math.random() - 0.5) * 0.22,
            vx: 0.16 * windAmt + (Math.random() - 0.5) * 0.14, vy: 0.9 + Math.random() * 0.5, vz: 0.08 * windAmt + (Math.random() - 0.5) * 0.14,
            t: 0, max: 2.2 + Math.random() * 1.1, sz: fb === 30 ? 0.16 : 0.13
          });
        }
        if (fb === 30 && Math.random() < 0.65) spawnSpark(fx2 + 0.5, fy2 + 0.45, fz2 + 0.5, 1);
      }
    }
    if (rainAmt > 0.05 && !under) {
      updateRain(dt, ex, ey, ez, rainAmt);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      drawRain(VP, ex, ey, ez, rainAmt, { sx, sz, ux, uy, uz, seed, cold: coldAmt, S });
      gl.depthMask(true);
    }
    if (!under) drawBolts(VP, ex, ey, ez);                            // raios (rain.js)
    drawWeaponFx(VP, ex, ey, ez);                                     // fogo, penas, corda e buracos negros (weapons.js)
    if (snowFall > 0.05 && !under) {                                  // nevasca (rain.js)
      if (ready && locked) snowGrow(dt);
      updateSnow(dt, ex, ey, ez);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      drawSnow(VP, ex, ey, ez, snowFall, S);
      gl.depthMask(true);
    }
    const spk = window._sparks;
    if (SM2.pts.length || (spk && spk.length)) {
      gl.useProgram(progSmoke);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.uniformMatrix4fv(USM.uVP, false, VP);
      gl.uniform3f(USM.uR, sx, 0, sz); gl.uniform3f(USM.uU, ux, uy, uz);
      gl.uniform1f(USM.uSeed, seed); gl.uniform1f(USM.uCold, coldAmt);
      const sc = 0.55 * (1 - S.night * 0.7);
      gl.uniform3f(USM.uCol, sc + S.ambS[0] * 0.35, sc + S.ambS[1] * 0.35, sc + S.ambS[2] * 0.4);
      gl.bindVertexArray(smokeVAO);
      for (let i = SM2.pts.length - 1; i >= 0; i--) {
        const p = SM2.pts[i];
        p.t += dt;
        if (p.t >= p.max) { SM2.pts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const k = p.t / p.max;
        gl.uniform3f(USM.uPos, p.x - ex, p.y - ey, p.z - ez);
        gl.uniform1f(USM.uSz, p.sz + k * 0.34);
        gl.uniform1f(USM.uAlpha, Math.sin(Math.min(1, k * 4) * Math.PI * 0.5) * (1 - k) * 0.55);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      if (spk && spk.length) {
        gl.uniform3f(USM.uCol, 2.4, 1.15, 0.25);
        for (let i = spk.length - 1; i >= 0; i--) {
          const p = spk[i]; p.t += dt;
          if (p.t >= p.max) { spk.splice(i, 1); continue; }
          p.vy -= 2.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          const k = p.t / p.max;
          gl.uniform3f(USM.uPos, p.x - ex, p.y - ey, p.z - ez);
          gl.uniform1f(USM.uSz, p.sz * (1 - k * 0.6));
          gl.uniform1f(USM.uAlpha, (1 - k) * 0.95);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
      }
      gl.depthMask(true);
    }
  }

  // alvo, quebra, colocação e acendimento manual de fogo
  if (ready && locked) {
    if (touchMode) target = touchAim.active ? aimAt(touchAim.x, touchAim.y) : null;   // no celular a mira é o dedo
    else target = raycast(P.x, P.y + EYE, P.z, lfx, lfy, lfz, 6);
    breakCool -= dt;
    // animais: segurar/atacar bate no animal sob a mira se ele estiver mais perto que o bloco
    const aimD = (touchMode && touchAim.active) ? aimRay(touchAim.x, touchAim.y) : [lfx, lfy, lfz];
    const wpn = held === 0 && isWeapon(selItem());                  // arma na mão: o botão de quebrar dispara (weapons.js)
    const mobHit = held === 0 && !wpn ? pickMob(P.x, P.y + EYE, P.z, aimD[0], aimD[1], aimD[2], 3.6) : null;
    if (wpn) {
      brk = null; brkEl.style.display = 'none';
      weaponFire(selItem(), aimD);
    } else if (mobHit && (!target || mobHit.t <= (target.t || 0) + 0.05)) {
      brk = null; brkEl.style.display = 'none';
      if (attackCool <= 0) {
        attackCool = 0.42; attackMob(mobHit.m, mobDamage(), P.x, P.z);
        if (!creative && selTool() && selTool().k === 'sword' && invDamage(sel, 1)) toast('A espada quebrou!');
      }
    } else if (held === 0 && target) {
      const tb = getBlock(target.x, target.y, target.z);
      if (!brk || brk.x !== target.x || brk.y !== target.y || brk.z !== target.z) brk = { x: target.x, y: target.y, z: target.z, p: 0 };
      if (breakCool <= 0) {
        // criativo: o 1º bloco leva 1 s; com o botão ainda apertado os próximos saem rápido. Sobrevivência: cada bloco tem o seu tempo (dureza e ferramenta)
        const bt = creative ? (HARD[tb] === 0 ? 0 : breakChain ? 0.16 : 1.0) : breakTime(tb, selTool());
        brk.p += bt <= 0 ? 1 : dt / bt;
        brkFxT -= dt;
        if (brkFxT <= 0 && brk.p < 1 && bt > 0.15) { brkFxT = 0.17; spawnDebris(brk.x, brk.y, brk.z, tb, 2); sndTick(tb); }
        if (brk.p >= 1) { mineBlock(brk.x, brk.y, brk.z); brk = null; breakChain = true; breakCool = 0.03; }
      }
      brkEl.style.display = 'none';                                                    // sem barrinha: o progresso aparece nas rachaduras do bloco
    } else if (held === 3 && target && selItem() === 106) {
      const offHit = MD.alt[getBlock(target.x, target.y, target.z)] === 30;   // mirando uma fogueira apagada: reacende ela
      const ix = offHit ? target.x : target.px, iy = offHit ? target.y : target.py, iz = offHit ? target.z : target.pz;
      if (rainExposed(ix, iy, iz)) { if (!ignite || ignite.p > 0) toast('Está chovendo aqui: o fogo não pega'); ignite = { x: ix, y: iy, z: iz, p: -1 }; held = -1; }
      else {
      if (!ignite || ignite.x !== ix || ignite.y !== iy || ignite.z !== iz) ignite = { x: ix, y: iy, z: iz, p: 0 };
      ignite.p += dt / (creative ? 0.35 : 1.05);
      ignSndT -= dt;
      if (ignSndT <= 0) { ignSndT = 0.16; puff(2400, 0.07, 0.25, 2.0); spawnSpark(ix + 0.5, iy + 0.05, iz + 0.5, 4); }
      brkEl.style.display = 'block'; brkBar.style.background = '#ff8c38'; brkBar.style.width = Math.min(100, ignite.p * 100) + '%';
      if (ignite.p >= 1) {
        if (getBlock(ix, iy, iz) === 0 || isPlant(getBlock(ix, iy, iz)) || MD.alt[getBlock(ix, iy, iz)] === 30) setBlock(ix, iy, iz, 30);
        spawnSpark(ix + 0.5, iy + 0.2, iz + 0.5, 18);
        puff(900, 0.28, 0.6, 0.7);
        toast('Fogueira acesa!');
        if (!creative && invDamage(sel, 1)) toast('O acendedor gastou');   // gasta um uso (criativo: infinito)
        ignite = null; held = -1; brkEl.style.display = 'none'; brkBar.style.background = '#ffd98a';
      }
      }
    } else { brk = null; ignite = null; brkEl.style.display = 'none'; }
    if (held === 2 && selItem() !== 129 && selItem() !== 130 && !(target && useBlock(target, true))) { holdT -= dt; if (holdT <= 0) { placeBlock(); holdT = 0.2; } }
  } else { target = null; }
  if (brk && brk.p > 0.02 && brk.p < 1 && held === 0) drawCrack(VP, ex, ey, ez, brk);
  if (target) {
    gl.useProgram(progLine);
    gl.uniformMatrix4fv(UL.uVP, false, VP);
    gl.uniform3f(UL.uOff, target.x - ex, target.y - ey, target.z - ez);
    gl.bindVertexArray(lineVAO);
    gl.drawArrays(gl.LINES, 0, 24);
  }
  if (!camMode) drawViewModel(dt, aspect, vmLight(ex, ey, ez, S));     // mão e item em primeira pessoa (viewmodel.js)
  postResolve(VP, S, under, skyRain, coldAmt, seed, aspect);     // bloom + raios de luz + grading, na tela
  gl.disable(gl.BLEND);
  gl.bindVertexArray(null);

  if (now - lastDbg > 250) {
    lastDbg = now;
    updateGadget();
    let loaded = 0, meshed = 0;
    for (const c of chunks.values()) { if (c.data) loaded++; if (c.secs.length) meshed++; }
    const hour = ((timeA / (Math.PI * 2) * 24 + 6) % 24 + 24) % 24;
    const hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
    dbg.textContent = 'FPS ' + fps + '   ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + (dayPaused ? ' (pausado)' : '') +
      '   ' + (creative ? 'CRIATIVO' : 'SOBREVIVÊNCIA') + ' · ' + (snowZone > 0.5 ? (snowClear > 0.5 ? 'Noite limpa e gelada' : 'Nevasca (região de neve)') : dryZone > 0.5 && weatherMode === 2 ? 'Seco (deserto)' : WEATHER_NAMES[weatherMode]) +
      '\nXYZ ' + P.x.toFixed(1) + ' ' + P.y.toFixed(1) + ' ' + P.z.toFixed(1) +
      '\nChunks ' + loaded + ' (malha ' + meshed + ')  Dist ' + R + '  FOV ' + fovBase +
      '\nSeções ' + drawn + '  Triângulos ' + (tris | 0).toLocaleString() +
      '\nQualidade ' + Q.tag + ' · res ' + Math.round(Q.scale * 100) + '%\nSombras ' + (useShadow ? 'on' : 'off') + '  Workers ' + NW + '  Fila ' + inflight + (P.fly ? '\nVOANDO' : '');
  }
}
requestAnimationFrame(frame);
