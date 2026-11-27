'use strict';
/* gl.js — Contexto WebGL2 e helpers de programa/uniformes */
/* ---------------------------------------------------------------------
   WebGL2
   --------------------------------------------------------------------- */
const canvas = document.getElementById('gl');
const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
if (!gl) { document.getElementById('status').textContent = 'Seu navegador não suporta WebGL2.'; throw new Error('no webgl2'); }

function program(vs, fs) {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}
function uniforms(p, names) { const o = {}; for (const n of names) o[n] = gl.getUniformLocation(p, n); return o; }
