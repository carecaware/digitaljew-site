(() => {
  const config=window.DIGITALJEW_CONFIG||{};
  // Novidades vêm da função download-instalador do Supabase, que lê as releases privadas do GitHub.
  const api=config.supabaseUrl ? `${config.supabaseUrl}/functions/v1/download-instalador` : '';
  const $=id=>document.getElementById(id);
  const date=v=>new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'long',year:'numeric'}).format(new Date(v));
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Novidades: notas das versões publicadas. O download fica na Área do Cliente.
  async function load(){
    if(!$('release-list'))return;
    const vazio='<div class="empty-state">As novidades de cada versão aparecem aqui assim que forem publicadas.</div>';
    try{
      if(!api)throw new Error('sem configuração');
      const res=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json',apikey:config.supabaseKey,Authorization:'Bearer '+config.supabaseKey},body:JSON.stringify({acao:'novidades'})});
      const j=await res.json();
      if(!res.ok||!j.ok)throw new Error(j.motivo||('HTTP '+res.status));
      const releases=j.versoes||[];
      if(!releases.length){$('release-list').innerHTML=vazio;return;}
      list(releases);
    }catch(e){ $('release-list').innerHTML=vazio; }
  }
  function list(rs){$('release-list').innerHTML=rs.map(r=>`<article class="release-item"><div class="release-date">${esc(date(r.published_at||r.created_at))}</div><div class="release-body"><h3>${esc(r.name||r.tag_name)}</h3><p>${esc(r.body||'Notas desta versão ainda não foram adicionadas.')}</p><span class="release-link">${esc((r.assets||[]).map(a=>a.name).join(' · '))}</span></div><div class="release-tag">${esc(r.tag_name||'RELEASE')}</div></article>`).join('');}
  document.querySelector('.menu-toggle')?.addEventListener('click',e=>{const n=document.querySelector('.nav'),o=n.classList.toggle('open');e.currentTarget.setAttribute('aria-expanded',String(o));});
  document.querySelectorAll('.nav a').forEach(a=>a.addEventListener('click',()=>document.querySelector('.nav').classList.remove('open')));
  (()=>{const h=document.querySelector('.hero');if(!h)return;const go=()=>h.classList.add('in');if(!('IntersectionObserver' in window))return go();const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){go();io.disconnect();}},{threshold:.1});io.observe(h);})();
  (()=>{const fotos=[...document.querySelectorAll('.revela')];if(!fotos.length)return;
    const checa=()=>{for(let i=fotos.length-1;i>=0;i--){const r=fotos[i].getBoundingClientRect();if(r.top+r.height*.25<=innerHeight){fotos[i].classList.add('in');fotos.splice(i,1);}}if(!fotos.length){removeEventListener('scroll',agenda);removeEventListener('resize',agenda);}};
    let pend=false;const agenda=()=>{if(pend)return;pend=true;requestAnimationFrame(()=>{pend=false;checa();});};
    addEventListener('scroll',agenda,{passive:true});addEventListener('resize',agenda);addEventListener('load',agenda);checa();})();
  (()=>{const c=document.querySelector('.copo');if(!c)return;const go=()=>c.classList.add('enche');if(!('IntersectionObserver' in window))return go();const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){go();io.disconnect();}},{threshold:1});io.observe(c);
    c.closest('.download-panel')?.addEventListener('touchstart',()=>{c.classList.remove('enche');void c.offsetWidth;go();},{passive:true});})();
  document.querySelectorAll('.perk-toggle').forEach(b=>{const panel=document.getElementById(b.getAttribute('aria-controls'));const set=o=>{b.setAttribute('aria-expanded',String(o));panel.hidden=!o;};b.addEventListener('click',()=>set(b.getAttribute('aria-expanded')!=='true'));panel.addEventListener('click',()=>set(false));});
  $('year').textContent=new Date().getFullYear();load();
})();
/* "Entenda como funciona": rola até deixar "01 / NOSSO PRODUTO" a ~10px do topo da tela */
(function () {
  var link = document.querySelector('.hero a[href="#produto"]'), alvo = document.querySelector('#produto .kicker');
  if (!link || !alvo) return;
  link.addEventListener('click', function (e) {
    e.preventDefault();
    var y = alvo.getBoundingClientRect().top + scrollY - 10;
    scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    history.replaceState(null, '', '#produto');
  });
})();

/* "sempre guardados": centraliza a seção da nuvem na tela; se ela for mais alta que a tela, para com o topo dela colado no topo da tela */
(function () {
  var link = document.querySelector('a.destaque-nuvem'), sec = document.getElementById('seguranca');
  if (!link || !sec) return;
  link.addEventListener('click', function (e) {
    e.preventDefault();
    var r = sec.getBoundingClientRect(), topo = r.top + scrollY, h = r.height, H = innerHeight;
    var y = h <= H ? topo - (H - h) / 2 : topo;
    scrollTo({ top: Math.max(0, y), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    history.replaceState(null, '', '#seguranca');
  });
})();

/* Botão da orbe (+/−): mostra e esconde o bloco de faturamento dentro da seção 02 */
(function () {
  var bt = document.querySelector('.fat-toggle'), caixa = document.querySelector('.fat-recolhe'); if (!bt || !caixa) return;
  var dentro = caixa.querySelector('.fat-recolhe-in');
  bt.addEventListener('click', function () {
    var abrir = bt.getAttribute('aria-expanded') !== 'true';
    bt.setAttribute('aria-expanded', String(abrir)); bt.classList.add('usado');   // as reticências somem depois do 1º clique
    caixa.classList.toggle('aberto', abrir);
    if (abrir) dentro.removeAttribute('inert'); else dentro.setAttribute('inert', '');
    bt.querySelector('.sr-only').textContent = abrir ? 'Esconder: como o BarFácil ajuda no faturamento' : 'Mostrar mais: como o BarFácil ajuda no faturamento';
  });
})();

/* "Ver downloads": rola até deixar "04 / CENTRAL DE DOWNLOADS" a ~10px do topo da tela */
(function () {
  var link = document.querySelector('.product-acoes a[href="#downloads"]'), alvo = document.querySelector('#downloads .kicker');
  if (!link || !alvo) return;
  link.addEventListener('click', function (e) {
    e.preventDefault();
    scrollTo({ top: alvo.getBoundingClientRect().top + scrollY - 10, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    history.replaceState(null, '', '#downloads');
  });
})();

// Pressão 3D: as fotos e a comanda "flutuam"; com o mouse sobre um canto ou lateral, aquele ponto afunda de leve
// (inclina no eixo Z). A pressão é forte bem na borda e some rápido em direção ao meio. Só em PC com mouse.
(function () {
  if (!window.matchMedia || !matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  [].forEach.call(document.querySelectorAll('.hero-photo, .pq-foto, .receipt'), function (el) {
    var MAX = el.classList.contains('receipt') ? 5.5 : 1.2, pend = false, ev = null, base = null, ativo = false;
    el.parentElement.classList.add('pressao-pai');
    el.classList.add('pressao');
    // mede a caixa "em repouso" (sem a inclinação), senão o canto afundado foge do mouse e o efeito pisca
    function caixa() { if (!base) { var rt = el.style.rotate, sc = el.style.scale; el.style.transition = 'none'; el.style.rotate = ''; el.style.scale = ''; base = el.getBoundingClientRect(); el.style.rotate = rt; el.style.scale = sc; el.offsetWidth; el.style.transition = ''; } return base; }
    function solta() { if (ativo) { ativo = false; el.style.rotate = ''; el.style.scale = ''; } }
    function aplica() {
      pend = false; if (!ev) return;
      if (!ativo) base = el.getBoundingClientRect();   // em repouso: mede direto (acompanha animações e mudanças de layout)
      var r = caixa(), u = ((ev.clientX - r.left) / r.width) * 2 - 1, v = ((ev.clientY - r.top) / r.height) * 2 - 1;
      if (Math.abs(u) > 1.02 || Math.abs(v) > 1.02) { solta(); return; }
      u = Math.max(-1, Math.min(1, u)); v = Math.max(-1, Math.min(1, v));
      var b = Math.max(Math.abs(u), Math.abs(v)), k = (b - .4) / .6; k = k <= 0 ? 0 : k >= 1 ? 1 : k; var s = k * k * (3 - 2 * k);   // 0 no meio → 1 na borda
      var ax = -v * s * MAX, ay = u * s * MAX, ang = Math.sqrt(ax * ax + ay * ay);   // eixo X: cima/baixo afunda; eixo Y: esquerda/direita
      if (ang < .05) { solta(); return; }
      if (ang > MAX * 1.15) ang = MAX * 1.15;   // nos cantos não passa muito do máximo
      ativo = true;
      var nn = Math.sqrt(ax * ax + ay * ay); el.style.rotate = (ax / nn).toFixed(3) + ' ' + (ay / nn).toFixed(3) + ' 0 ' + ang.toFixed(2) + 'deg';
      el.style.scale = (1 - (el.classList.contains('receipt') ? .0125 : .004) * s).toFixed(4);
    }
    function agenda() { if (!pend) { pend = true; requestAnimationFrame(aplica); } }
    addEventListener('pointermove', function (e) { ev = e; agenda(); }, { passive: true });
    addEventListener('scroll', function () { base = null; agenda(); }, { passive: true });
    addEventListener('resize', function () { base = null; });
    document.addEventListener('pointerleave', function () { ev = null; solta(); });
  });
})();

/* "Produto" no cabeçalho: leva até "01 / NOSSO PRODUTO" a poucos pixels do topo da tela
   (também quando se chega de outra página com index.html#produto) */
(function () {
  var alvo = document.querySelector('#produto .kicker'); if (!alvo) return;
  function vai(suave) { scrollTo({ top: alvo.getBoundingClientRect().top + scrollY - 10, behavior: suave && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' }); }
  [].forEach.call(document.querySelectorAll('.nav a[href="#produto"]'), function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault(); vai(true); history.replaceState(null, '', '#produto');
      var n = document.querySelector('.nav'); if (n && n.classList.contains('open')) { n.classList.remove('open'); var t = document.querySelector('.menu-toggle'); if (t) t.setAttribute('aria-expanded', 'false'); }
    });
  });
  if (location.hash === '#produto') addEventListener('load', function () { setTimeout(function () { vai(false); }, 60); });
})();
