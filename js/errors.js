'use strict';
/* errors.js — tratamento global de erros: mostra uma mensagem clara em vez de tela preta */
(function () {
  let box = null;
  function showFatal(title, detail) {
    if (!box) { box = document.createElement('div'); box.id = 'fatal'; document.body.append(box); }
    box.innerHTML = '';
    const h = document.createElement('h2'); h.textContent = title;
    const p = document.createElement('p');
    p.textContent = 'Algo impediu o jogo de continuar. Seu progresso é salvo automaticamente.';
    const pre = document.createElement('pre'); pre.textContent = detail || '';
    const b = document.createElement('button'); b.textContent = 'Recarregar'; b.onclick = () => location.reload();
    box.append(h, p);
    if (detail) box.append(pre);
    box.append(b);
    box.style.display = 'flex';
  }
  window.showFatal = showFatal;

  const ignore = (msg) => !msg || /ResizeObserver|no webgl2/.test(msg);
  window.addEventListener('error', (e) => {
    if (ignore(e.message)) return;
    const where = e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : '';
    showFatal('Ops, ocorreu um erro', (e.message || 'erro desconhecido') + where);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    const msg = r && (r.stack || r.message) || String(r);
    if (ignore(msg)) return;
    showFatal('Erro inesperado', msg);
  });
})();
