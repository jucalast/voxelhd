'use strict';
/* lightvol.js — volume 3D de luz para iluminação suave (sem degraus por bloco).
   Cada chunk malhado traz do worker um bloco de 16×H×16 células (R = luz de bloco, G = luz do céu). Aqui elas vão para uma textura 3D
   RG8 toroidal de 256×H×256 (16×16 chunks): o chunk (cx, cz) ocupa o espaço (cx & 15, cz & 15). Com filtro linear, o fragment shader
   lê a luz na posição exata do pixel e ela varia continuamente entre uma célula e outra. Vale para os chunks a até 7 chunks do
   jogador (112 blocos); mais longe o shader usa a luz por face que já vem no vértice. */
const LV = { tex: gl.createTexture(), slotCh: new Array(256).fill(null), slotVer: new Int32Array(256) };
gl.bindTexture(gl.TEXTURE_3D, LV.tex);
gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RG8, 256, H, 256);
gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT);
gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);
// cor da vegetação por coluna (mundos com biomas): R = seco 1..255 (0 = mundo clássico, usa a variação antiga), G = frio, B = pântano (água verde). Unidade 8.
LV.bio = gl.createTexture(); LV.bioZero = new Uint8Array(16 * 16 * 4);
gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, LV.bio);
gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 256, 256);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
gl.activeTexture(gl.TEXTURE0);

// envia para a GPU os chunks ao redor que ainda não estão (ou estão desatualizados) no volume
function lightVolSync(pcx, pcz) {
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_3D, LV.tex);
  for (let dz = -7; dz <= 7; dz++) for (let dx = -7; dx <= 7; dx++) {
    const ch = chunks.get(key(pcx + dx, pcz + dz));
    if (!ch || !ch.light) continue;
    const slot = ((ch.cz & 15) << 4) | (ch.cx & 15);
    if (LV.slotCh[slot] === ch && LV.slotVer[slot] === ch.lightVer) continue;
    gl.texSubImage3D(gl.TEXTURE_3D, 0, (ch.cx & 15) * 16, 0, (ch.cz & 15) * 16, 16, H, 16, gl.RG, gl.UNSIGNED_BYTE, ch.light);
    gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, LV.bio);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, (ch.cx & 15) * 16, (ch.cz & 15) * 16, 16, 16, gl.RGBA, gl.UNSIGNED_BYTE, ch.bio || LV.bioZero);
    gl.activeTexture(gl.TEXTURE3);
    LV.slotCh[slot] = ch; LV.slotVer[slot] = ch.lightVer;
  }
}
