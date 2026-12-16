/* Botão "voltar" do celular (e do navegador) dentro do site:
   - se há algo aberto por cima (menu ☰, galeria de telas, aviso "Já está indo embora?"), fecha isso e fica onde está;
   - dentro do site, volta para a tela/página anterior (os links internos agora deixam rastro no histórico);
   - no começo do histórico do site, não sai: vai para a página inicial (ou para o topo dela, se já estiver lá).
   O Chrome ignora entradas do histórico criadas sem um toque/clique, por isso a "guarda" só é posta depois
   da primeira interação, e de novo depois de cada vez que for usada. */
(function () {
  if (!window.history || !history.pushState) return;
  var interno = false;
  try { interno = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
  // chegou aqui porque o "voltar" levou da primeira página do site para a inicial: a inicial vira o novo começo
  try { if (sessionStorage.getItem('dj_raiz') === '1') { interno = false; sessionStorage.removeItem('dj_raiz'); } } catch (e) {}
  var naInicial = /(^|\/)(index\.html)?$/.test(location.pathname);

  // marca a entrada em que a pessoa chegou ao site (só quando veio de fora)
  if (!interno && !(history.state && history.state.djBase)) {
    try { history.replaceState(Object.assign({}, history.state || {}, { djBase: 1 }), '', location.href); } catch (e) {}
  }
  var armado = !!(history.state && history.state.djGuarda);
  function arma() {
    if (armado || interno) return;
    if (!(history.state && history.state.djBase)) return;   // só arma quando está na entrada de chegada
    armado = true; history.pushState({ djGuarda: 1 }, '', location.href);
  }
  ['pointerdown', 'keydown'].forEach(function (t) { addEventListener(t, arma, { capture: true, passive: true }); });

  function fechaSobreposicao() {
    var g = document.querySelector('.galeria.aberta .galeria-fechar'); if (g) { g.click(); return true; }
    if (document.documentElement.classList.contains('fica-aberto')) { var n = document.querySelector('[data-fica="nao"]'); if (n) { n.click(); return true; } }
    var nav = document.querySelector('.nav.open'), bt = document.querySelector('.menu-toggle');
    if (nav && bt) { bt.click(); return true; }
    return false;
  }

  var ignora = false;
  addEventListener('popstate', function (e) {
    if (ignora) { ignora = false; return; }
    if (fechaSobreposicao()) { ignora = true; history.forward(); return; }   // fecha e volta para onde estava
    var st = e.state || {};
    if (st.djBase && !interno) {
      armado = false;   // a guarda foi usada: arma de novo no próximo toque
      if (!naInicial) { try { sessionStorage.setItem('dj_raiz', '1'); } catch (x) {} location.replace('index.html'); return; }
      scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  });
})();
