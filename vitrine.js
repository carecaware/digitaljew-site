/* 03 / O app por dentro: ao clicar no notebook ou no celular, abre um carrossel com capturas reais do app
   (tema DigitalJew, dados de exemplo; no celular, o Início moderno; no PC, o Layout Tradicional). Arrastar/rolar de lado no celular, setas e teclado no PC, Esc fecha. */
(function () {
  var TELAS = [
    ['1-inicio', 'Página inicial', 'Vendas do turno hora a hora, mesas ocupadas e a nova venda sempre à mão', 'O que saiu hoje e as comandas abertas, com os botões sempre à mão na coluna'],
    ['2-mesas', 'Mesas', 'Quais estão ocupadas, há quanto tempo e quanto cada uma já consumiu'],
    ['3-comanda', 'Comanda aberta', 'Mesa 7: cada pedido com horário, e o total em aberto'],
    ['4-pix', 'Cobrança por Pix', 'O QR Code sai na hora, já com o valor da comanda'],
    ['5-vendas', 'Relatórios de vendas', 'O que mais vendeu, lucro por produto e comparação com o período anterior'],
    ['6-gastos', 'Funcionários e gastos fixos', 'Cada funcionário com seu bonequinho, dia de pagamento e lembrete'],
    ['7-whats', 'Cobrança no WhatsApp', 'Quem deve há mais tempo aparece primeiro, com a mensagem de cobrança pronta para mandar']
  ];
  var gal = null, trilho, pontos, setaA, setaP, atual = 0, voltarFoco = null;
  function monta() {
    gal = document.createElement('div');
    gal.className = 'galeria'; gal.setAttribute('role', 'dialog'); gal.setAttribute('aria-modal', 'true'); gal.setAttribute('aria-label', 'Telas do BarFácil');
    gal.innerHTML = '<button class="galeria-fechar" type="button" aria-label="Fechar">✕</button>'
      + '<button class="galeria-seta ant" type="button" aria-label="Tela anterior">←</button><button class="galeria-seta prox" type="button" aria-label="Próxima tela">→</button>'
      + '<div class="galeria-trilho"></div><div class="galeria-pontos"></div>';
    document.body.appendChild(gal);
    trilho = gal.querySelector('.galeria-trilho'); pontos = gal.querySelector('.galeria-pontos');
    setaA = gal.querySelector('.ant'); setaP = gal.querySelector('.prox');
    gal.querySelector('.galeria-fechar').addEventListener('click', fecha);
    setaA.addEventListener('click', function () { vai(atual - 1); });
    setaP.addEventListener('click', function () { vai(atual + 1); });
    // clicar no fundo (fora da imagem) fecha
    trilho.addEventListener('click', function (e) { if (e.target.classList.contains('galeria-slide')) fecha(); });
    var t = 0;
    trilho.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(function () { marca(Math.round(trilho.scrollLeft / trilho.clientWidth)); }, 60); }, { passive: true });
    addEventListener('resize', function () { if (gal.classList.contains('aberta')) posSetas(); });
    document.addEventListener('keydown', function (e) {
      if (!gal.classList.contains('aberta')) return;
      if (e.key === 'Escape') { e.preventDefault(); fecha(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); vai(atual + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); vai(atual - 1); }
    });
  }
  function marca(i) {
    atual = Math.max(0, Math.min(TELAS.length - 1, i));
    [].forEach.call(pontos.children, function (b, k) { b.classList.toggle('on', k === atual); b.setAttribute('aria-current', k === atual ? 'true' : 'false'); });
    setaA.disabled = atual === 0; setaP.disabled = atual === TELAS.length - 1;
    posSetas();
  }
  // setas coladas na imagem (18 px de cada lado), sem sair da tela
  function posSetas() {
    var sl = trilho.children[atual], img = sl && sl.querySelector('img'); if (!img || !img.offsetWidth) return;
    var ri = img.getBoundingClientRect(), rs = sl.getBoundingClientRect(), rg = gal.getBoundingClientRect();
    var esq = ri.left - rs.left, dir = esq + ri.width, w = setaA.offsetWidth || 46, folga = 18;
    setaA.style.left = Math.max(16, esq - folga - w) + 'px';
    setaP.style.left = Math.min(rg.width - 16 - w, dir + folga) + 'px'; setaP.style.right = 'auto';
    setaA.style.top = setaP.style.top = (ri.top - rg.top + ri.height / 2) + 'px';
  }
  function vai(i, instantaneo) {
    i = Math.max(0, Math.min(TELAS.length - 1, i));
    trilho.scrollTo({ left: i * trilho.clientWidth, behavior: instantaneo ? 'auto' : 'smooth' }); marca(i);
  }
  function abre(tipo, botao) {
    if (!gal) monta();
    var cel = tipo === 'cel', sist = cel ? 'Android' : 'Windows';
    gal.classList.toggle('cel', cel);
    trilho.innerHTML = TELAS.map(function (t, k) {
      return '<figure class="galeria-slide"><img src="assets/img/app/' + (cel ? 'cel-' : 'pc-') + t[0] + '.webp" alt="BarFácil no ' + (cel ? 'celular' : 'computador') + ': ' + t[1] + '"' + (k > 1 ? ' loading="lazy"' : '') + '>'
        + '<figcaption>' + (k + 1) + ' / ' + TELAS.length + ' · ' + sist + '<b>' + t[1] + '</b><span>' + (!cel && t[3] ? t[3] : t[2]) + '</span></figcaption></figure>';
    }).join('');
    pontos.innerHTML = TELAS.map(function (t, k) { return '<button type="button" aria-label="' + t[1] + '"></button>'; }).join('');
    [].forEach.call(pontos.children, function (b, k) { b.addEventListener('click', function () { vai(k); }); });
    [].forEach.call(trilho.querySelectorAll('img'), function (im) { im.addEventListener('load', posSetas); });
    voltarFoco = botao;
    document.documentElement.classList.add('galeria-on');
    gal.classList.add('aberta');
    vai(0, true);
    gal.querySelector('.galeria-fechar').focus({ preventScroll: true });
  }
  function fecha() {
    gal.classList.remove('aberta');
    document.documentElement.classList.remove('galeria-on');
    if (voltarFoco) voltarFoco.focus({ preventScroll: true });
  }
  [].forEach.call(document.querySelectorAll('[data-galeria]'), function (b) {
    b.addEventListener('click', function () { abre(b.getAttribute('data-galeria'), b); });
  });
})();
