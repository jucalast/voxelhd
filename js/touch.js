'use strict';
/* touch.js — controles de toque SEM botões na tela (só a barra de itens aparece).
   • lado esquerdo : arrastar = andar (joystick invisível; arrastar bem longe = correr)
                     toque rápido = pular · duplo toque = voar/pousar
   • lado direito  : arrastar = olhar · toque = colocar bloco ONDE ESTÁ O DEDO · segurar = quebrar o bloco sob o dedo
   • barra de itens: toque = escolher · tocar no item já escolhido = inventário · segurar = menu de pausa */

// base da câmera, atualizada a cada quadro em main.js (usada para mirar com o dedo)
const cam = { f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0], tan: 0.7, asp: 1.7 };
const touchAim = { active: false, x: 0, y: 0 };            // dedo que está quebrando (mira = posição dele)
const TOUCH = { LONG_MS: 300, MOVE_PX: 10, JOY_R: 55, SPRINT_R: 1.6, DEAD_PX: 8, DOUBLE_MS: 350, HOTBAR_MENU_MS: 600 };
const touches = new Map();                                  // id do toque -> estado
let joyTouch = null, lastLeftTap = 0;

/* ---------- mira: raio da câmera passando pelo ponto da tela ---------- */
function aimRay(cx, cy) {
  const nx = (cx / window.innerWidth) * 2 - 1, ny = 1 - (cy / window.innerHeight) * 2;
  const k = nx * cam.tan * cam.asp, m = ny * cam.tan;
  const d = [cam.f[0] + cam.r[0] * k + cam.u[0] * m, cam.f[1] + cam.r[1] * k + cam.u[1] * m, cam.f[2] + cam.r[2] * k + cam.u[2] * m];
  const l = Math.hypot(d[0], d[1], d[2]);
  return [d[0] / l, d[1] / l, d[2] / l];
}
function aimAt(cx, cy) {
  const d = aimRay(cx, cy);
  return raycast(P.x, P.y + EYE, P.z, d[0], d[1], d[2], 6);
}

const leftZone = (x) => x < window.innerWidth * 0.42;
function toggleFly() { P.fly = !P.fly; P.vy = 0; toast(P.fly ? 'Voando' : 'Andando'); }
function setBreakPos(x, y) {                                // barra de progresso aparece sobre o dedo
  const s = document.documentElement.style;
  s.setProperty('--bx', x + 'px'); s.setProperty('--by', Math.max(20, y - 46) + 'px');
}

/* ---------- máquina de gestos ---------- */
function touchStart(id, x, y, now) {
  const st = { id, sx: x, sy: y, x, y, t0: now, moved: false, kind: 'pending', timer: null };
  if (leftZone(x) && joyTouch === null) { st.kind = 'move'; joyTouch = id; }
  else st.timer = setTimeout(() => startBreak(st), TOUCH.LONG_MS);
  touches.set(id, st);
}
function startBreak(st) {                                   // dedo parado por LONG_MS = quebrar
  if (touches.get(st.id) !== st || st.kind !== 'pending' || st.moved) return;
  st.kind = 'break';
  touchAim.active = true; touchAim.x = st.x; touchAim.y = st.y; setBreakPos(st.x, st.y);
  target = aimAt(st.x, st.y);
  if (selItem() === 106) held = 3;                          // acendedor: segurar acende a fogueira
  else { held = 0; if (creative && target) { mineBlock(target.x, target.y, target.z); breakCool = 0.18; } }
  if (navigator.vibrate) navigator.vibrate(12);
}
function touchMove(id, x, y) {
  const st = touches.get(id); if (!st) return;
  const dx = x - st.x, dy = y - st.y;
  st.x = x; st.y = y;
  if (st.kind === 'move') {
    const ddx = x - st.sx, ddy = y - st.sy, d = Math.hypot(ddx, ddy), R = TOUCH.JOY_R;
    if (d > TOUCH.MOVE_PX) st.moved = true;
    if (d < TOUCH.DEAD_PX) { joyX = 0; joyY = 0; tSprint = false; }
    else {
      const k = Math.min(1, (d - TOUCH.DEAD_PX) / (R - TOUCH.DEAD_PX));
      joyX = ddx / d * k; joyY = ddy / d * k;
      tSprint = joyY < -0.5 && d > R * TOUCH.SPRINT_R;      // empurrar bem longe para frente = correr
    }
    return;
  }
  if (st.kind === 'pending' && Math.hypot(x - st.sx, y - st.sy) > TOUCH.MOVE_PX) {
    st.moved = true; clearTimeout(st.timer); st.kind = 'look';
  }
  if (st.kind === 'look') {
    const s = 0.0042 * (fovCur / 72) * OPT.sens;
    P.yaw -= dx * s;
    P.pitch = Math.max(-1.55, Math.min(1.55, P.pitch - dy * s));
  } else if (st.kind === 'break') {
    touchAim.x = x; touchAim.y = y; setBreakPos(x, y);      // a mira acompanha o dedo
  }
}
function touchEnd(id, now, cancelled) {
  const st = touches.get(id); if (!st) return;
  clearTimeout(st.timer); touches.delete(id);
  if (st.kind === 'move') {
    joyTouch = null; joyX = 0; joyY = 0; tSprint = false;
    if (!cancelled && !st.moved && now - st.t0 < TOUCH.LONG_MS) {         // toque rápido: pula; duplo toque: voa
      if (now - lastLeftTap < TOUCH.DOUBLE_MS) { toggleFly(); lastLeftTap = 0; }
      else { lastLeftTap = now; tJump = true; setTimeout(() => { tJump = false; }, 140); }
    }
  } else if (st.kind === 'pending') {
    if (!cancelled && !st.moved) tapPlace(st.x, st.y);                    // toque: coloca onde está o dedo
  } else if (st.kind === 'break') {
    held = -1; brk = null; ignite = null; touchAim.active = false;
    brkEl.style.display = 'none'; brkBar.style.background = '#ffd98a';
  }
}
function tapPlace(x, y) {
  target = aimAt(x, y);
  if (target || selItem() === 129) placeBlock(aimRay(x, y));      // balde vazio pode pegar água sem alvo sólido
}

/* ---------- ligação com os eventos do navegador ---------- */
if (typeof canvas !== 'undefined' && canvas.addEventListener) {
  const run = (e, fn) => {
    if (!locked || !touchMode) return;
    e.preventDefault();                                     // evita rolagem, zoom e cliques "fantasma" do mouse
    const now = performance.now();
    for (const t of e.changedTouches) fn(t, now);
  };
  canvas.addEventListener('touchstart', (e) => run(e, (t, now) => touchStart(t.identifier, t.clientX, t.clientY, now)), { passive: false });
  canvas.addEventListener('touchmove', (e) => run(e, (t) => touchMove(t.identifier, t.clientX, t.clientY)), { passive: false });
  canvas.addEventListener('touchend', (e) => run(e, (t, now) => touchEnd(t.identifier, now, false)), { passive: false });
  canvas.addEventListener('touchcancel', (e) => run(e, (t, now) => touchEnd(t.identifier, now, true)), { passive: false });
}

// barra de itens: segurar abre o menu de pausa (o "toque de novo no item escolhido" fica em ui.js)
function openPauseMenu() {
  if (!locked) return;
  locked = false; document.body.classList.remove('playing');
  menu.style.display = 'flex'; saveCurrentWorld(false); showScreen('main');
}
if (typeof hotbar !== 'undefined' && hotbar.addEventListener) {
  let hbTimer = 0, hbLong = false;
  hotbar.addEventListener('touchstart', () => {
    hbLong = false; clearTimeout(hbTimer);
    hbTimer = setTimeout(() => { hbLong = true; openPauseMenu(); }, TOUCH.HOTBAR_MENU_MS);
  }, { passive: true });
  const stop = () => clearTimeout(hbTimer);
  hotbar.addEventListener('touchend', stop); hotbar.addEventListener('touchmove', stop); hotbar.addEventListener('touchcancel', stop);
  hotbar.addEventListener('click', (e) => { if (hbLong) { e.stopPropagation(); e.preventDefault(); hbLong = false; } }, true);   // engole o clique depois de segurar
}

// dicas dos gestos na primeira vez que se joga com toque
function showTouchHelp() {
  const box = document.getElementById('touch-help'); if (!box) return;
  let seen = false; try { seen = localStorage.getItem('voxelhd.touchhelp') === '1'; } catch (e) { /* ignora */ }
  if (seen) return;
  box.style.display = 'flex';
  const close = (e) => {
    e.preventDefault(); e.stopPropagation(); box.style.display = 'none';
    try { localStorage.setItem('voxelhd.touchhelp', '1'); } catch (er) { /* ignora */ }
  };
  box.addEventListener('touchend', close, { once: true, passive: false });
  box.addEventListener('click', close, { once: true });
}
