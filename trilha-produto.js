/* Trilha pontilhada da seção do produto: nasce por trás do card, um pouco abaixo do meio, sai X px à
   esquerda dele e desce até o fim da seção. Recalcula sozinha quando o layout muda. */
(function () {
  var sec = document.getElementById('produto'); if (!sec) return;
  var card = sec.querySelector('.product-card'); if (!card) return;
  var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
  svg.setAttribute('class', 'trilha-produto'); svg.setAttribute('aria-hidden', 'true'); svg.appendChild(path); sec.insertBefore(svg, sec.firstChild);
  function desenha() {
    var s = sec.getBoundingClientRect(), c = card.getBoundingClientRect();
    var calha = c.left - s.left, X = Math.max(10, Math.min(48, calha * .5));   // X: quanto a linha passa das bordas do card
    var xm = c.left - s.left + c.width * .5, xe = c.left - s.left - X, ym = c.top - s.top + c.height * .5 + 34;
    svg.setAttribute('width', s.width); svg.setAttribute('height', s.height); svg.setAttribute('viewBox', '0 0 ' + s.width + ' ' + s.height);
    path.setAttribute('d', 'M' + xm + ' ' + ym + 'H' + xe + 'V' + s.height);   // nasce por trás do card
  }
  desenha(); addEventListener('load', desenha); addEventListener('resize', desenha);
  if (window.ResizeObserver) new ResizeObserver(desenha).observe(sec);
})();

/* "Para quem é": o texto da direita começa na altura da linha "pro meu estabelecimento?" (só com duas colunas) */
(function () {
  var wrap = document.querySelector('.pq-wrap'); if (!wrap) return;
  var dir = wrap.querySelector('.pq-dir'), linha = wrap.querySelector('.pq-esq h2 span'); if (!dir || !linha) return;
  function alinha() {
    dir.style.paddingTop = '';
    var h2 = wrap.querySelector('.pq-esq h2').getBoundingClientRect(), d = dir.getBoundingClientRect();
    if (d.left - h2.left < 40) return;   // uma coluna só (celular): fica como está
    var rects = linha.getClientRects(); if (!rects.length) return;
    dir.style.paddingTop = Math.max(0, rects[0].top - d.top) + 'px';
  }
  alinha(); addEventListener('load', alinha); addEventListener('resize', alinha);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(alinha);
})();
