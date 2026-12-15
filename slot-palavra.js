/* "O app que ___ o seu comércio": enquanto a pessoa não para com "Seus dados seguros na nuvem" na tela,
   um rolo de caça-níquel gira sem parar com letras douradas borradas. Quando ela para ali, o rolo cai em
   "organiza", 1 s depois em "otimiza" e mais 1 s depois em "resolve", onde fica.
   Só na primeira vez: quem volta ao site já vê o "resolve" parado. */
(function () {
  var alvo = document.querySelector('.product-subtitle strong'); if (!alvo) return;
  var CHAVE = 'dj_slot_resolve_visto', FINAL = 'resolve';
  var visto = false; try { visto = localStorage.getItem(CHAVE) === '1'; } catch (e) {}
  if (visto || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { alvo.textContent = FINAL; return; }
  var gatilho = [].filter.call(document.querySelectorAll('.feature-list li'), function (li) { return /dados seguros na nuvem/i.test(li.textContent); })[0]
    || document.querySelector('.feature-list li:last-child');
  function pseudo() { var a = 'abcdefghijlmnoprstuvz', n = 6 + Math.floor(Math.random() * 3), s = ''; for (var i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
  // rolo de cima para baixo; as últimas casas são letras soltas, de onde ele cai em "organiza"
  var ROLO = ['resolve', 'organiza', 'otimiza', 'resolve', 'otimiza', 'organiza', 'resolve', 'otimiza', 'organiza', pseudo(), pseudo(), pseudo(), pseudo()];
  var INICIO = ROLO.length - 1, PARADAS = [8, 4, 0], GIRO = 620;
  alvo.textContent = ''; alvo.setAttribute('aria-label', FINAL);
  var jan = document.createElement('span'), fita = document.createElement('span'), borrao = document.createElement('span');
  jan.className = 'slot-janela girando-sempre'; jan.setAttribute('aria-hidden', 'true');
  fita.className = 'slot-fita'; borrao.className = 'slot-borrao';
  ROLO.forEach(function (p) { var s = document.createElement('span'); s.textContent = p; fita.appendChild(s); });
  var lista = []; for (var i = 0; i < 8; i++) lista.push(pseudo());
  lista.concat(lista).forEach(function (p) { var s = document.createElement('span'); s.textContent = p; borrao.appendChild(s); });   // duas voltas iguais: o laço não pula
  jan.appendChild(borrao); jan.appendChild(fita); alvo.appendChild(jan);
  var linhas = fita.children;
  function altura() { return linhas[0].getBoundingClientRect().height || 20; }
  function poe(i, anima) {
    fita.style.transition = anima ? 'transform ' + GIRO + 'ms cubic-bezier(.25,1.45,.5,1)' : 'none';
    fita.style.transform = 'translateY(' + (-i * altura()) + 'px)';
    jan.style.width = Math.ceil(linhas[i].getBoundingClientRect().width) + 'px';
  }
  poe(8, false);   // enquanto gira sem parar, a janela tem a largura de "organiza"
  var atual = 8;
  function gira(k) {
    atual = PARADAS[k];
    jan.classList.add('girando'); poe(atual, true);
    setTimeout(function () { jan.classList.remove('girando'); }, Math.round(GIRO * .7));
    if (k === PARADAS.length - 1) {
      setTimeout(function () { alvo.textContent = FINAL; alvo.removeAttribute('aria-label'); }, GIRO + 300);
      try { localStorage.setItem(CHAVE, '1'); } catch (e) {}
    }
  }
  var foi = false;
  function para() {
    if (foi) return; foi = true;
    removeEventListener('scroll', aoRolar); clearTimeout(tRol);
    poe(INICIO, false); void fita.offsetWidth;
    jan.classList.remove('girando-sempre');
    gira(0);
    setTimeout(function () { gira(1); }, GIRO + 1000);
    setTimeout(function () { gira(2); }, 2 * (GIRO + 1000));
  }
  // "parou numa tela que mostra o item": o item inteiro visível e ninguém rolou por 300 ms
  function confere() {
    if (!gatilho) return para();
    var r = gatilho.getBoundingClientRect(), vh = innerHeight || document.documentElement.clientHeight;
    if (r.top >= 0 && r.bottom <= vh && r.height > 0) para();
  }
  var tRol = 0;
  function aoRolar() { clearTimeout(tRol); tRol = setTimeout(confere, 300); }
  addEventListener('scroll', aoRolar, { passive: true });
  addEventListener('load', function () { setTimeout(confere, 300); });
  setTimeout(confere, 600);
  addEventListener('resize', function () { if (jan.isConnected) poe(atual, false); });
})();
