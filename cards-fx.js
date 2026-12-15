/* Cards "eye candy" (só nas seções da nuvem e "para quem é"): vidro fosco, borda com luz que gira,
   entrada animada (a borda se desenha e o conteúdo aparece em sequência) e a comanda viva no card do BarFácil. */
(function () {
  var parado = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cards = [].slice.call(document.querySelectorAll('.pq-box, .nuvem-lista li'));
  cards.forEach(function (c) {
    c.classList.add('card-fx');
    [].forEach.call(c.children, function (f, i) { f.style.setProperty('--i', i); });
  });
  if (parado || !('IntersectionObserver' in window)) { cards.forEach(function (c) { c.classList.add('fx-in'); }); return; }
  cards.forEach(function (c) { c.classList.add('fx-pre'); });
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) {
    if (!e.isIntersecting) return; var c = e.target; io.unobserve(c);
    var atraso = c.parentElement ? [].indexOf.call(c.parentElement.children, c) % 4 * 110 : 0;   // cards lado a lado entram em cascata
    setTimeout(function () { c.classList.add('fx-in'); }, atraso);
  }); }, { threshold: .18 });
  cards.forEach(function (c) { io.observe(c); });
})();

/* Comanda viva: os itens são lançados um a um, o total sobe contando e, no fim, carimba PAGO. Repete enquanto estiver na tela. */
(function () {
  var rc = document.querySelector('.receipt'); if (!rc) return;
  var parado = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var itens = rc.querySelectorAll('.receipt-item'), totalEl = rc.querySelector('.receipt-total strong'), status = rc.querySelector('.receipt-row b');
  var carimbo = document.createElement('div'); carimbo.className = 'receipt-carimbo'; carimbo.textContent = 'PAGO'; carimbo.setAttribute('aria-hidden', 'true'); rc.appendChild(carimbo);
  if (parado || !('IntersectionObserver' in window)) return;
  var valores = [36, 42], timers = [], naTela = false, rodando = false;
  function reais(v) { return 'R$ ' + v.toFixed(2).replace('.', ','); }
  function depois(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function conta(de, ate, ms) { var t0 = performance.now(); (function passo(a) { var k = Math.min(1, (a - t0) / ms), e = 1 - Math.pow(1 - k, 3); totalEl.textContent = reais(de + (ate - de) * e); if (k < 1) requestAnimationFrame(passo); })(t0); }
  function ciclo() {
    rodando = true; timers.forEach(clearTimeout); timers = [];
    rc.classList.remove('fx-pago'); status.textContent = 'ABERTA';
    [].forEach.call(itens, function (it) { it.classList.remove('fx-lancado'); it.classList.add('fx-oculto'); });
    totalEl.textContent = reais(0);
    var soma = 0;
    [].forEach.call(itens, function (it, i) {
      depois(500 + i * 900, function () { it.classList.remove('fx-oculto'); it.classList.add('fx-lancado'); var de = soma; soma += valores[i] || 0; conta(de, soma, 650); });
    });
    depois(500 + itens.length * 900 + 700, function () { rc.classList.add('fx-pago'); status.textContent = 'PAGA'; });
    depois(9000, function () { if (naTela) ciclo(); else rodando = false; });
  }
  new IntersectionObserver(function (es) { naTela = es[0].isIntersecting; if (naTela && !rodando) ciclo(); }, { threshold: .5 }).observe(rc);
})();
