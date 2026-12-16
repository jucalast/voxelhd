'use strict';
/* shaders.js — Shaders GLSL e programas (mundo, sombra, água, céu, fumaça) */
const GLSL_COMMON = `
const vec3 NRM[7] = vec3[7](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1),vec3(0,1,0));
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
`;
// grading limpo e fresco: cores puras e bonitas, contraste suave, suporte a dias frios
const GLSL_GRADE_LEGACY = `
uniform float uSeed;
uniform float uCold;
vec3 grade(vec3 c){
  c = aces(c * 1.02);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = max(mix(vec3(l), c, mix(0.90, 0.72, uCold)), 0.0);                         // cores um pouco dessaturadas (clima de mundo abandonado)
  vec3 tint = mix(vec3(1.03, 1.0, 0.95), vec3(1.01, 1.0, 0.98), smoothstep(0.12, 0.78, l));
  c *= mix(tint, vec3(0.88, 0.95, 1.06), uCold * 0.55);
  c.g -= max(c.g - max(c.r, c.b), 0.0) * 0.26;
  c = clamp(c, 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.10);
  float g = fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898, 78.233))) * 43758.5453);
  c = pow(c, vec3(1.0 / 2.2));
  c += (g - 0.5) * 0.010;
  return floor(c * 128.0 + g) / 128.0;
}
`;
// com HDR, os shaders da cena escrevem cor linear crua (pode passar de 1.0); o grading acontece em post.js
const GLSL_GRADE = HDR_OK ? `
uniform float uSeed;
uniform float uCold;
vec3 grade(vec3 c){ return c; }
` : GLSL_GRADE_LEGACY;
const WORLD_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPos;
layout(location=1) in vec4 aData;
uniform float uSc; uniform float uBias;   // uSc: 1/8 (cubos) ou 1/64 (móveis, 16 bits); uBias: deslocamento das posições dos móveis (podem sair do bloco)
uniform mat4 uVP; uniform mat4 uLVP; uniform vec3 uOff; uniform vec3 uL; uniform vec2 uEyeXZ; uniform float uTime; uniform float uWind; uniform float uWindT; uniform vec3 uShOff;
out vec2 vUV; flat out float vLayer; flat out int vFace; flat out float vSky; flat out float vBL; out float vAO; out vec3 vRel; out vec4 vSh;
${GLSL_COMMON}
void main(){
  int fw = int(aPos.w + 0.5);
  int f = fw & 7;                 // bits 0-2: face
  vSky = float((fw >> 3) & 3);    // bits 3-4: nivel de ceu (0 exposta ... 3 muito coberta)
  vBL = float(fw >> 5);           // bits 5-7: luz de bloco propagada (0..7)
  vec3 lp = (aPos.xyz - vec3(uBias)) * uSc;     // posições/UV chegam em oitavos (cubos) ou 64avos de bloco (móveis)
  vec2 aUV = aData.xy * uSc;
  float ao = aData.w / 255.0, lay = aData.z;
  if (f == 6) {
float t = aUV.y, seed = aData.w / 255.0;
if (lay > 32.5 && lay < 33.5) {              // fogueira em X: chamas dançam sem deslocar a lenha
  ao = 1.0;
  vec2 pw = uEyeXZ + uOff.xz + lp.xz;
  float fl = sin(uTime * 6.5 + pw.x * 2.0 + pw.y * 2.0) * 0.07 * t;
  lp.xz += vec2(fl, -fl * 0.7);
} else {                                     // plantas: vento com rajadas (mais forte na chuva)
  ao = 0.5 + 0.5 * t;
  lp.y = (lp.y - t) + t * (0.76 + 0.44 * fract(seed * 3.1));
  lp.xz += vec2(seed - 0.5, fract(seed * 7.3) - 0.5) * 0.34;
  vec2 pw = uEyeXZ + uOff.xz + lp.xz;
  float gust = sin(uWindT * 1.85 + pw.x * 0.28 + pw.y * 0.22) * 0.7 + 0.3 * sin(uTime * 0.7 - pw.x * 0.14 + pw.y * 0.19);
  float flutter = sin(uWindT * 4.2 + pw.x * 1.3 + pw.y * 1.1 + seed * 6.28) * 0.28;
  float bend = (gust + flutter) * 0.18 * uWind * (t * t);
  lp.xz += vec2(bend, bend * 0.52);
  lp.y -= abs(bend) * 0.18;
}
  } else if (lay > 6.5 && lay < 7.5) {           // folhas balançando ao vento
vec2 pw = uEyeXZ + uOff.xz + lp.xz;
float gust = sin(uWindT * 1.7 + pw.x * 0.45 + pw.y * 0.38 + lp.y * 0.35);
float leaf = sin(uWindT * 3.8 + pw.x * 1.7 + pw.y * 1.4 + lp.y * 1.2);
lp += vec3(gust * 0.036 + leaf * 0.014, leaf * 0.018, gust * 0.028 + cos(uTime * 2.1 + pw.y) * 0.014) * uWind;
  }
  vec3 p = lp + uOff;
  gl_Position = uVP * vec4(p, 1.0);
  vUV = vec2(aUV.x, -aUV.y); vLayer = lay; vFace = f; vAO = ao; vRel = p;
  float nl = clamp(dot(NRM[f], uL), 0.0, 1.0), slope = sqrt(1.0 - nl * nl);
  vSh = uLVP * vec4(p + uShOff + NRM[f] * (0.06 + 0.22 * slope), 1.0);   // uShOff: deslocamento da camera desde que o mapa foi desenhado
}`;
const progWorld = program(WORLD_VS, `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow; precision highp sampler3D;
uniform sampler2DArray uTex, uNorm; uniform sampler2DShadow uShadow; uniform sampler3D uLV; uniform sampler2D uBio; uniform float uEyeY;
uniform vec3 uL, uLCol, uAmbS, uAmbG, uFogC, uFogS, uSun; uniform vec2 uFogR, uEyeXZ; uniform float uShOn, uShTexel, uTime, uWet, uAdapt, uDark, uDayK; uniform vec4 uPom; // uWet = chão molhado (0..1). uPom = passos max, passos min, distancia, passos autossombra
uniform vec4 uLights[8]; uniform int uLightN; uniform vec4 uSpot; uniform vec3 uSpotD;   // uSpot: lanterna tática (posição relativa ao olho, força; 0 = desligada)
in vec2 vUV; flat in float vLayer; flat in int vFace; flat in float vSky; flat in float vBL; in float vAO; in vec3 vRel; in vec4 vSh;
out vec4 o;
${GLSL_COMMON}
${GLSL_GRADE}
const vec3 TAN[4] = vec3[4](vec3(0,0,1), vec3(0,0,1), vec3(1,0,0), vec3(1,0,0));
const vec3 BIT[4] = vec3[4](vec3(0,1,0), vec3(1,0,0), vec3(0,1,0), vec3(0,1,0));
float shadowTerm(float ndg){
  float tanA = min(sqrt(max(1.0 - ndg * ndg, 0.0)) / max(ndg, 0.15), 6.0);
  float bias = 0.0006 + 0.0005 * tanA;
  vec3 sp = vSh.xyz / vSh.w * 0.5 + 0.5;
  if (sp.x < 0.0 || sp.x > 1.0 || sp.y < 0.0 || sp.y > 1.0 || sp.z > 1.0) return 1.0;
  float s = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
s += texture(uShadow, vec3(sp.xy + vec2(float(i), float(j)) * uShTexel, sp.z - bias));
  s /= 9.0;
  vec2 e = abs(sp.xy - 0.5) * 2.0;
  return mix(s, 1.0, smoothstep(0.78, 1.0, max(e.x, e.y)));
}
const float SKYTAB[9] = float[9](0.04, 0.16, 0.25, 0.35, 0.46, 0.58, 0.71, 0.85, 1.0);   // mesmo mapa de céu do worker
const float POMX[${POMX.length}] = float[${POMX.length}](${POMX.map((v) => v.toFixed(3)).join(',')});
float pomScale(float l){
  if (l > 50.5) return POMX[int(l + 0.5) - 51];
  if (l < 0.5) return 0.10; if (l < 1.5) return 0.10; if (l < 2.5) return 0.12; if (l < 3.5) return 0.10;
  if (l < 4.5) return 0.06; if (l < 5.5) return 0.11; if (l < 6.5) return 0.08; if (l < 7.5) return 0.07;
  if (l < 9.5) return 0.10; if (l < 15.5) return 0.0; if (l < 16.5) return 0.09; if (l < 17.5) return 0.10;
  if (l < 18.5) return 0.07; if (l < 22.5) return 0.07; if (l < 26.5) return 0.10; if (l < 27.5) return 0.06;
  if (l < 28.5) return 0.08; if (l < 31.5) return 0.05; if (l < 36.5) return 0.0;
  if (l < 37.5) return 0.04; if (l < 38.5) return 0.05; if (l < 39.5) return 0.08; if (l < 40.5) return 0.10;
  if (l < 41.5) return 0.03; if (l < 44.5) return 0.05; if (l < 45.5) return 0.07; if (l < 46.5) return 0.05; if (l < 47.5) return 0.06; if (l < 48.5) return 0.04; return 0.03;
}
void main(){
  float lay = floor(vLayer + 0.5);
  bool plant = vFace == 6;
  vec3 Ng = NRM[vFace], Tt = TAN[vFace >> 1], Bt = BIT[vFace >> 1];
  float dist = length(vRel);
  // luz suave: lê o volume 3D (interpolado) na célula à frente da face; longe, cai para o valor por face do vértice
  float lvK = 1.0 - smoothstep(88.0, 106.0, length(vRel.xz));
  vec3 wpos = vRel + vec3(uEyeXZ.x, uEyeY, uEyeXZ.y);
  // interpolação trilinear manual que ignora células sólidas (valor 0/0): a luz do céu de fora não vaza pela quina das paredes
  vec3 lc = wpos + (plant ? vec3(0.0) : Ng * 0.5) - 0.5;
  vec3 lb = floor(lc), lf = lc - lb;
  vec3 lvA = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 o = vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1));
    vec3 w3 = mix(1.0 - lf, lf, o);
    float w = w3.x * w3.y * w3.z;
    if (w < 1e-4) continue;
    ivec3 q = ivec3(lb + o);
    q.y = clamp(q.y, 0, ${H} - 1); q.x &= 255; q.z &= 255;
    vec2 v = texelFetch(uLV, q, 0).rg;
    if (v.r + v.g > 0.5 / 255.0) lvA += vec3(v * w, w);
  }
  vec2 lvS = lvA.z > 1e-4 ? lvA.xy / lvA.z : vec2(0.0);
  float skL = lvS.g * 8.0, skI = min(floor(skL), 7.0);
  float skyFs = mix(SKYTAB[int(skI)], SKYTAB[int(skI) + 1], clamp(skL - skI, 0.0, 1.0));
  float skyFf = vSky < 0.5 ? 1.0 : vSky < 1.5 ? 0.75 : vSky < 2.5 ? 0.32 : 0.04;
  float skyF = mix(skyFf, skyFs, lvK), blL = mix(vBL, lvS.r * 7.0, lvK);
  vec3 Vw = -vRel / max(dist, 0.001);
  vec3 Vt = vec3(dot(Vw, Tt), -dot(Vw, Bt), max(dot(Vw, Ng), 0.2));
  vec2 dx = dFdx(vUV), dy = dFdy(vUV);
  float amp = (plant || uPom.x < 1.0) ? 0.0 : pomScale(lay) * 0.5 * (1.0 - smoothstep(uPom.z * 0.45, uPom.z, dist)) * smoothstep(0.08, 0.40, dot(Vw, Ng));
  vec2 uv = vUV;
  // ---- Parallax Occlusion Mapping ----
  if (amp > 0.004) {
const int MAXS = 32;
int ns = max(int(mix(uPom.x, uPom.y, clamp(Vt.z, 0.0, 1.0))), 1);
float ld = 1.0 / float(ns);
vec2 dUV = Vt.xy / Vt.z * amp * ld;
float d = 0.0; vec2 cuv = vUV;
float h = textureGrad(uNorm, vec3(cuv, lay), dx, dy).a;
vec2 puv = cuv; float pd = 0.0;
for (int i = 0; i < MAXS; i++) {
  if (i >= ns || d >= 1.0 - h) break;
  puv = cuv; pd = d;
  cuv -= dUV; d += ld;
  h = textureGrad(uNorm, vec3(cuv, lay), dx, dy).a;
}
vec2 a0 = puv, a1 = cuv; float d0 = pd, d1 = d;
for (int i = 0; i < 6; i++) {
  vec2 mp = 0.5 * (a0 + a1); float dm = 0.5 * (d0 + d1);
  float hm = textureGrad(uNorm, vec3(mp, lay), dx, dy).a;
  if (dm >= 1.0 - hm) { a1 = mp; d1 = dm; } else { a0 = mp; d0 = dm; }
}
uv = 0.5 * (a0 + a1);
  }
  vec4 c = textureGrad(uTex, vec3(uv, lay), dx, dy);
  if (c.a < 0.5) discard;
  vec3 alb = c.rgb;
  bool foliage = lay < 1.5 || abs(lay - 7.0) < 0.5 || abs(lay - 12.0) < 0.5 || abs(lay - 15.0) < 0.5;
  if (foliage) {   // variação de bioma na vegetação
float m = smoothstep(0.0, 0.04, alb.g - max(alb.r * 1.05, alb.b * 1.4));
vec2 w2 = uEyeXZ + vRel.xz;
vec2 bc = texture(uBio, (w2 + 0.5) / 256.0).rg;
vec3 tint;
if (bc.r > 0.5 / 255.0) {   // mundos com biomas: verde viçoso -> dourado seco (savana, deserto) e -> verde-azulado frio (taiga)
  float dryB = clamp((bc.r * 255.0 - 1.0) / 254.0, 0.0, 1.0);
  tint = mix(vec3(0.86, 1.06, 0.74), vec3(1.30, 1.04, 0.52), dryB);
  tint = mix(tint, vec3(0.66, 0.94, 0.90), bc.g);
} else {
  float n = 0.5 + 0.5 * sin(w2.x * 0.043 + sin(w2.y * 0.031) * 2.0) * cos(w2.y * 0.037 + sin(w2.x * 0.029) * 2.0);
  tint = mix(vec3(1.22, 1.06, 0.62), vec3(0.70, 0.98, 0.86), n);
}
alb *= mix(vec3(1.0), tint, m);
  }
  vec4 nm = textureGrad(uNorm, vec3(uv, lay), dx, dy);
  vec3 tn = nm.xyz * 2.0 - 1.0;
  if (plant) tn = vec3(0.0, 0.0, 1.0);
  vec3 N = normalize(Tt * tn.x + Bt * tn.y + Ng * max(tn.z, 0.05));
  // ---- chão molhado pela chuva: só onde o céu está aberto; escurece e satura, poças espelham o céu e o sol ----
  float topF = step(0.5, Ng.y), wet = plant ? 0.0 : uWet * (vSky < 0.5 ? 1.0 : 0.0) * mix(0.55, 1.0, topF), puddle = 0.0;
  if (wet > 0.001) {
    vec2 wp = uEyeXZ + vRel.xz;
    float pn = 0.5 + 0.5 * sin(wp.x * 0.83 + sin(wp.y * 0.61) * 2.1) * cos(wp.y * 0.77 + sin(wp.x * 0.53) * 2.3);
    pn = 0.6 * pn + 0.4 * (0.5 + 0.5 * sin(wp.x * 2.1 + wp.y * 1.7) * sin(wp.y * 1.3 - wp.x * 0.9));
    puddle = smoothstep(0.58, 0.78, pn) * topF * smoothstep(0.35, 0.9, uWet);
    alb = pow(alb, vec3(1.0 + 0.28 * wet)) * mix(1.0, 0.62, wet);
    N = normalize(mix(N, Ng, puddle * 0.85));
  }
  float cav = plant ? 1.0 : mix(0.5, 1.0, smoothstep(0.15, 0.85, nm.a));
  float ndg = dot(Ng, uL);
  float facing = plant ? 1.0 : smoothstep(-0.02, 0.10, ndg);
  float sh2 = 1.0;
  if (amp > 0.004 && ndg > 0.05 && uPom.w > 0.5) {
vec3 Lt = vec3(dot(uL, Tt), -dot(uL, Bt), ndg);
vec2 stp = Lt.xy / max(Lt.z, 0.4) * amp;
float h0 = nm.a, occ = 1.0;
for (int i = 1; i <= 8; i++) {
  if (float(i) > uPom.w) break;
  float r = h0 + 0.06 + (1.0 - h0) * (float(i) / uPom.w);
  float hh = textureGrad(uNorm, vec3(uv + stp * (r - h0), lay), dx, dy).a;
  occ = min(occ, 1.0 - clamp((hh - r - 0.04) * 3.0, 0.0, 1.0) * 0.7);
}
sh2 = mix(1.0, occ, clamp(amp / 0.05, 0.0, 1.0) * smoothstep(0.1, 0.4, ndg));
  }
  float ndl = plant ? (0.5 + 0.5 * max(uL.y, 0.0)) : max(dot(N, uL), 0.0) * facing;
  float sh = (uShOn > 0.5 && ndl > 0.0 && (plant || ndg > 0.12)) ? shadowTerm(plant ? max(ndg, 0.5) : ndg) : 1.0;
  // sol direto: exposto = 1; coberto depende do mapa de sombras (entradas); muito coberto = 0. Sem sombras, coberto = escuro.
  float skyOpen = uShOn > 0.5 ? 1.0 : (vSky < 0.5 ? 1.0 : vSky < 1.5 ? 0.15 : 0.0);   // com sombras, o mapa de sombras decide (o sol entra pela janela até o fundo do cômodo)
  vec3 direct = uLCol * ndl * sh * sh2 * skyOpen * mix(0.7, 1.0, vAO) * mix(0.7, 1.0, cav);
  vec3 amb = mix(uAmbG, uAmbS, N.y * 0.5 + 0.5) * vAO * skyF * cav * uAdapt;   // uAdapt: adaptação do olho (de dia, dentro de casa a pupila abre)
  vec3 trans = (abs(lay - 7.0) < 0.5) ? uLCol * 0.30 * max(-ndg, 0.0) * mix(0.5, 1.0, vAO) : vec3(0.0);  // luz atravessando as folhas
  vec3 col = alb * (direct + trans + amb);
  { float gl2 = dot(alb, vec3(0.30, 0.59, 0.11)); vec3 tint = mix(vec3(0.040, 0.046, 0.064), vec3(0.150, 0.132, 0.108), uDayK); col += mix(alb, vec3(gl2), mix(0.55, 0.10, uDayK)) * tint * uDark; }   // adaptação ao escuro: de noite pouca cor e tom frio (bastonetes); de dia, dentro de casa, o olho se ajusta e a cor se mantém, quente e mais clara
  float bl = blL / 7.0;                                                   // luz de bloco propagada: ilumina cavernas e interiores
  col += alb * vec3(1.0, 0.77, 0.50) * (bl * bl) * 1.6 * (plant ? 0.6 : 1.0);
  if (wet > 0.001) {                                                       // reflexo do céu (Fresnel) e brilho do sol nas poças
    float fres = pow(1.0 - clamp(dot(Vw, Ng), 0.0, 1.0), 3.0);
    float skyOk = vSky < 0.5 ? 1.0 : 0.0;
    col += uAmbS * (0.10 + 0.9 * fres) * (0.20 * wet * topF + 0.85 * puddle) * skyOk;
    vec3 Rf = reflect(-Vw, Ng);
    col += uLCol * pow(max(dot(Rf, uL), 0.0), 90.0) * (0.8 * wet * topF + 3.5 * puddle) * skyOk * mix(1.0, sh, 0.7);
  }
  if (abs(lay - 21.0) < 0.5) {                                                                            // fornalha: fogo em pixels
float ember = smoothstep(0.08, 0.38, alb.r - alb.b * 1.25);
if (ember > 0.01) {
  vec2 puv = (floor(fract(uv) * 32.0) + 0.5) / 32.0;
  float t8 = floor(uTime * 9.0) / 9.0;
  float fy = clamp((0.86 - puv.y) / 0.36, 0.0, 1.0);
  float fx = (puv.x - 0.5) * 4.0;
  float wv = sin(puv.x * 26.0 + t8 * 8.0) * 0.16 + sin(puv.x * 44.0 - t8 * 13.0 + puv.y * 16.0) * 0.12 + cos(t8 * 6.0 + puv.y * 24.0) * 0.10;
  float fl = floor(clamp((1.0 - fy * 1.15 - fx * fx * 0.40) + wv, 0.0, 1.0) * 4.0) / 4.0;
  vec3 fcol = mix(vec3(0.45, 0.06, 0.02), vec3(1.0, 0.36, 0.04), step(0.24, fl));
  fcol = mix(fcol, vec3(1.0, 0.92, 0.42), step(0.65, fl));
  col = mix(col, fcol * (1.8 + 0.4 * sin(t8 * 11.0 + puv.x * 9.0)), ember);
}
  }
  if (lay > ${MD.emL[0] - 0.5} && lay < ${MD.emL[1] + 0.5}) col += alb * (abs(lay - ${MD.L.lant}.0) < 0.5 ? 0.6 : 1.6);   // lanterna: o desenho em pixels continua visível                              // LED, abajur e TV ligada: emissivos
  if (lay > 31.5 && lay < 32.5) col += alb * (1.5 + 0.3 * sin(uTime * 6.0 + vRel.x * 2.0 + vRel.z * 2.0)); // lanterna emissiva pulsante
  if (lay > 32.5 && lay < 33.5) {                                                                         // fogueira (camada 33): chamas em pixels
vec2 puv = (floor(fract(uv) * 32.0) + 0.5) / 32.0;
float t8 = floor(uTime * 9.0) / 9.0;
float fireZone = smoothstep(0.10, 0.35, alb.r - alb.b * 1.2);
float wv = sin(puv.x * 22.0 + t8 * 9.0) * 0.14 + sin(puv.x * 38.0 - t8 * 13.0 + puv.y * 15.0) * 0.10;
float fy = clamp((0.88 - puv.y) / 0.72, 0.0, 1.0);
float fl = floor(clamp((1.0 - fy * 1.05 - abs(puv.x - 0.5) * 1.9) + wv, 0.0, 1.0) * 4.0) / 4.0;
vec3 fcol = mix(vec3(0.75, 0.14, 0.02), vec3(1.0, 0.46, 0.05), step(0.24, fl));
fcol = mix(fcol, vec3(1.0, 0.94, 0.45), step(0.65, fl));
col = mix(col, fcol * (2.0 + 0.4 * sin(t8 * 12.0 + puv.x * 8.0)), fireZone);
  }
  for (int i = 0; i < 8; i++) {                                                                           // luz dinâmica de fogo e lanternas
if (i >= uLightN) break;
vec3 lv = uLights[i].xyz - vRel;
float ld2 = dot(lv, lv);
float att = abs(uLights[i].w) / (1.0 + 0.16 * ld2);
float lnd = plant ? 0.8 : max(dot(N, normalize(lv)), 0.22);
col += alb * (uLights[i].w < 0.0 ? vec3(1.25, 1.04, 0.82) : vec3(1.45, 0.86, 0.42)) * att * lnd;
  }
  if (uSpot.w > 0.0) {                                                                                     // facho da lanterna tática (cone de ~20°, até ~40 m)
    vec3 sv = uSpot.xyz - vRel; float sd2 = max(dot(sv, sv), 0.01); vec3 sn = sv * inversesqrt(sd2);
    float cone = smoothstep(0.90, 0.975, dot(-sn, uSpotD)) + 0.25 * smoothstep(0.80, 0.92, dot(-sn, uSpotD));
    col += alb * vec3(1.2, 1.12, 0.98) * uSpot.w * cone / (1.0 + 0.02 * sd2) * (plant ? 0.8 : max(dot(N, sn), 0.0));
  }
  float f = 1.0 - (1.0 - smoothstep(uFogR.x, uFogR.y, dist)) * exp(-dist * 0.0007);
  vec3 vd = vRel / max(dist, 0.001);
  vec3 fc = mix(uFogC, uFogS, pow(max(dot(vd, uSun), 0.0), 5.0));
  col = mix(col, fc, f);
  o = vec4(grade(col), 1.0);
}`);
const progShadow = program(`#version 300 es
precision highp float;
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aData;
uniform mat4 uLVP; uniform vec3 uOff; uniform float uSc; uniform float uBias;
out vec2 vUV; flat out float vLayer;
void main(){ gl_Position = uLVP * vec4((aPos.xyz - vec3(uBias)) * uSc + uOff, 1.0); vUV = vec2(aData.x, -aData.y) * uSc; vLayer = aData.z; }`,
  `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray uTex; in vec2 vUV; flat in float vLayer;
void main(){ if (texture(uTex, vec3(vUV, floor(vLayer + 0.5))).a < 0.5) discard; }`);
const progWater = program(WORLD_VS, `#version 300 es
precision highp float; precision highp int;
uniform vec3 uL, uLCol, uAmbS, uFogC, uFogS, uSun, uZen, uHor, uSunGlow; uniform vec2 uFogR, uEyeXZ; uniform float uTime; uniform sampler2D uBio; uniform float uEyeY;
in vec2 vUV; flat in float vLayer; flat in int vFace; in float vAO; in vec3 vRel; in vec4 vSh;
out vec4 o;
${GLSL_COMMON}
${GLSL_GRADE}
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){
  // ---- água em pixel: grade de 16 pixels por bloco, 4 tons que correm em passos de tempo (~5 quadros/s), brilhos pontuais ----
  vec3 N = NRM[vFace];
  vec2 w = uEyeXZ + vRel.xz;
  vec2 pw = vFace == 2 ? w : vec2(w.x + w.y, vRel.y + uEyeY);   // lados: mesma grade da superfície, sem escorrer (água parada vista pelo vidro)
  vec2 q = floor(pw * 16.0) / 16.0;
  float ts = floor(uTime * 5.0) / 5.0;
  float v = vnoise(q * 2.3 + vec2(ts * 0.55, ts * 0.32)) * 0.58 + vnoise(q * 5.2 - vec2(ts * 0.85, -ts * 0.3)) * 0.42;
  float lv = clamp(floor(v * 4.0), 0.0, 3.0);
  vec3 pal = lv < 0.5 ? vec3(0.02, 0.12, 0.36) : lv < 1.5 ? vec3(0.03, 0.20, 0.50) : lv < 2.5 ? vec3(0.05, 0.30, 0.64) : vec3(0.14, 0.48, 0.82);
  float swp = texture(uBio, (w + 0.5) / 256.0).b;                                 // pântano: água parada verde-oliva e turva
  vec3 palS = lv < 0.5 ? vec3(0.035, 0.07, 0.02) : lv < 1.5 ? vec3(0.06, 0.12, 0.03) : lv < 2.5 ? vec3(0.10, 0.18, 0.05) : vec3(0.17, 0.27, 0.08);
  pal = mix(pal, palS, swp);
  float dist = length(vRel);
  vec3 V = -vRel / max(dist, 0.001);
  if (dot(N, V) < 0.0) N = -N;
  float nv = max(dot(N, V), 0.0);
  float fres = 0.03 + 0.97 * pow(1.0 - nv, 5.0);
  vec3 sky = floor(mix(uHor, uZen, 0.55) * 6.0 + 0.5) / 6.0;                    // reflexo do céu em tons chapados
  vec3 lit = uAmbS * 1.15 + uLCol * 0.32 + 0.07;
  vec3 col = mix(pal * lit * 0.72, sky * 0.7, fres * 0.18);
  float spark = step(0.992, h21(q * 7.0 + floor(uTime * 3.0))) * step(0.2, uLCol.x + uLCol.y + uLCol.z);   // brilhos do sol: pixels claros e discretos
  col += spark * (min(uLCol, vec3(1.0)) * 0.10 + 0.07) * step(0.5, lv);                                    // limitado: em HDR um brilho > 1 viraria risco branco com bloom
  col = min(col, vec3(0.92));                                                                              // a água nunca passa do limiar do bloom
  float a = mix(mix(0.62, 0.80, lv / 3.0), 0.93, swp * 0.85) + fres * 0.08;
  float f = 1.0 - (1.0 - smoothstep(uFogR.x, uFogR.y, dist)) * exp(-dist * 0.0007);
  vec3 fc = mix(uFogC, uFogS, pow(max(dot(-V, uSun), 0.0), 5.0));
  col = mix(col, fc, f);
  o = vec4(grade(col), a);
}`);
const progSky = program(`#version 300 es
out vec2 vNdc;
void main(){ vec2 p = vec2(float((gl_VertexID & 1) * 4 - 1), float((gl_VertexID >> 1) * 4 - 1)); vNdc = p; gl_Position = vec4(p, 0.9999, 1.0); }`,
  `#version 300 es
precision highp float;
uniform vec3 uF, uR, uU, uSun, uZen, uHor, uSunGlow, uAmbS; uniform float uTan, uAsp, uNight, uTime, uEyeY, uCloudH, uOver, uAurora, uRainbow, uHalo; uniform vec2 uEyeXZ;
in vec2 vNdc; out vec4 o;
${GLSL_COMMON}
${GLSL_GRADE}
float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn2(p); p = p * 2.03 + vec2(17.0, 9.0); a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(uF + uR * (vNdc.x * uTan * uAsp) + uU * (vNdc.y * uTan));
  float h = max(d.y, 0.0);
  vec3 col = mix(uHor, uZen, pow(h, 0.5));
  if (d.y < 0.0) col = mix(uHor, uHor * 0.7, clamp(-d.y * 4.0, 0.0, 1.0));
  float cs = dot(d, uSun);
  col += uSunGlow * (pow(max(cs, 0.0), 6.0) * 0.10 + pow(max(cs, 0.0), 80.0) * 0.5);
  col += uSunGlow * smoothstep(0.99955, 0.99985, cs) * 14.0;
  float cm = dot(d, -uSun);
  col += vec3(0.85, 0.92, 1.0) * smoothstep(0.9993, 0.9996, cm) * uNight * 1.6 * (1.0 - uOver);   // nublado: sem lua
  vec3 g = d * 120.0;
  float st = step(0.9975, h13(floor(g))) * smoothstep(0.35, 0.0, length(fract(g) - 0.5));
  col += vec3(0.9, 0.95, 1.0) * st * uNight * smoothstep(0.0, 0.25, d.y) * 1.4 * (1.0 - uOver);   // nem estrelas
  // ---- estrela cadente: de vez em quando um risco rápido e brilhante numa noite limpa ----
  {
    float slot = floor(uTime / 6.0), tt = uTime - slot * 6.0;
    if (h12(vec2(slot, 7.0)) < 0.5 && tt < 0.9 && uNight > 0.5) {
      float az0 = h12(vec2(slot, 1.0)) * 6.2832, el0 = 0.45 + h12(vec2(slot, 2.0)) * 0.55, ang = h12(vec2(slot, 3.0)) * 6.2832;
      vec2 dv = vec2(cos(ang), -0.35 - 0.4 * abs(sin(ang)));
      vec2 head = vec2(az0, el0) + dv * tt * 0.5, tail = head - dv * 0.16;
      float az = atan(d.z, d.x), el = asin(clamp(d.y, -1.0, 1.0));
      az = head.x + mod(az - head.x + 3.14159, 6.28318) - 3.14159;
      vec2 q = vec2(az * cos(el), el), a = vec2(head.x * cos(el), head.y), b = vec2(tail.x * cos(el), tail.y);
      vec2 ab = b - a; float t = clamp(dot(q - a, ab) / dot(ab, ab), 0.0, 1.0);
      float dist = length(q - (a + ab * t));
      float m = smoothstep(0.0035, 0.0, dist) * (1.0 - t) * (1.0 - tt / 0.9);
      col += vec3(1.0, 0.95, 0.85) * m * 4.0 * uNight * (1.0 - uOver);
    }
  }
  // ---- aurora boreal: cortinas verticais (a "pegada" da cortina no plano xz é uma linha ondulada; ela sobe como uma parede de luz).
  //      O raio de visão atravessa a parede em muitas alturas (amostragem densa com deslocamento por pixel = sem camadas):
  //      borda de baixo nítida e verde, topo violeta que some aos poucos, raios verticais que tremulam ----
  if (uAurora > 0.01 && d.y > 0.01) {
    const int AN = 36;
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));   // ruído de gradiente intercalado, fixo (não tremula)
    vec3 acc = vec3(0.0);
    for (int i = 0; i < AN; i++) {
      float fi = (float(i) + jit) / float(AN), hgt = mix(230.0, 620.0, fi);
      vec2 p = d.xz * (hgt / max(d.y, 0.04)) * 0.0032;
      vec2 pw = p * 0.55 + vec2(uTime * 0.004, uTime * 0.0025);
      float w = vn2(pw) * 0.62 + vn2(pw * 2.13 + 3.7) * 0.38;
      float curtain = pow(1.0 - abs(sin(p.y * 0.8 + w * 3.6 + uTime * 0.018)), 9.0);
      float rays = 0.6 + 0.4 * sin(p.x * 14.0 + w * 8.0 + uTime * 0.45);
      float prof = smoothstep(0.0, 0.06, fi) * exp(-fi * 2.6);                // borda inferior forte, topo esmaecendo
      vec3 c = mix(vec3(0.12, 1.0, 0.45), vec3(0.6, 0.22, 0.95), smoothstep(0.25, 0.9, fi));
      acc += c * curtain * rays * prof;
    }
    float elev = smoothstep(0.01, 0.18, d.y) * (1.0 - 0.5 * smoothstep(0.7, 1.0, d.y));
    col += acc / float(AN) * elev * uAurora * 7.5;
  }
  if (d.y > 0.012) {
float ch = mix(uCloudH, uCloudH - 45.0, uOver);                       // na chuva a base das nuvens desce
float t = (ch - uEyeY) / d.y;
float sp = 1.0 + 2.2 * uOver;                                          // e elas correm mais com o vento
vec2 xz = (uEyeXZ + d.xz * t) / 280.0 + vec2(uTime * 0.004, uTime * 0.0016) * sp;
float cv = fbm(xz);
float dens = smoothstep(mix(0.50, 0.12, uOver), mix(0.74, 0.40, uOver), cv);   // encoberto: o céu fecha
float fade = smoothstep(0.012, 0.22, d.y);
float thick = smoothstep(0.50, 0.9, cv);
vec3 cc = uAmbS * 1.25 + uSunGlow * 0.16;
cc = mix(cc * 1.15, cc * 0.62, thick);
float dark = smoothstep(0.42, 0.78, fbm(xz * 0.55 + vec2(5.3, 1.7) + uTime * 0.002 * sp));   // massas de nuvem carregadas, bem escuras
vec3 grey = vec3(dot(cc, vec3(0.3, 0.55, 0.15)));
cc = mix(cc, grey * mix(0.95, 0.32, dark), uOver);
cc *= 1.0 - 0.25 * uOver * (1.0 - fade);
col = mix(col, cc, dens * fade * mix(0.93, 0.99, uOver));
  }
  // ---- arco-íris: 42° em volta do ponto antissolar (vermelho por fora), secundário a 51° com as cores invertidas ----
  if (uRainbow > 0.01) {
    float a = acos(clamp(dot(d, -uSun), -1.0, 1.0));
    float t1 = (a - 0.695) / 0.040, t2 = (0.905 - a) / 0.050;
    vec3 rb = vec3(0.0);
    if (t1 > 0.0 && t1 < 1.0) rb += clamp(abs(fract(vec3(0.82 - t1 * 0.82) + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0) * sin(t1 * 3.14159);
    if (t2 > 0.0 && t2 < 1.0) rb += 0.35 * clamp(abs(fract(vec3(0.82 - t2 * 0.82) + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0) * sin(t2 * 3.14159);
    col += rb * uRainbow * 0.32 * smoothstep(-0.02, 0.06, d.y);
  }
  // ---- halo de 22°: anel claro em volta do sol (cristais de gelo em nuvem fina), levemente avermelhado por dentro ----
  if (uHalo > 0.01) {
    float a = acos(clamp(dot(d, uSun), -1.0, 1.0));
    float ring = exp(-pow((a - 0.384) / 0.014, 2.0)), inner = exp(-pow((a - 0.372) / 0.008, 2.0));
    col += (vec3(1.0, 0.98, 0.95) * ring + vec3(0.25, 0.08, 0.0) * inner) * uHalo * 0.22;
  }
  o = vec4(grade(col), 1.0);
}`);
const progLine = program(`#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform vec3 uOff;
void main(){ gl_Position = uVP * vec4(aPos + uOff, 1.0); }`,
  `#version 300 es
precision highp float; out vec4 o; void main(){ o = vec4(0.0, 0.0, 0.0, 0.7); }`);
const progSmoke = program(`#version 300 es
precision highp float;
layout(location=0) in vec2 aQuad;
uniform mat4 uVP; uniform vec3 uPos; uniform vec3 uR; uniform vec3 uU; uniform float uSz;
out vec2 vQ;
void main(){ vQ = aQuad; gl_Position = uVP * vec4(uPos + (uR * aQuad.x + uU * aQuad.y) * uSz, 1.0); }`,
  `#version 300 es
precision highp float; in vec2 vQ; uniform float uAlpha; uniform vec3 uCol; out vec4 o;
${GLSL_COMMON}
${GLSL_GRADE}
void main(){
  vec2 pq = (floor(vQ * 3.5) + 0.5) / 3.5;                                       // fumaça e faíscas em pixels nítidos
  float d = length(pq);
  if (d > 0.85) discard;
  float shade = 0.9 + 0.1 * fract(sin(dot(pq, vec2(12.9898, 78.233))) * 43758.5453);
  o = vec4(grade(uCol * shade), uAlpha * (1.0 - d * 0.45));
}`);

const UW = uniforms(progWorld, ['uSc', 'uBias', 'uVP', 'uLVP', 'uOff', 'uTex', 'uShadow', 'uL', 'uLCol', 'uAmbS', 'uAmbG', 'uFogC', 'uFogS', 'uSun', 'uFogR', 'uEyeXZ', 'uShOn', 'uShTexel', 'uNorm', 'uPom', 'uShOff', 'uTime', 'uSeed', 'uCold', 'uWind', 'uWindT', 'uLights', 'uLightN', 'uSpot', 'uSpotD', 'uWet', 'uLV', 'uEyeY', 'uBio', 'uAdapt', 'uDark', 'uDayK']);
const US = uniforms(progShadow, ['uLVP', 'uOff', 'uTex', 'uSc', 'uBias']);
const UT = uniforms(progWater, ['uSc', 'uBias', 'uVP', 'uLVP', 'uOff', 'uL', 'uLCol', 'uAmbS', 'uFogC', 'uFogS', 'uSun', 'uZen', 'uHor', 'uSunGlow', 'uFogR', 'uEyeXZ', 'uTime', 'uSeed', 'uCold', 'uWind', 'uBio', 'uEyeY']);
const UK = uniforms(progSky, ['uF', 'uR', 'uU', 'uSun', 'uZen', 'uHor', 'uSunGlow', 'uAmbS', 'uTan', 'uAsp', 'uNight', 'uTime', 'uEyeY', 'uCloudH', 'uEyeXZ', 'uSeed', 'uCold', 'uOver', 'uAurora', 'uRainbow', 'uHalo']);
const UL = uniforms(progLine, ['uVP', 'uOff']);
const USM = uniforms(progSmoke, ['uVP', 'uPos', 'uR', 'uU', 'uSz', 'uAlpha', 'uCol', 'uSeed', 'uCold']);
const smokeVAO = gl.createVertexArray(); gl.bindVertexArray(smokeVAO);
const smokeVBO = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, smokeVBO);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.bindVertexArray(null);
