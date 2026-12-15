/* Gráfico 3D da seção de faturamento: folha quadrada quadriculada, levemente curva (convexa em direção à tela),
   com o gráfico desenhado nela e uma seta dourada ascendente flutuando à frente, com sombra na folha.
   Balança devagar só enquanto está na tela; para quem reduz animações, fica parado. */
(function () {
  var cv = document.querySelector('.fat-grafico'); if (!cv) return;
  var ctx = cv.getContext('2d'), W = 0, dpr = 1, rodando = false, naTela = false;
  var parado = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var B = .3, F = 3.4;   // curvatura da folha e distância da câmera
  var dados = [-.62, -.5, -.56, -.3, -.36, -.08, .02, -.04, .28, .46, .4, .7];
  var seta = [[-.78, -.7], [-.36, -.22], [-.06, -.4], [.42, .26]], ponta = [.8, .74];
  function tamanho() { dpr = Math.min(window.devicePixelRatio || 1, 2); W = cv.clientWidth; cv.width = Math.round(W * dpr); cv.height = Math.round(W * dpr); }
  function superf(u, v) { return -B * (1 - u * u) * (1 - v * v); }
  var rx, ry;
  function proj(u, v, lift) {
    var x = u, y = -v, z = superf(u, v) - (lift || 0);
    var x1 = x * Math.cos(ry) + z * Math.sin(ry), z1 = -x * Math.sin(ry) + z * Math.cos(ry);
    var y1 = y * Math.cos(rx) - z1 * Math.sin(rx), z2 = y * Math.sin(rx) + z1 * Math.cos(rx);
    var k = F / (F + z2), R = W * .34; return [W / 2 + x1 * k * R, W * .5 + y1 * k * R];
  }
  function linhaUV(pts, lift) { pts.forEach(function (p, i) { var q = proj(p[0], p[1], lift); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); }
  function curva(u0, v0, u1, v1, n) { var a = []; for (var i = 0; i <= n; i++) a.push([u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * i / n]); return a; }
  // contorno da seta (fita em zigue-zague + ponta), no plano da folha
  function contornoSeta() {
    var L = seta.concat([ponta]), w = .055, esq = [], dir = [];
    for (var i = 0; i < seta.length; i++) {
      var a = L[Math.max(0, i - 1)], b = L[i], c = L[i + 1];
      var d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]];
      if (i === 0) d1 = d2;
      var n1 = norm([-d1[1], d1[0]]), n2 = norm([-d2[1], d2[0]]), n = norm([n1[0] + n2[0], n1[1] + n2[1]]), esc = w / Math.max(.4, n[0] * n2[0] + n[1] * n2[1]);
      esq.push([b[0] + n[0] * esc, b[1] + n[1] * esc]); dir.push([b[0] - n[0] * esc, b[1] - n[1] * esc]);
    }
    var ult = seta[seta.length - 1], d = norm([ponta[0] - ult[0], ponta[1] - ult[1]]), nn = [-d[1], d[0]], base = [ponta[0] - d[0] * .24, ponta[1] - d[1] * .24];
    esq.push([base[0] + nn[0] * w, base[1] + nn[1] * w], [base[0] + nn[0] * .15, base[1] + nn[1] * .15]);
    dir.push([base[0] - nn[0] * w, base[1] - nn[1] * w], [base[0] - nn[0] * .15, base[1] - nn[1] * .15]);
    return esq.concat([ponta], dir.reverse());
  }
  function norm(a) { var l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; }
  var SETA = contornoSeta();
  function quadro(agora) {
    var t = parado ? 0 : agora / 1000;
    ry = -.36 + .08 * Math.sin(t * .35); rx = .3 + .05 * Math.sin(t * .27);
    var lift = .3 + .035 * Math.sin(t * 1.1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, W);
    // folha
    var borda = curva(-1, -1, 1, -1, 24).concat(curva(1, -1, 1, 1, 24), curva(1, 1, -1, 1, 24), curva(-1, 1, -1, -1, 24));
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 24;
    var c0 = proj(0, 0), g = ctx.createRadialGradient(c0[0] - W * .08, c0[1] - W * .1, W * .02, c0[0], c0[1], W * .55);
    g.addColorStop(0, '#2b4058'); g.addColorStop(1, '#1a293a');
    ctx.beginPath(); linhaUV(borda); ctx.closePath(); ctx.fillStyle = g; ctx.fill(); ctx.restore();
    // quadriculado
    ctx.lineWidth = 1;
    for (var i = -10; i <= 10; i++) { var k = i / 10, forte = i % 5 === 0;
      ctx.strokeStyle = forte ? 'rgba(88,192,208,.32)' : 'rgba(88,192,208,.13)';
      ctx.beginPath(); linhaUV(curva(k, -1, k, 1, 20)); ctx.stroke(); ctx.beginPath(); linhaUV(curva(-1, k, 1, k, 20)); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(88,192,208,.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); linhaUV(borda); ctx.closePath(); ctx.stroke();
    // colunas e linha do gráfico, desenhadas na folha
    var n = dados.length, pts = dados.map(function (v, i) { return [-.85 + 1.7 * i / (n - 1), v]; });
    pts.forEach(function (p) { ctx.beginPath(); linhaUV([[p[0] - .045, -.85], [p[0] + .045, -.85], [p[0] + .045, p[1]], [p[0] - .045, p[1]]]); ctx.closePath(); ctx.fillStyle = 'rgba(88,192,208,.14)'; ctx.fill(); });
    var area = [[pts[0][0], -.85]].concat(pts, [[pts[n - 1][0], -.85]]), ga = ctx.createLinearGradient(0, proj(0, .8)[1], 0, proj(0, -.85)[1]);
    ga.addColorStop(0, 'rgba(88,192,208,.35)'); ga.addColorStop(1, 'rgba(88,192,208,0)');
    ctx.beginPath(); linhaUV(area); ctx.closePath(); ctx.fillStyle = ga; ctx.fill();
    ctx.strokeStyle = '#58c0d0'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.beginPath(); linhaUV(pts); ctx.stroke();
    pts.forEach(function (p) { var q = proj(p[0], p[1]); ctx.beginPath(); ctx.arc(q[0], q[1], 3, 0, 6.2832); ctx.fillStyle = '#9fe6f0'; ctx.fill(); });
    // sombra da seta na folha
    ctx.save(); ctx.filter = 'blur(' + Math.round(W * .014) + 'px)'; ctx.fillStyle = 'rgba(5,12,20,.55)';
    ctx.beginPath(); linhaUV(SETA.map(function (p) { return [p[0] + .05, p[1] - .07]; }), 0); ctx.closePath(); ctx.fill(); ctx.restore();
    // seta: base (espessura) e face de cima, flutuando à frente da folha
    ctx.beginPath(); linhaUV(SETA, lift - .045); ctx.closePath(); ctx.fillStyle = '#9a6a14'; ctx.fill();
    var a0 = proj(-.8, -.7, lift), a1 = proj(.8, .74, lift), gs = ctx.createLinearGradient(a0[0], a0[1], a1[0], a1[1]);
    gs.addColorStop(0, '#d8952a'); gs.addColorStop(.55, '#f8c058'); gs.addColorStop(1, '#ffe4a3');
    ctx.beginPath(); linhaUV(SETA, lift); ctx.closePath(); ctx.fillStyle = gs; ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,.8)'; ctx.lineWidth = 1; ctx.stroke();
    if (!parado && naTela && !document.hidden) requestAnimationFrame(quadro); else rodando = false;
  }
  function liga() { if (!rodando) { rodando = true; requestAnimationFrame(quadro); } }
  tamanho(); liga();
  addEventListener('resize', function () { tamanho(); liga(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { naTela = es[0].isIntersecting; if (naTela) liga(); }).observe(cv); else naTela = true;
  document.addEventListener('visibilitychange', function () { if (!document.hidden && naTela) liga(); });
})();
