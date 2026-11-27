'use strict';
/* theme.js — as texturas do próprio jogo viram o visual dos menus (painéis de madeira, botões de pedra, slots) */
(function () {
  const root = document.documentElement.style;
  function tex(name, layer) {
    const c = document.createElement('canvas'); c.width = c.height = TS;
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(tilePixels[layer]), TS, TS), 0, 0);
    root.setProperty(name, 'url(' + c.toDataURL() + ')');
  }
  tex('--tx-planks', 8);
  tex('--tx-stone', 3);
  tex('--tx-dirt', 2);
  tex('--tx-cobble', 9);
  tex('--tx-grass', 0);
  tex('--tx-grassside', 1);
})();
