'use strict';
/* workers-pool.js — Pool de Web Workers */
/* ---------------------------------------------------------------------
   Workers
   --------------------------------------------------------------------- */
const blobURL = URL.createObjectURL(new Blob([mansionModule.toString() + ';(' + workerMain.toString() + ')()'], { type: 'text/javascript' }));
const NW = Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 4) - 1));
const workers = [], results = [];
for (let i = 0; i < NW; i++) {
  const w = { w: new Worker(blobURL), load: 0 };
  w.w.onmessage = (e) => { w.load--; results.push(e.data); };
  workers.push(w);
}
const MAX_INFLIGHT = NW * 2;
let inflight = 0;
function post(msg, transfer) {
  let best = workers[0];
  for (const w of workers) if (w.load < best.load) best = w;
  best.load++; inflight++;
  best.w.postMessage(msg, transfer || []);
}
