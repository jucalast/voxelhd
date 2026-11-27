'use strict';
/* sky.js — Céu e iluminação (ciclo dia/noite) */
/* ---------------------------------------------------------------------
   Céu / iluminação (ciclo dia-noite, paleta lo-fi / vintage)
   --------------------------------------------------------------------- */
function skyState(a, cold, rain) {
  const sun = norm3([Math.cos(a), Math.sin(a), 0.32]), sy = sun[1];
  const dayF = sstep(-0.12, 0.22, sy), twi = Math.exp(-Math.pow(sy / 0.2, 2));
  const s1 = sstep(0.0, 0.14, sy), s2 = sstep(0.0, 0.2, -sy);
  let zen = mixv([0.006, 0.012, 0.045], [0.08, 0.30, 0.85], dayF);              // azul celeste vivo
  let hor = mixv([0.025, 0.035, 0.09], [0.50, 0.75, 0.98], dayF);               // horizonte claro e fresco
  hor = mixv(hor, [1.0, 0.50, 0.30], twi * 0.65 * (1 - rain * 0.6));            // pôr do sol pêssego/rosado
  zen = mixv(zen, [0.30, 0.16, 0.42], twi * 0.35 * (1 - rain * 0.6));
  const sunWarm = mixv([2.6, 1.05, 0.50], [2.52, 2.62, 2.75], sstep(0.0, 0.40, sy));
  const sunGlow = scl(sunWarm, s1 * (1 - cold * 0.65));
  const L = sy >= 0 ? sun : [-sun[0], -sun[1], -sun[2]];
  let LCol = addv(scl(sunWarm, s1 * (1 - cold * 0.55 - rain * 0.25)), scl([0.22, 0.26, 0.48], s2 * (1 - rain * 0.5)));
  zen = mixv(zen, mixv([0.02, 0.03, 0.06], [0.22, 0.29, 0.39], dayF), cold * 0.78);
  hor = mixv(hor, mixv([0.04, 0.06, 0.10], [0.40, 0.48, 0.57], dayF), cold * 0.82);
  let ambS = mixv([0.045, 0.055, 0.12], [0.42, 0.56, 0.84], dayF);
  ambS = mixv(ambS, mixv([0.05, 0.06, 0.10], [0.38, 0.46, 0.58], dayF), cold * 0.7);
  ambS = addv(ambS, scl([0.26, 0.12, 0.10], twi * 0.5 * (1 - rain * 0.6)));
  const ambG = [ambS[0] * 0.40 + 0.03 * dayF, ambS[1] * 0.44 + 0.045 * dayF, ambS[2] * 0.48 + 0.05 * dayF];
  const fogC = hor, fogS = addv(hor, scl(sunGlow, 0.16));
  return { sun, L, LCol, zen, hor, sunGlow, ambS, ambG, fogC, fogS, night: 1 - dayF, sy };
}
