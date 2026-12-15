/* Trilha pontilhada da seção do produto: sai da direita do título, passa X px da borda direita do card,
   desce, vira à esquerda um pouco abaixo do meio do card, atravessa por trás dele, reaparece X px à
   esquerda e desce até o fim da seção. Recalcula sozinha quando o layout muda. */
(function () {
  var sec = document.getElementById('produto'); if (!sec) return;
  var h2 = sec.querySelector('.section-head h2'), card = sec.querySelector('.product-card'); if (!h2 || !card) return;
  var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
  svg.setAttribute('class', 'trilha-produto'); svg.setAttribute('aria-hidden', 'true'); svg.appendChild(path); sec.insertBefore(svg, sec.firstChild);
  function desenha() {
    var s = sec.getBoundingClientRect(), c = card.getBoundingClientRect(), rg = document.createRange(), dir = 0, top = 1e9, bot = -1e9;
    rg.selectNodeContents(h2); [].forEach.call(rg.getClientRects(), function (r) { if (r.width < 2) return; dir = Math.max(dir, r.right); top = Math.min(top, r.top); bot = Math.max(bot, r.bottom); });
    var calha = c.left - s.left, X = Math.max(10, Math.min(48, calha * .5));   // X: quanto a linha passa das bordas do card
    var x0 = dir - s.left + 18, y0 = (top + bot) / 2 - s.top, xd = c.right - s.left + X, xe = c.left - s.left - X, ym = c.top - s.top + c.height * .5 + 34;
    svg.setAttribute('width', s.width); svg.setAttribute('height', s.height); svg.setAttribute('viewBox', '0 0 ' + s.width + ' ' + s.height);
    path.setAttribute('d', 'M' + x0 + ' ' + y0 + 'H' + xd + 'V' + ym + 'H' + xe + 'V' + s.height);
  }
  desenha(); addEventListener('load', desenha); addEventListener('resize', desenha);
  if (window.ResizeObserver) new ResizeObserver(desenha).observe(sec);
})();
