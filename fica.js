/* "Já está indo embora?": modal para quem chegou pelo menos até a 3ª seção (Segurança na nuvem)
   e dá sinal de que vai sair — no PC, o mouse saindo pelo topo da janela; no celular, uma rolagem rápida de volta para cima.
   Aparece no máximo uma vez a cada 7 dias e não aparece para quem já tem sessão aberta na Área do Cliente. */
(function () {
  var alvo = document.getElementById('seguranca'); if (!alvo) return;
  var CHAVE = 'dj_fica_visto', SEMANA = 7 * 24 * 3600 * 1000, chegou = false, aberto = false, foco = null;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function jaViu() { var t = +ls(CHAVE) || 0; return Date.now() - t < SEMANA; }
  function temConta() { try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) return true; } } catch (e) {} return false; }
  if (jaViu() || temConta()) return;

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { chegou = true; io.disconnect(); } }, { threshold: .15 });
    io.observe(alvo);
  } else chegou = true;

  function abrir() {
    if (aberto || !chegou || jaViu()) return;
    aberto = true; ls(CHAVE, String(Date.now())); foco = document.activeElement;
    var m = document.createElement('div'); m.className = 'fica-fundo'; m.setAttribute('role', 'presentation');
    m.innerHTML = '<div class="fica-modal" role="dialog" aria-modal="true" aria-labelledby="fica-titulo" aria-describedby="fica-texto">'
      + '<div class="kicker">ANTES DE SAIR</div>'
      + '<h2 id="fica-titulo">Ei, já está indo embora?</h2>'
      + '<p id="fica-texto">O período de teste do BarFácil é <strong>gratuito</strong> e não pede cartão de crédito nem Pix recorrente. '
      + 'Basta um cadastro simples, ou entrar com a sua conta Google (Gmail), para ter <strong>7 dias grátis</strong> com todos os recursos para otimizar o seu bar liberados.</p>'
      + '<div class="fica-acoes"><button type="button" class="button fica-nao" data-fica="nao">Não, obrigado</button>'
      + '<a class="button primary" href="cadastro.html" data-fica="sim">Ok, vamos lá</a></div></div>';
    document.body.appendChild(m); document.documentElement.classList.add('fica-aberto');
    requestAnimationFrame(function () { m.classList.add('in'); });
    m.querySelector('[data-fica="sim"]').focus();
    m.addEventListener('click', function (e) { if (e.target === m || e.target.closest('[data-fica="nao"]')) fechar(m); });
    document.addEventListener('keydown', function tecla(e) {
      if (!aberto) return document.removeEventListener('keydown', tecla);
      if (e.key === 'Escape') fechar(m);
      if (e.key === 'Tab') {   // mantém o foco dentro do modal
        var b = m.querySelectorAll('button, a'), p = b[0], u = b[b.length - 1];
        if (e.shiftKey && document.activeElement === p) { e.preventDefault(); u.focus(); } else if (!e.shiftKey && document.activeElement === u) { e.preventDefault(); p.focus(); }
      }
    });
  }
  function fechar(m) {
    aberto = false; m.classList.remove('in'); document.documentElement.classList.remove('fica-aberto');
    setTimeout(function () { m.remove(); }, 250); if (foco && foco.focus) foco.focus();
  }

  // PC: o mouse sai pelo topo da janela (em direção às abas / ao botão de fechar)
  document.addEventListener('mouseout', function (e) { if (!e.relatedTarget && e.clientY <= 4) abrir(); });
  // celular: rolagem rápida de volta para cima (mais de 60% da tela em menos de 0,7 s)
  if (matchMedia('(pointer: coarse)').matches) {
    var amostras = [];
    addEventListener('scroll', function () {
      var t = performance.now(), y = scrollY; amostras.push([t, y]);
      while (amostras.length && t - amostras[0][0] > 700) amostras.shift();
      if (amostras[0][1] - y > innerHeight * .6) { amostras = []; abrir(); }
    }, { passive: true });
  }
})();
