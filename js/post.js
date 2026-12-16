'use strict';
/* post.js — pós-processamento cinematográfico.
   A cena é desenhada em HDR (RGBA16F). Aqui acontece, nesta ordem:
   1. bloom por cadeia de reduções/ampliações (lanternas, janelas e superfícies ao sol "brilham")
   2. raios de luz do sol em espaço de tela (feixes atravessando as janelas)
   3. grading quente (balanço de branco, sombras marrons, realces cor de creme), vinheta, gamma e dither
   Sem HDR na placa (HDR_OK falso), nada disto roda e os shaders da cena fazem o grading antigo. */
const POST = { on: HDR_OK, scene: null, lv: [], shaft: null, LEVELS: 5 };

const POST_VS = `#version 300 es
out vec2 vUV;
void main(){ vec2 p = vec2(float((gl_VertexID & 1) * 4 - 1), float((gl_VertexID >> 1) * 4 - 1)); vUV = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

let progPDown = null, progPUp = null, progPShaft = null, progPComp = null, UPD = null, UPU = null, UPS = null, UPC = null;
if (POST.on) {
  // redução 2x (5 taps); na primeira passada corta o que não passa do limiar, com joelho suave
  progPDown = program(POST_VS, `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uThr, uKnee;
in vec2 vUV; out vec4 o;
vec3 pre(vec3 c){
  if (uThr <= 0.0) return c;
  c = min(c, vec3(24.0));
  float l = max(c.r, max(c.g, c.b));
  float s = clamp(l - uThr + uKnee, 0.0, 2.0 * uKnee); s = s * s / (4.0 * uKnee + 1e-4);
  return c * (max(s, l - uThr) / max(l, 1e-4));
}
void main(){
  vec3 c = pre(texture(uSrc, vUV).rgb) * 4.0;
  c += pre(texture(uSrc, vUV + vec2(-1.0, -1.0) * uTexel).rgb);
  c += pre(texture(uSrc, vUV + vec2( 1.0, -1.0) * uTexel).rgb);
  c += pre(texture(uSrc, vUV + vec2(-1.0,  1.0) * uTexel).rgb);
  c += pre(texture(uSrc, vUV + vec2( 1.0,  1.0) * uTexel).rgb);
  o = vec4(c / 8.0, 1.0);
}`);
  // ampliação 2x em tenda (8 taps), somada ao nível de cima por blend aditivo
  progPUp = program(POST_VS, `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uGain;
in vec2 vUV; out vec4 o;
void main(){
  vec3 c = texture(uSrc, vUV + vec2(-2.0, 0.0) * uTexel).rgb;
  c += texture(uSrc, vUV + vec2(-1.0,  1.0) * uTexel).rgb * 2.0;
  c += texture(uSrc, vUV + vec2( 0.0,  2.0) * uTexel).rgb;
  c += texture(uSrc, vUV + vec2( 1.0,  1.0) * uTexel).rgb * 2.0;
  c += texture(uSrc, vUV + vec2( 2.0,  0.0) * uTexel).rgb;
  c += texture(uSrc, vUV + vec2( 1.0, -1.0) * uTexel).rgb * 2.0;
  c += texture(uSrc, vUV + vec2( 0.0, -2.0) * uTexel).rgb;
  c += texture(uSrc, vUV + vec2(-1.0, -1.0) * uTexel).rgb * 2.0;
  o = vec4(c / 12.0 * uGain, 1.0);
}`);
  // raios de luz: borrão radial em direção ao sol sobre o que está claro (janela, céu, sol)
  progPShaft = program(POST_VS, `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uSun;
in vec2 vUV; out vec4 o;
const int N = 30;
void main(){
  vec2 d = (vUV - uSun) * (0.95 / float(N));
  vec2 uv = vUV; vec3 acc = vec3(0.0); float w = 1.0;
  for (int i = 0; i < N; i++) {
    uv -= d;
    float inb = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    acc += texture(uSrc, uv).rgb * w * inb;
    w *= 0.955;
  }
  o = vec4(acc / float(N), 1.0);
}`);
  progPComp = program(POST_VS, `#version 300 es
precision highp float;
uniform sampler2D uScene, uBloom, uShaft;
uniform float uBloomK, uShaftK, uExposure, uVig, uAsp, uCine;
uniform vec3 uShaftCol;
in vec2 vUV; out vec4 o;
${GLSL_COMMON}
${GLSL_GRADE_LEGACY}
vec3 cine(vec3 c){
  c *= uExposure;
  c *= mix(vec3(1.02, 1.0, 0.96), vec3(1.0), uCold);                              // balanço de branco quente (some no frio)
  c = aces(c * 1.05);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = max(mix(vec3(l), c, mix(0.86, 0.76, uCold)), 0.0);                          // cor levemente dessaturada
  c *= mix(vec3(1.04, 0.99, 0.94), vec3(1.0), smoothstep(0.0, 0.45, l)) * mix(1.0, 0.97, uCold);   // sombras marrons (tingidas, sem levantar o preto)
  c = max(c - 0.004, 0.0) / 0.996;                                                // pé da curva: pretos de verdade, sem véu cinza
  c *= mix(vec3(1.0), vec3(1.02, 1.0, 0.96), smoothstep(0.35, 1.0, l));            // realces cor de creme
  c *= mix(vec3(1.0), vec3(0.92, 0.97, 1.06), uCold * 0.6);
  c = clamp(c, 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.28);                                      // contraste em S
  vec2 q = (vUV - 0.5) * vec2(uAsp, 1.0);
  c *= 1.0 - uVig * smoothstep(0.30, 0.95, length(q));
  float g = fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898, 78.233))) * 43758.5453);
  c = pow(c, vec3(1.0 / 2.2));
  c += (g - 0.5) * 0.010;
  return floor(c * 128.0 + g) / 128.0;
}
void main(){
  vec3 c = texture(uScene, vUV).rgb;
  if (uCine > 0.5) {
    c += texture(uBloom, vUV).rgb * uBloomK + texture(uShaft, vUV).rgb * uShaftCol * uShaftK;
    o = vec4(cine(c), 1.0);
  } else o = vec4(grade(c), 1.0);
}`);
  UPD = uniforms(progPDown, ['uSrc', 'uTexel', 'uThr', 'uKnee']);
  UPU = uniforms(progPUp, ['uSrc', 'uTexel', 'uGain']);
  UPS = uniforms(progPShaft, ['uSrc', 'uSun']);
  UPC = uniforms(progPComp, ['uScene', 'uBloom', 'uShaft', 'uBloomK', 'uShaftK', 'uExposure', 'uVig', 'uAsp', 'uCine', 'uShaftCol', 'uSeed', 'uCold']);
}

function postTarget(w, h, withDepth) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  let depth = null;
  if (withDepth) {
    depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  }
  return { tex, fbo, depth, w, h };
}
function postFree(t) { if (!t) return; gl.deleteFramebuffer(t.fbo); gl.deleteTexture(t.tex); if (t.depth) gl.deleteRenderbuffer(t.depth); }

function postAlloc(w, h) {
  postFree(POST.scene); POST.lv.forEach(postFree); postFree(POST.shaft);
  POST.scene = postTarget(w, h, true);
  POST.lv = [];
  let lw = w, lh = h;
  for (let i = 0; i < POST.LEVELS; i++) {
    lw = Math.max(1, (lw + 1) >> 1); lh = Math.max(1, (lh + 1) >> 1);
    POST.lv.push(postTarget(lw, lh, false));
  }
  POST.shaft = postTarget(POST.lv[1].w, POST.lv[1].h, false);       // raios em 1/4 da resolução
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

// começa o quadro: a cena passa a ser desenhada no alvo HDR (ou direto na tela, sem HDR)
function postBegin(w, h) {
  if (!POST.on) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); return; }
  if (!POST.scene || POST.scene.w !== w || POST.scene.h !== h) postAlloc(w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, POST.scene.fbo);
}

// posição do sol na tela (uv) e o quanto os raios devem aparecer (0 = nada)
function postSun(VP, S, under, rain) {
  const X = S.sun[0] * 100, Y = S.sun[1] * 100, Z = S.sun[2] * 100;
  const cw = VP[3] * X + VP[7] * Y + VP[11] * Z + VP[15];
  if (cw <= 0.01 || under || S.sy < 0.0) return null;
  const u = (VP[0] * X + VP[4] * Y + VP[8] * Z + VP[12]) / cw * 0.5 + 0.5;
  const v = (VP[1] * X + VP[5] * Y + VP[9] * Z + VP[13]) / cw * 0.5 + 0.5;
  const off = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2;                  // 1 = na borda da tela
  const k = sstep(0.0, 0.10, S.sy) * (1 - rain) * (1 - sstep(1.0, 2.4, off));
  return k > 0.003 ? { u, v, k } : null;
}

function postDraw(prog) { gl.useProgram(prog); gl.drawArrays(gl.TRIANGLES, 0, 3); }
function postBind(unit, tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }

// fim do quadro: bloom + raios + grading, escrevendo na tela
function postResolve(VP, S, under, rain, cold, seed, aspect) {
  if (!POST.on || !POST.scene) return;
  const sc = POST.scene, L = POST.lv, cine = !!OPT.cine;
  const sun = cine && Q.name !== 'low' ? postSun(VP, S, under, rain) : null;
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  gl.bindVertexArray(emptyVAO);
  if (cine) {
    // 1) limiar + redução para 1/2, depois 1/4 ... 1/32
    for (let i = 0; i < L.length; i++) {
      const src = i === 0 ? sc : L[i - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, L[i].fbo); gl.viewport(0, 0, L[i].w, L[i].h);
      gl.useProgram(progPDown); postBind(0, src.tex); gl.uniform1i(UPD.uSrc, 0);
      gl.uniform2f(UPD.uTexel, 1 / src.w, 1 / src.h);
      gl.uniform1f(UPD.uThr, i === 0 ? 1.35 : 0.0); gl.uniform1f(UPD.uKnee, 0.5);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // 2) raios de luz, a partir do nível 0 ainda sem as ampliações
    if (sun) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, POST.shaft.fbo); gl.viewport(0, 0, POST.shaft.w, POST.shaft.h);
      gl.useProgram(progPShaft); postBind(0, L[0].tex); gl.uniform1i(UPS.uSrc, 0); gl.uniform2f(UPS.uSun, sun.u, sun.v);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // 3) ampliações somadas: o brilho largo e o brilho estreito se juntam no nível 0
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = L.length - 2; i >= 0; i--) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, L[i].fbo); gl.viewport(0, 0, L[i].w, L[i].h);
      gl.useProgram(progPUp); postBind(0, L[i + 1].tex); gl.uniform1i(UPU.uSrc, 0);
      gl.uniform2f(UPU.uTexel, 1 / L[i + 1].w, 1 / L[i + 1].h); gl.uniform1f(UPU.uGain, 0.5);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
  }
  // composição final na tela
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, sc.w, sc.h);
  gl.useProgram(progPComp);
  postBind(0, sc.tex); gl.uniform1i(UPC.uScene, 0);
  postBind(1, L[0].tex); gl.uniform1i(UPC.uBloom, 1);
  postBind(2, POST.shaft.tex); gl.uniform1i(UPC.uShaft, 2);
  const g = S.sunGlow, gm = Math.max(g[0], g[1], g[2], 0.001);
  gl.uniform3f(UPC.uShaftCol, 0.5 * g[0] / gm + 0.5, 0.5 * g[1] / gm + 0.42, 0.5 * g[2] / gm + 0.30);   // cor do sol puxada para o creme
  gl.uniform1f(UPC.uBloomK, cine ? 0.26 : 0); gl.uniform1f(UPC.uShaftK, sun ? sun.k * 0.55 : 0);
  gl.uniform1f(UPC.uExposure, 1.04); gl.uniform1f(UPC.uVig, 0.34); gl.uniform1f(UPC.uAsp, aspect);
  gl.uniform1f(UPC.uCine, cine ? 1 : 0); gl.uniform1f(UPC.uSeed, seed); gl.uniform1f(UPC.uCold, cold);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  for (let u = 2; u >= 0; u--) postBind(u, null);                   // solta as texturas: o próximo quadro desenha no alvo da cena
  gl.activeTexture(gl.TEXTURE0);
}
