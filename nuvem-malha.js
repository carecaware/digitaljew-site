/* Malha do fundo da seção da nuvem: pontos espalhados e ligados por traços retos (triângulos, como um "plexo"),
   pousados sobre um terreno em perspectiva que ondula devagar. Os vizinhos são escolhidos no próprio terreno
   (uma vez só), então os triângulos sobem e descem com as ondas. Embaixo a malha passa das bordas (sem cantos
   vazios); para o fundo/alto, os pontos ficam menores e vão sumindo.
   Só anima enquanto a seção está na tela; para quem reduz animações, fica parada. */
function iniciaMalha(cv, extende) {
  var sec = cv.parentElement, ctx = cv.getContext('2d'), W = 0, H = 0, HS = 0, EX = 0, dpr = 1, rodando = false, naTela = false, P = [], L = [], CA = null;
  var parado = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COR = '88,192,208', Z0 = .92, Z1 = 4.6;
  function tamanho() {
    // a malha passa do fim da seção e entra na seguinte (downloads), sumindo aos poucos lá dentro
    var prox = extende ? sec.nextElementSibling : null;
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = sec.clientWidth; HS = sec.clientHeight;
    EX = prox ? Math.round(Math.min(prox.offsetHeight * .7, W < 700 ? 520 : 460)) : 0; H = HS + EX;
    cv.style.height = H + 'px';
    // área dos cards: ali a malha fica quase apagada, para não poluir o texto
    var li = extende && sec.querySelector('.nuvem-lista'), rs = sec.getBoundingClientRect();
    if (li) { var rl = li.getBoundingClientRect(); CA = [rl.left - rs.left, rl.top - rs.top, rl.right - rs.left, rl.bottom - rs.top]; } else CA = null;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    // pontos no terreno: X de um lado ao outro (passando das bordas), Z = profundidade (perto embaixo, longe em cima)
    var n = extende ? (W < 700 ? 44 : 110) : Math.max(40, Math.min(90, Math.round(W / 6))); P = [];
    for (var i = 0; i < n; i++) {
      var w = Math.pow(Math.random(), 1.35), Z = Z0 + w * (Z1 - Z0), larg = 2.3 + w * 3.2;   // mais pontos perto (embaixo)
      P.push({ X: (Math.random() * 2 - 1) * larg, Z: Z, w: w, r: Math.random() < .12 ? 2.4 : 1.5 });
    }
    // ligações: vizinhos próximos no próprio terreno (a distância permitida cresce com a profundidade)
    L = [];
    for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) {
      var dx = P[a].X - P[b].X, dz = P[a].Z - P[b].Z, lim = .55 + (P[a].Z + P[b].Z) * .11;
      if (dx * dx + dz * dz < lim * lim) L.push([a, b, Math.sqrt(dx * dx + dz * dz) / lim]);
    }
    // celular: malha rarefeita. Cada ponto fica só com as ligações mais curtas (no máximo 3), sem emaranhado de linhas
    if (extende && W < 700) {
      var grau = []; L.sort(function (p, q) { return p[2] - q[2]; });
      L = L.filter(function (l) { var x = grau[l[0]] || 0, y = grau[l[1]] || 0; if (x > 2 || y > 2) return false; grau[l[0]] = x + 1; grau[l[1]] = y + 1; return true; });
    }
  }
  function onda(X, Z, t) { return .9 + .22 * Math.sin(X * 1.6 + t * .35) * Math.cos(Z * 1.9 - t * .28) + .1 * Math.sin((X + Z) * 2.4 + t * .5); }
  function quadro(agora) {
    var t = parado ? 3 : agora / 1000, n = P.length, S = [], i;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    // escala vertical: os pontos do fundo ficam no alto da seção (acima do meio) e os de perto passam do fim do canvas
    // no celular a malha fica bem mais acima: o fundo encosta no topo da seção e a parte de perto termina antes do fim dela
    var mob = extende && W < 700, yLonge = mob ? HS * .02 : HS * .3, yPerto = mob ? HS * .78 : H * 1.02;
    var K = (yPerto - yLonge) / (.98 - .196), topo = yLonge - .196 * K;
    for (i = 0; i < n; i++) {
      var p = P[i], e = 1 / p.Z, Y = onda(p.X, p.Z, t);
      S[i] = [W / 2 + p.X * e * W * .42, topo + Y * e * K, 1 - p.w];   // [x, y, perto(1)…longe(0)]
    }
    // transição suave: começa a clarear um pouco antes do fim da seção e some aos poucos ao longo da seção seguinte
    var ini = HS - EX * .3, fim = HS + EX * .95;
    for (i = 0; i < n; i++) { var y = S[i][1], k = fim > ini ? (y - ini) / (fim - ini) : 0; k = k <= 0 ? 0 : k >= 1 ? 1 : k; S[i][3] = 1 - k * k * (3 - 2 * k);
      if (CA) {   // perto/dentro dos cards: some quase tudo (sobra 8%), voltando ao normal 90px fora
        var ox = Math.max(CA[0] - S[i][0], 0, S[i][0] - CA[2]), oy = Math.max(CA[1] - y, 0, y - CA[3]), m = Math.min(1, Math.sqrt(ox * ox + oy * oy) / 90);
        S[i][3] *= .08 + .92 * m * m * (3 - 2 * m);
      }
    }
    ctx.lineWidth = 1;
    for (i = 0; i < L.length; i++) {
      var A = S[L[i][0]], B = S[L[i][1]], perto = Math.min(A[2], B[2]), al = (1 - L[i][2] * .6) * (.06 + .34 * perto * perto) * Math.min(A[3], B[3]);
      if (al < .01) continue;
      ctx.strokeStyle = 'rgba(' + COR + ',' + al.toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
    }
    for (i = 0; i < n; i++) {
      var q = S[i], pr = q[2];
      if (q[3] <= .01) continue;
      ctx.fillStyle = 'rgba(' + COR + ',' + ((.15 + .6 * pr * pr) * q[3]).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(q[0], q[1], P[i].r * (.55 + .7 * pr), 0, 6.2832); ctx.fill();
    }
    if (!parado && naTela && !document.hidden) requestAnimationFrame(quadro); else rodando = false;
  }
  function liga() { if (!rodando) { rodando = true; requestAnimationFrame(quadro); } }
  var ultimoW = 0, ultimoH = 0;
  function refaz() { if (sec.clientWidth === ultimoW && Math.abs(sec.clientHeight - ultimoH) < 40 && cv.height) return; ultimoW = sec.clientWidth; ultimoH = sec.clientHeight; tamanho(); liga(); }
  refaz(); liga();
  addEventListener('resize', refaz);
  if (window.ResizeObserver) new ResizeObserver(refaz).observe(sec);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { naTela = es[0].isIntersecting; if (naTela) liga(); }).observe(sec); else naTela = true;
  document.addEventListener('visibilitychange', function () { if (!document.hidden && naTela) liga(); });
}
(function () {
  var a = document.querySelector('.nuvem-malha'); if (a) iniciaMalha(a, true);   // seção da nuvem (passa para a seção seguinte)
  var b = document.querySelector('.cad-malha canvas'); if (b) iniciaMalha(b, false);   // cadastro: só dentro do quadro
})();
