'use strict';
/* gl.js — Contexto WebGL2 e helpers de programa/uniformes */
/* ---------------------------------------------------------------------
   WebGL2
   --------------------------------------------------------------------- */
const canvas = document.getElementById('gl');
const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
if (!gl) {
  document.getElementById('status').textContent = 'Seu navegador não suporta WebGL2.';
  showFatal('WebGL2 indisponível', 'Este jogo precisa de WebGL2. Atualize o navegador ou ative a aceleração de hardware.');
  throw new Error('no webgl2');
}
let contextLost = false;
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); contextLost = true;
  try { if (ready) saveCurrentWorld(false); } catch (err) { /* ainda não inicializado */ }
  showFatal('A placa de vídeo interrompeu o jogo', 'O contexto gráfico foi perdido (pouca memória de vídeo ou driver). Seu mundo foi salvo; recarregue para continuar.');
});
canvas.addEventListener('webglcontextrestored', () => location.reload());

function program(vs, fs) {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('Shader ' + (t === gl.VERTEX_SHADER ? 'de vértice' : 'de fragmento') + ': ' + gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link do programa: ' + gl.getProgramInfoLog(p));
  return p;
}
function uniforms(p, names) { const o = {}; for (const n of names) o[n] = gl.getUniformLocation(p, n); return o; }
