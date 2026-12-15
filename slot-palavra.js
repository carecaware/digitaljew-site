/* "O app que ___ o seu comércio": a palavra gira como um rolo de caça-níquel (organiza → otimiza → resolve)
   e para no "resolve". Só na primeira vez: quem volta ao site já vê o "resolve" parado. */
(function () {
  var alvo = document.querySelector('.product-subtitle strong'); if (!alvo) return;
  var CHAVE = 'dj_slot_resolve_visto', FINAL = 'resolve';
  var visto = false; try { visto = localStorage.getItem(CHAVE) === '1'; } catch (e) {}
  if (visto || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { alvo.textContent = FINAL; return; }
  // rolo de cima para baixo; começa embaixo (organiza) e desce 4 casas por vez, passando por palavras borradas
  var ROLO = ['resolve', 'organiza', 'otimiza', 'resolve', 'otimiza', 'organiza', 'resolve', 'otimiza', 'organiza'];
  var PARADAS = [8, 4, 0];
  alvo.textContent = '';
  alvo.setAttribute('aria-label', FINAL);
  var jan = document.createElement('span'), fita = document.createElement('span');
  jan.className = 'slot-janela'; fita.className = 'slot-fita'; jan.setAttribute('aria-hidden', 'true');
  ROLO.forEach(function (p) { var s = document.createElement('span'); s.textContent = p; fita.appendChild(s); });
  jan.appendChild(fita); alvo.appendChild(jan);
  var linhas = fita.children;
  function larg(i) { return linhas[i].getBoundingClientRect().width; }
  // posição em px (a unidade "lh" ainda não existe em todo navegador)
  function para2(i, anima) {
    var h = linhas[0].getBoundingClientRect().height || 20;
    fita.style.transition = anima ? 'transform .62s cubic-bezier(.25,1.45,.5,1)' : 'none';
    fita.style.transform = 'translateY(' + (-i * h) + 'px)';
    jan.style.width = Math.ceil(larg(i)) + 'px';
  }
  para2(PARADAS[0], false);
  function gira(k) {
    jan.classList.add('girando');
    para2(PARADAS[k], true);
    setTimeout(function () { jan.classList.remove('girando'); }, 430);
    if (k === PARADAS.length - 1) {
      setTimeout(function () { alvo.textContent = FINAL; alvo.removeAttribute('aria-label'); }, 900);
      try { localStorage.setItem(CHAVE, '1'); } catch (e) {}
    }
  }
  function comeca() { setTimeout(function () { gira(1); }, 1000); setTimeout(function () { gira(2); }, 2000 + 620); }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); comeca(); } }, { threshold: 1 });
    io.observe(alvo);
  } else comeca();
  addEventListener('resize', function () { if (jan.isConnected) { var m = new DOMMatrix(getComputedStyle(fita).transform); var h = linhas[0].getBoundingClientRect().height || 20; para2(Math.round(-m.m42 / h), false); } });
})();
