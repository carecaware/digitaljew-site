/* Cabeçalho: some deslizando para cima ao rolar para baixo e volta deslizando ao rolar para cima.
   Só reage a uma rolagem decidida: pelo menos DIST px na mesma direção dentro de JANELA ms. */
(function () {
  var bar = document.querySelector('.topbar'); if (!bar) return;
  var DIST = 70, JANELA = 300, amostras = [], pend = false;
  function navAberta() { var n = bar.querySelector('.nav'); return n && n.classList.contains('open'); }
  function atualiza() {
    pend = false;
    var agora = performance.now(), y = Math.max(0, window.scrollY);
    amostras.push([agora, y]);
    while (amostras.length && agora - amostras[0][0] > JANELA) amostras.shift();
    if (y <= bar.offsetHeight || navAberta()) { bar.classList.remove('topbar-oculta'); return; }
    var d = y - amostras[0][1];
    if (d >= DIST && !bar.classList.contains('topbar-oculta')) { bar.classList.add('topbar-oculta'); amostras = [[agora, y]]; }
    else if (d <= -DIST && bar.classList.contains('topbar-oculta')) { bar.classList.remove('topbar-oculta'); amostras = [[agora, y]]; }
  }
  window.addEventListener('scroll', function () { if (!pend) { pend = true; requestAnimationFrame(atualiza); } }, { passive: true });
  bar.addEventListener('focusin', function () { bar.classList.remove('topbar-oculta'); });
})();
