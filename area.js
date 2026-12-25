/* Área interna do cliente: assinatura, estabelecimentos, downloads, dados de pagamento e meus dados.
 * Só abre para quem está logado; o login fica guardado até o cliente clicar em "Sair" (ver conta.js). */
(() => {
  const { cfg, sb, digits, maskPhone, phoneE164, validPhone, msg, busy, ligarMedidor } = window.DJ;
  const $ = id => document.getElementById(id);
  const ENTRAR = 'cadastro.html#entrar';
  let user = null, saindo = false;

  const PLANOS = { teste: 'Teste', basica: 'Básica', premium: 'Premium' };
  const PLATAFORMAS = { windows: 'Windows (computador)', mobile: 'Mobile (celular Android)', web: 'Web (navegador)' };
  const SITUACAO = {
    ativa: 'Ativa', teste: 'Em teste', aguardando_ativacao: 'Aguardando ativação',
    teste_encerrado: 'Teste encerrado', expirada: 'Expirada', cancelada: 'Cancelada'
  };
  let licencas = [], estabs = [];
  const nomeEstab = id => (estabs.find(e => e.id === id) || {}).titulo;
  const PRECOS = cfg.precos || {};
  const dataLonga = d => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(new Date(d));
  const reais = v => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- telas (menu) ---------- */
  let telaAtual = 'assinatura';
  function mostrarView(nome) {
    if (!document.querySelector(`.area-view[data-view="${nome}"]`)) nome = 'assinatura';
    telaAtual = nome;
    document.querySelectorAll('.area-view').forEach(v => { v.hidden = v.dataset.view !== nome; });
    document.querySelectorAll('.area-nav [data-view]').forEach(a => a.toggleAttribute('aria-current', a.dataset.view === nome));
  }
  function rota() {
    const h = location.hash.slice(1);
    if (h === 'pagamento') { mostrarView('assinatura'); abrirPagamento(); }
    else { fecharPagamento(true); mostrarView(h || 'assinatura'); }
  }
  window.addEventListener('hashchange', rota);
  // clique no menu: troca a tela na hora, mesmo que o endereço já aponte para ela
  document.querySelectorAll('.area-nav [data-view], a[href^="#"][data-view]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    fecharPagamento(true);
    if (location.hash !== '#' + a.dataset.view) history.pushState(null, '', '#' + a.dataset.view);
    mostrarView(a.dataset.view);
  }));

  /* ---------- assinatura: vem das licenças do app (função minhas_licencas no Supabase) ---------- */
  function cardLicenca(l) {
    const teste = l.plano === 'teste';
    const encerrada = l.situacao === 'expirada' || l.situacao === 'teste_encerrado';
    let dataRotulo, dataValor;
    if (teste) {
      dataRotulo = 'Fim do teste';
      dataValor = l.teste_termina_em ? dataLonga(l.teste_termina_em)
        : `${l.dias_teste} dias a partir da 1ª ativação`;
    } else if (l.situacao === 'cancelada') {
      dataRotulo = 'Pode usar até';
      dataValor = dataLonga(l.cancelada_ate);
    } else {
      dataRotulo = 'Próxima cobrança';
      dataValor = encerrada ? '—' : l.proxima_cobranca ? dataLonga(l.proxima_cobranca) : 'Começa quando o app for ativado';
    }
    const vPlano = PRECOS[(l.volta_para_basica_em ? 'basica' : l.plano) + sufixo(l)];
    const preco = encerrada || l.situacao === 'cancelada' ? null : teste ? 'Grátis durante o teste' : vPlano != null ? `${reais(vPlano)} por ${porPeriodo(l)}` : null;
    const aviso = l.situacao === 'cancelada'
      ? `<p class="plan-note">Assinatura cancelada. Você ainda pode usar o BarFácil até <strong>${esc(dataLonga(l.cancelada_ate))}</strong>; depois disso o app para de funcionar. Mudou de ideia? Dá para reverter até essa data.</p>`
      : l.volta_para_basica_em
      ? `<p class="plan-note">Você pediu para voltar à versão Básica. O Premium vale até ${esc(dataLonga(l.volta_para_basica_em))}; depois disso o app passa para a Básica.</p>`
      : l.anual_desde
      ? `<p class="plan-note">Troca marcada: a partir de <strong>${esc(dataLonga(l.anual_desde + 'T12:00:00'))}</strong>, esta licença passa para o plano anual (${esc(reais(valorAnualLic(l)))} por ano, 12 meses pelo preço de 10).</p>`
      : l.mensal_desde
      ? `<p class="plan-note">Troca marcada: quando o ano pago acabar, em <strong>${esc(dataLonga(l.mensal_desde + 'T12:00:00'))}</strong>, esta licença volta para o plano mensal e entra na sua fatura mensal.</p>`
      : l.situacao === 'teste_encerrado' ? '<p class="plan-note">Seu período de teste terminou. Fale com a gente para continuar usando o BarFácil.</p>'
      : l.situacao === 'expirada' ? '<p class="plan-note">Esta licença expirou. Fale com a gente para renovar.</p>' : '';
    return `<article class="plan-card plan-${esc(l.plano)}${encerrada ? ' plan-off' : ''}${l.situacao === 'cancelada' ? ' plan-cancelada' : ''}">
      <div class="plan-top"><span class="plan-label">LICENÇA •••• ${esc(l.final_chave)}</span><span class="plan-status status-${esc(l.situacao)}">${esc(SITUACAO[l.situacao] || l.situacao)}</span></div>
      <h2>BarFácil <span>${esc(PLANOS[l.plano] || l.plano)}</span></h2>
      <dl class="plan-meta${preco ? '' : ' two'}">
        <div><dt>Versão do app</dt><dd>${esc(PLATAFORMAS[l.plataforma] || l.plataforma || '—')}</dd></div>
        <div><dt>${dataRotulo}</dt><dd>${esc(dataValor)}</dd></div>
        ${preco ? `<div><dt>${teste ? 'Valor' : l.ciclo === 'anual' ? 'Plano anual' : 'Plano mensal'}</dt><dd>${esc(preco)}</dd></div>` : ''}
      </dl>${aviso}${l.estabelecimento_id && nomeEstab(l.estabelecimento_id) ? `<p class="plan-estab">Estabelecimento: <a href="#estabelecimentos" data-view="estabelecimentos">${esc(nomeEstab(l.estabelecimento_id))}</a></p>` : ''}${blocoGarcons(l)}${acoesLicenca(l)}
    </article>`;
  }

  /* ---------- aparelhos de garçom (vagas pagas por licença) ---------- */
  // aparelho extra: um preço na Premium e outro na Básica
  // (a volta para a Básica marcada já conta como Básica; licença anual usa o preço anual)
  const premiumCobrado = l => l.plano === 'premium' && !l.volta_para_basica_em;
  const sufixo = l => l && l.ciclo === 'anual' ? '_anual' : '';
  const precoGarcom = l => { if (!l) return null; const v = PRECOS[(premiumCobrado(l) ? 'aparelho_extra' : 'aparelho_extra_basica') + sufixo(l)]; return v != null ? v : PRECOS.aparelho_extra; };
  const porPeriodo = l => l && l.ciclo === 'anual' ? 'ano' : 'mês';
  const podeGarcom = l => l.plano !== 'teste' && l.situacao === 'ativa';
  function blocoGarcons(l) {
    if (!podeGarcom(l) && !l.aux_vagas) return '';
    const pg = precoGarcom(l), preco = pg != null ? ` (+ ${reais(pg)}/${porPeriodo(l)})` : '';
    return `<div class="plan-garcons"><span>Aparelhos de garçom: <b>${l.aux_em_uso || 0} de ${l.aux_vagas || 0}</b> em uso</span>`
      + (podeGarcom(l) ? `<button type="button" class="link-button" data-garcom="${esc(l.id)}">+ Adicionar aparelho de garçom${esc(preco)}</button>` : '') + '</div>';
  }

  function acoesLicenca(l) {
    const b = [];
    if (l.plano !== 'teste') b.push(`<button type="button" class="link-button" data-ver-chave="${esc(l.id)}">Ver chave</button>`);
    if (l.cobranca_site && l.situacao === 'ativa') {
      if (l.volta_para_basica_em) b.push(`<button type="button" class="link-button" data-manter-premium="${esc(l.id)}">Continuar na Premium</button>`);
      else if (l.plano === 'basica') b.push(`<button type="button" class="link-button destaque" data-upgrade="${esc(l.id)}">Mudar para a Premium</button>`);
      if (l.anual_desde || l.mensal_desde) b.push(`<button type="button" class="link-button" data-ciclo="desfazer" data-lic="${esc(l.id)}">Desfazer troca de plano</button>`);
      else b.push(`<button type="button" class="link-button" data-ciclo="${l.ciclo === 'anual' ? 'mensal' : 'anual'}" data-lic="${esc(l.id)}">${l.ciclo === 'anual' ? 'Mudar para o mensal' : 'Mudar para o anual'}</button>`);
    }
    if (l.situacao === 'cancelada') b.push(`<button type="button" class="link-button" data-reverter="${esc(l.id)}">Reverter cancelamento</button>`);
    else if (l.pode_cancelar) b.push(`<button type="button" class="link-button perigo" data-cancelar="${esc(l.id)}">Cancelar assinatura</button>`);
    return b.length ? `<div class="plan-acoes">${b.join('')}</div>` : '';
  }
  // quanto a licença passa a custar por ano (plano + aparelhos de garçom)
  const valorAnualLic = l => (PRECOS[(premiumCobrado(l) ? 'premium' : 'basica') + '_anual'] || 0) + (l.aux_vagas || 0) * (PRECOS[(premiumCobrado(l) ? 'aparelho_extra' : 'aparelho_extra_basica') + '_anual'] || 0);
  const valorMensalLic = l => (PRECOS[premiumCobrado(l) ? 'premium' : 'basica'] || 0) + (l.aux_vagas || 0) * (PRECOS[premiumCobrado(l) ? 'aparelho_extra' : 'aparelho_extra_basica'] || 0);

  async function carregarAssinaturas() {
    const [r1, r2] = await Promise.all([sb.rpc('minhas_licencas'), sb.from('estabelecimentos').select('id, titulo, endereco, tipo, created_at').order('created_at')]);
    if (r1.error) { console.error(r1.error); return msg($('erro-assinatura'), 'Não foi possível carregar sua assinatura agora. Recarregue a página em instantes.'); }
    if (r2.error) console.error(r2.error);
    licencas = r1.data || []; estabs = r2.data || [];
    $('assinaturas').innerHTML = licencas.map(cardLicenca).join('');
    $('sem-assinatura').hidden = licencas.length > 0;
    renderEstabs();
  }

  /* ---------- janela de confirmação ---------- */
  function confirmar({ titulo, texto, sim, nao = 'Voltar' }) {
    return new Promise(resolve => {
      const m = $('confirmar'), f = $('confirmar-fundo'), bSim = $('confirmar-sim'), bNao = $('confirmar-nao');
      const antes = document.activeElement;
      $('confirmar-titulo').textContent = titulo; $('confirmar-texto').innerHTML = texto;
      bSim.textContent = sim; bNao.textContent = nao;
      m.hidden = false; f.hidden = false; document.body.classList.add('no-scroll'); bNao.focus();
      const fim = v => { m.hidden = true; f.hidden = true; document.body.classList.remove('no-scroll'); bSim.onclick = bNao.onclick = f.onclick = null; document.removeEventListener('keydown', esc_); if (antes) antes.focus({ preventScroll: true }); resolve(v); };
      const esc_ = e => { if (e.key === 'Escape') fim(false); };
      bSim.onclick = () => fim(true); bNao.onclick = () => fim(false); f.onclick = () => fim(false);
      document.addEventListener('keydown', esc_);
    });
  }
  const avisar = (texto, onde = 'ok-assinatura') => { msg($(onde), texto); setTimeout(() => msg($(onde), ''), 8000); };

  /* ---------- cancelar e reverter (em Assinatura e em Meus estabelecimentos) ---------- */
  document.addEventListener('click', async e => {
    const bc = e.target.closest('[data-cancelar]'), br = e.target.closest('[data-reverter]');
    if (!bc && !br) return;
    const id = (bc || br).dataset[bc ? 'cancelar' : 'reverter'];
    const l = licencas.find(x => x.id === id); if (!l) return;
    const onde = e.target.closest('[data-view="estabelecimentos"]') ? 'ok-estab' : 'ok-assinatura';
    const nome = `BarFácil ${PLANOS[l.plano] || l.plano} (licença •••• ${l.final_chave})`;
    if (bc) {
      const ate = l.ativada && l.proxima_cobranca;
      const ok = await confirmar({
        titulo: 'Cancelar assinatura?',
        texto: ate
          ? `O ${esc(nome)} continua funcionando até <strong>${esc(dataLonga(l.proxima_cobranca))}</strong>, o fim do período já pago. Não haverá nova cobrança. Até essa data, você pode reverter o cancelamento.`
          : `Esta licença ainda não foi ativada em nenhum aparelho, então o cancelamento vale <strong>na hora</strong> e não poderá ser revertido.`,
        sim: 'Cancelar assinatura', nao: 'Manter assinatura'
      });
      if (!ok) return;
      busy(bc, true, 'Cancelando…');
      const { data, error } = await sb.rpc('cancelar_assinatura', { p_licenca: id });
      busy(bc, false);
      if (error) { console.error(error); return avisar('Não foi possível cancelar agora. Tente de novo em instantes.', onde); }
      sincronizarMensalidade();
      await carregarAssinaturas();
      avisar(new Date(data) > new Date() ? `Assinatura cancelada. Você pode usar o BarFácil até ${dataLonga(data)}.` : 'Assinatura cancelada.', onde);
    } else {
      busy(br, true, 'Revertendo…');
      const { error } = await sb.rpc('reverter_cancelamento', { p_licenca: id });
      busy(br, false);
      if (error) { console.error(error); return avisar('Não foi possível reverter agora. Tente de novo em instantes.', onde); }
      sincronizarMensalidade();
      await carregarAssinaturas();
      avisar(`Cancelamento revertido. O ${nome} continua ativo normalmente.`, onde);
    }
  });

  /* ---------- Meus estabelecimentos ---------- */
  const tipoLabel = t => String(t || '').toUpperCase();
  function linhaLicenca(l) {
    const estado = l.situacao === 'cancelada' ? `Cancelada · pode usar até ${dataLonga(l.cancelada_ate)}`
      : l.plano === 'teste' ? (l.teste_termina_em ? `Teste até ${dataLonga(l.teste_termina_em)}` : 'Teste · aguardando ativação')
      : l.situacao === 'expirada' ? 'Expirada'
      : l.proxima_cobranca ? `Próxima cobrança em ${dataLonga(l.proxima_cobranca)}` : 'Começa quando o app for ativado';
    return `<li class="estab-lic status-${esc(l.situacao)}">
      <div><b>BarFácil ${esc(PLANOS[l.plano] || l.plano)}</b> · ${esc((PLATAFORMAS[l.plataforma] || l.plataforma).split(' (')[0])} · •••• ${esc(l.final_chave)}<span>${esc(estado)}</span>${podeGarcom(l) || l.aux_vagas ? `<span>Aparelhos de garçom: ${l.aux_em_uso || 0} de ${l.aux_vagas || 0} em uso${podeGarcom(l) ? ` · <button type="button" class="link-button" data-garcom="${esc(l.id)}">Adicionar</button>` : ''}</span>` : ''}</div>
      <div class="estab-lic-acoes">${l.situacao === 'cancelada' ? `<button type="button" class="link-button" data-reverter="${esc(l.id)}">Reverter</button>` : l.pode_cancelar ? `<button type="button" class="link-button perigo" data-cancelar="${esc(l.id)}">Cancelar</button>` : ''}<button type="button" class="link-button muted" data-desvincular="${esc(l.id)}">Desvincular</button></div>
    </li>`;
  }
  function renderEstabs() {
    const livres = licencas.filter(l => !l.estabelecimento_id && !['expirada', 'teste_encerrado'].includes(l.situacao));
    $('estabs').innerHTML = estabs.map(e => {
      const minhas = licencas.filter(l => l.estabelecimento_id === e.id);
      return `<article class="estab-card" data-id="${esc(e.id)}">
        <div class="estab-top">
          <div><span class="estab-tipo">${esc(tipoLabel(e.tipo))}</span><h2>${esc(e.titulo)}</h2>${e.endereco ? `<p class="estab-end">${esc(e.endereco)}</p>` : ''}</div>
          <button type="button" class="link-button muted" data-remover-estab="${esc(e.id)}">Remover</button>
        </div>
        ${minhas.length ? `<ul class="estab-lics">${minhas.map(linhaLicenca).join('')}</ul>` : '<p class="estab-vazio">Nenhuma assinatura neste estabelecimento ainda.</p>'}
        ${livres.length ? `<label class="field estab-vincular"><span>Ligar uma licença que você já tem</span><select data-vincular="${esc(e.id)}"><option value="">Escolha a licença</option>${livres.map(l => `<option value="${esc(l.id)}">BarFácil ${esc(PLANOS[l.plano] || l.plano)} · ${esc((PLATAFORMAS[l.plataforma] || l.plataforma).split(' (')[0])} · •••• ${esc(l.final_chave)}</option>`).join('')}</select></label>` : ''}
        <button type="button" class="button primary wide" data-adquirir="${esc(e.id)}">Adquirir BarFácil para este estabelecimento</button>
      </article>`;
    }).join('');
    $('sem-estab').hidden = estabs.length > 0;
  }

  const fe = $('form-estab');
  fe.addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('erro-estab'), titulo = fe.titulo.value.trim(), endereco = fe.endereco.value.trim();
    if (!titulo) return msg(err, 'Dê um nome ao estabelecimento.'), fe.titulo.focus();
    if (!fe.tipo.value) return msg(err, 'Escolha o tipo do estabelecimento.'), fe.tipo.focus();
    msg(err, '');
    const btn = fe.querySelector('button[type="submit"]');
    busy(btn, true, 'Adicionando…');
    const { error } = await sb.from('estabelecimentos').insert({ titulo, endereco: endereco || null, tipo: fe.tipo.value });
    busy(btn, false);
    if (error) { console.error(error); return msg(err, 'Não foi possível adicionar agora. Tente de novo.'); }
    fe.reset();
    await carregarAssinaturas();
    avisar(`"${titulo}" adicionado.`, 'ok-estab');
  });

  $('estabs').addEventListener('change', async e => {
    const sel = e.target.closest('[data-vincular]'); if (!sel || !sel.value) return;
    sel.disabled = true;
    const { error } = await sb.rpc('vincular_estabelecimento', { p_licenca: sel.value, p_estabelecimento: sel.dataset.vincular });
    if (error) { console.error(error); sel.disabled = false; return avisar('Não foi possível ligar a licença agora. Tente de novo.', 'ok-estab'); }
    await carregarAssinaturas();
  });

  $('estabs').addEventListener('click', async e => {
    const des = e.target.closest('[data-desvincular]'), rem = e.target.closest('[data-remover-estab]'), adq = e.target.closest('[data-adquirir]');
    if (des) {
      busy(des, true, '…');
      const { error } = await sb.rpc('vincular_estabelecimento', { p_licenca: des.dataset.desvincular, p_estabelecimento: null });
      if (error) { busy(des, false); console.error(error); return avisar('Não foi possível desvincular agora.', 'ok-estab'); }
      return carregarAssinaturas();
    }
    if (rem) {
      const est = estabs.find(x => x.id === rem.dataset.removerEstab); if (!est) return;
      const n = licencas.filter(l => l.estabelecimento_id === est.id).length;
      const ok = await confirmar({ titulo: `Remover "${est.titulo}"?`, texto: n === 1 ? 'A assinatura ligada a ele <strong>continua valendo</strong>; só fica sem estabelecimento.' : n ? `As ${n} assinaturas ligadas a ele <strong>continuam valendo</strong>; só ficam sem estabelecimento.` : 'O estabelecimento sai da sua lista.', sim: 'Remover', nao: 'Voltar' });
      if (!ok) return;
      const { error } = await sb.from('estabelecimentos').delete().eq('id', est.id);
      if (error) { console.error(error); return avisar('Não foi possível remover agora.', 'ok-estab'); }
      await carregarAssinaturas();
      return avisar(`"${est.titulo}" removido.`, 'ok-estab');
    }
    if (adq) abrirAdquirir(adq.dataset.adquirir);
  });

  /* ---------- adquirir BarFácil (pagamento por Pix pela Asaas: integração depois) ---------- */
  const ja = $('adquirir'), jaFundo = $('adquirir-fundo'), fa = $('form-adquirir');
  let compra = null, focoAntesCompra = null;
  function mostrarPrecos() {
    const anualSel = !ja.hidden && fa.ciclo && fa.ciclo.value === 'anual';
    document.querySelectorAll('[data-preco]').forEach(el => {
      const an = el.closest('#form-adquirir') ? anualSel : false, v = PRECOS[el.dataset.preco + (an ? '_anual' : '')];
      el.textContent = v != null ? `${reais(v)} por ${an ? 'ano' : 'mês'}` : 'Valor a definir';
    });
    document.querySelectorAll('[data-preco-valor]').forEach(el => { const v = PRECOS[el.dataset.precoValor]; if (v != null) el.textContent = reais(v); });
    const suf = anualSel ? '_anual' : '', per = anualSel ? 'ano' : 'mês';
    if (PRECOS['aparelho_extra' + suf] != null) $('preco-extra').textContent = PRECOS['aparelho_extra_basica' + suf] != null
      ? `Cada aparelho de garçom no mesmo estabelecimento: + ${reais(PRECOS['aparelho_extra_basica' + suf])} por ${per} na Básica ou + ${reais(PRECOS['aparelho_extra' + suf])} por ${per} na Premium.`
      : `Cada aparelho de garçom no mesmo estabelecimento: + ${reais(PRECOS['aparelho_extra' + suf])} por ${per}.`;
  }
  mostrarPrecos();
  // os preços cobrados são os do banco (tabela precos); o config.js fica só de reserva
  sb.from('precos').select('chave, valor').then(({ data }) => {
    (data || []).forEach(r => { PRECOS[r.chave.replace(/^garcom/, 'aparelho_extra')] = Number(r.valor); });
    mostrarPrecos(); resumoAdquirir();
  });
  function abrirAdquirir(estabId) {
    const est = estabs.find(x => x.id === estabId); if (!est) return;
    compra = { estabelecimento_id: est.id }; focoAntesCompra = document.activeElement;
    fa.reset(); msg($('aviso-adquirir'), '');
    $('adquirir-para').textContent = `Para ${est.titulo}. Escolha o plano, onde o app vai ser usado e como pagar.`;
    prepararPagamento(fa);
    ja.hidden = false; mostrarPrecos(); resumoAdquirir(); jaFundo.hidden = false; document.body.classList.add('no-scroll');
    fa.querySelector('input[name=plano]:checked').focus();
  }
  function fecharAdquirir() {
    if (ja.hidden) return;
    ja.hidden = true; jaFundo.hidden = true; document.body.classList.remove('no-scroll');
    if (focoAntesCompra) focoAntesCompra.focus({ preventScroll: true });
  }
  ja.querySelector('[data-fechar-adquirir]').addEventListener('click', fecharAdquirir);
  jaFundo.addEventListener('click', fecharAdquirir);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharAdquirir(); });
  // quanto paga agora: 1ª compra paga o mês; com mensalidade já ativa, só os dias até o vencimento
  function resumoAdquirir() {
    if (ja.hidden) return;
    if (fa.ciclo && fa.ciclo.value === 'anual') {
      const va = PRECOS[fa.plano.value + '_anual'], vm = PRECOS[fa.plano.value]; if (va == null) return ($('adquirir-resumo').textContent = '');
      const renova = new Date(); renova.setFullYear(renova.getFullYear() + 1);
      return ($('adquirir-resumo').innerHTML = `Agora: <b>${reais(va)}</b> pelos próximos 12 meses${vm ? ` (em vez de ${reais(vm * 12)} no mensal)` : ''}. Renova em ${esc(dataLonga(renova))} pelo mesmo valor; dá para voltar ao mensal no fim do ano.`);
    }
    const v = PRECOS[fa.plano.value]; if (v == null) return ($('adquirir-resumo').textContent = '');
    const a = fatura && fatura.assinatura && fatura.assinatura.status === 'ativa' ? fatura.assinatura : null;
    if (!a) return ($('adquirir-resumo').innerHTML = `Agora: <b>${reais(v)}</b> (1º mês). Depois, ${reais(v)} por mês, sempre no mesmo dia.`);
    const p = proporcional(v, a.vencimento);
    $('adquirir-resumo').innerHTML = `Entra na sua fatura do dia ${a.dia}: + <b>${reais(v)} por mês</b>.<br>`
      + (p.valor < 5 ? `Até lá: <b>cortesia</b> (valores abaixo de R$ 5,00 não são cobrados).` : `Agora: <b>${reais(p.valor)}</b>, só pelos ${p.dias} dias até o próximo vencimento.`);
  }
  fa.addEventListener('change', () => { mostrarPrecos(); resumoAdquirir(); });
  fa.addEventListener('submit', e => {
    e.preventDefault();
    pagar({ tipo: 'licenca', estabelecimento_id: compra.estabelecimento_id, plano: fa.plano.value, plataforma: fa.plataforma.value, ciclo: fa.ciclo ? fa.ciclo.value : 'mensal' }, fa, 'aviso-adquirir', fecharAdquirir);
  });

  /* ---------- adicionar aparelho de garçom (pagamento por Pix pela Asaas: integração depois) ---------- */
  // Regras (docs/PACOTE-01 do app, item 5): entra na mesma fatura, no mesmo dia de vencimento.
  // Agora paga só os dias até o próximo vencimento; abaixo de R$ 5,00 é cortesia.
  const jg = $('garcom'), jgFundo = $('garcom-fundo'), fg = $('form-garcom');
  let compraGarcom = null, focoAntesGarcom = null;
  function resumoGarcom() {
    const l = compraGarcom && licencas.find(x => x.id === compraGarcom.licenca); if (!l) return;
    const qtd = Math.max(1, Math.min(10, parseInt(fg.quantidade.value, 10) || 1)), unit = precoGarcom(l);
    if (unit == null) return ($('garcom-resumo').innerHTML = 'Valor mensal a definir.');
    const mensal = unit * qtd, p = l.proxima_cobranca ? proporcional(mensal, l.proxima_cobranca, l.ciclo === 'anual' ? 12 : 1) : null;
    $('garcom-resumo').innerHTML = `<b>${reais(mensal)} por ${porPeriodo(l)}</b> a mais ${l.ciclo === 'anual' ? 'na anuidade desta licença' : 'na sua fatura'}${l.proxima_cobranca ? `, a partir de ${esc(dataLonga(l.proxima_cobranca))}` : ''}.<br>`
      + (!p ? '' : p.valor < 5 ? `Até lá: <b>cortesia</b> (${p.dias} ${p.dias === 1 ? 'dia' : 'dias'}; valores abaixo de R$ 5,00 não são cobrados).`
        : `Agora: <b>${reais(p.valor)}</b>, só pelos ${p.dias} dias até o próximo vencimento.`);
    compraGarcom.quantidade = qtd; compraGarcom.agora = p ? (p.valor < 5 ? 0 : p.valor) : null;
  }
  function abrirGarcom(id) {
    const l = licencas.find(x => x.id === id); if (!l) return;
    compraGarcom = { licenca: l.id }; focoAntesGarcom = document.activeElement;
    fg.reset(); msg($('aviso-garcom'), ''); prepararPagamento(fg);
    $('garcom-para').textContent = `BarFácil ${PLANOS[l.plano] || l.plano} · licença •••• ${l.final_chave}${l.estabelecimento_id && nomeEstab(l.estabelecimento_id) ? ' · ' + nomeEstab(l.estabelecimento_id) : ''}. Hoje: ${l.aux_em_uso || 0} de ${l.aux_vagas || 0} vagas em uso.`;
    resumoGarcom();
    jg.hidden = false; jgFundo.hidden = false; document.body.classList.add('no-scroll');
    fg.quantidade.focus();
  }
  function fecharGarcom() {
    if (jg.hidden) return;
    jg.hidden = true; jgFundo.hidden = true; document.body.classList.remove('no-scroll');
    if (focoAntesGarcom) focoAntesGarcom.focus({ preventScroll: true });
  }
  jg.querySelector('[data-fechar-garcom]').addEventListener('click', fecharGarcom);
  jgFundo.addEventListener('click', fecharGarcom);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharGarcom(); });
  fg.quantidade.addEventListener('input', resumoGarcom);
  document.addEventListener('click', e => { const b = e.target.closest('[data-garcom]'); if (b) abrirGarcom(b.dataset.garcom); });
  fg.addEventListener('submit', e => {
    e.preventDefault(); resumoGarcom();
    pagar({ tipo: 'garcom', licenca_id: compraGarcom.licenca, quantidade: compraGarcom.quantidade }, fg, 'aviso-garcom', fecharGarcom);
  });

  /* ---------- upgrade Básica → Premium: paga a diferença proporcional; libera depois do pagamento ---------- */
  const ju = $('upgrade'), juFundo = $('upgrade-fundo'), fu = $('form-upgrade');
  let compraUpgrade = null, focoAntesUpgrade = null;
  function resumoUpgrade() {
    const l = compraUpgrade && licencas.find(x => x.id === compraUpgrade); if (!l) return;
    const suf = sufixo(l), per = porPeriodo(l), aux = l.aux_vagas || 0;
    const dif = Math.round(((PRECOS['premium' + suf] - PRECOS['basica' + suf]) + aux * (PRECOS['aparelho_extra' + suf] - PRECOS['aparelho_extra_basica' + suf])) * 100) / 100;
    if (!isFinite(dif)) return ($('upgrade-resumo').textContent = '');
    const p = l.proxima_cobranca ? proporcional(dif, l.proxima_cobranca, l.ciclo === 'anual' ? 12 : 1) : null;
    $('upgrade-resumo').innerHTML = `${l.ciclo === 'anual' ? 'Sua anuidade' : 'Sua fatura'} passa a ter <b>+ ${reais(dif)} por ${per}</b>${aux ? ` (Premium e ${aux} aparelho${aux > 1 ? 's' : ''} de garçom no preço da Premium)` : ''}${l.proxima_cobranca ? `, a partir de ${esc(dataLonga(l.proxima_cobranca))}` : ''}.<br>`
      + (!p ? '' : p.valor < 5 ? `Até lá: <b>cortesia</b> (valores abaixo de R$ 5,00 não são cobrados). A Premium é liberada na hora.`
        : `Agora: <b>${reais(p.valor)}</b>, só pelos ${p.dias} dias até o próximo vencimento. A Premium é liberada assim que o pagamento for confirmado.`);
  }
  function abrirUpgrade(id) {
    const l = licencas.find(x => x.id === id); if (!l) return;
    compraUpgrade = l.id; focoAntesUpgrade = document.activeElement;
    fu.reset(); msg($('aviso-upgrade'), ''); prepararPagamento(fu);
    $('upgrade-para').textContent = `Licença •••• ${l.final_chave}${l.estabelecimento_id && nomeEstab(l.estabelecimento_id) ? ' · ' + nomeEstab(l.estabelecimento_id) : ''}. Relatórios, fiado, metas, bilhar, cozinha e drinks, músicos e muito mais.`;
    resumoUpgrade();
    ju.hidden = false; juFundo.hidden = false; document.body.classList.add('no-scroll');
    fu.querySelector('input[name=forma]:checked').focus();
  }
  function fecharUpgrade() {
    if (ju.hidden) return;
    ju.hidden = true; juFundo.hidden = true; document.body.classList.remove('no-scroll');
    if (focoAntesUpgrade) focoAntesUpgrade.focus({ preventScroll: true });
  }
  ju.querySelector('[data-fechar-upgrade]').addEventListener('click', fecharUpgrade);
  juFundo.addEventListener('click', fecharUpgrade);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharUpgrade(); });
  fu.addEventListener('submit', e => { e.preventDefault(); pagar({ tipo: 'upgrade', licenca_id: compraUpgrade }, fu, 'aviso-upgrade', fecharUpgrade); });

  /* ---------- continuar na Premium e trocar de plano (mensal ↔ anual) ---------- */
  document.addEventListener('click', async e => {
    const bu = e.target.closest('[data-upgrade]'), bm = e.target.closest('[data-manter-premium]'), bc = e.target.closest('[data-ciclo]');
    if (bu) return abrirUpgrade(bu.dataset.upgrade);
    if (!bm && !bc) return;
    const id = bm ? bm.dataset.manterPremium : bc.dataset.lic, l = licencas.find(x => x.id === id); if (!l) return;
    const onde = e.target.closest('[data-view="estabelecimentos"]') ? 'ok-estab' : 'ok-assinatura';
    let corpo, conf, feito;
    if (bm) {
      corpo = { acao: 'manter_premium', licenca_id: id };
      conf = { titulo: 'Continuar na Premium?', texto: `O pedido de volta para a Básica é desfeito e a licença •••• ${esc(l.final_chave)} continua na Premium, sem nenhuma cobrança agora.`, sim: 'Continuar na Premium' };
      feito = 'Pronto! A licença continua na Premium.';
    } else if (bc.dataset.ciclo === 'anual') {
      const va = valorAnualLic(l), vm = valorMensalLic(l);
      corpo = { acao: 'trocar_ciclo', licenca_id: id, para: 'anual' };
      conf = { titulo: 'Mudar para o plano anual?', texto: `A partir do próximo vencimento${l.proxima_cobranca ? `, em <strong>${esc(dataLonga(l.proxima_cobranca))}</strong>` : ''}, a licença •••• ${esc(l.final_chave)} sai da fatura mensal e passa a ser cobrada uma vez por ano: <strong>${esc(reais(va))}</strong> (12 meses pelo preço de 10${vm ? `; no mensal seriam ${esc(reais(vm * 12))}` : ''}). Nada é cobrado agora. Depois de pago, o valor anual não é devolvido se você cancelar; a licença funciona até o fim do ano.`, sim: 'Mudar para o anual' };
      feito = 'Troca marcada! A partir do próximo vencimento, esta licença passa para o plano anual.';
    } else if (bc.dataset.ciclo === 'mensal') {
      corpo = { acao: 'trocar_ciclo', licenca_id: id, para: 'mensal' };
      conf = { titulo: 'Voltar para o plano mensal?', texto: `A licença •••• ${esc(l.final_chave)} continua no anual até o fim do ano já pago${l.proxima_cobranca ? `, em <strong>${esc(dataLonga(l.proxima_cobranca))}</strong>` : ''}. Depois disso, a anuidade não é renovada e a licença entra na sua fatura mensal: <strong>${esc(reais(valorMensalLic(l)))} por mês</strong>. Se a sua fatura mensal vencer alguns dias depois, esses dias ficam sem custo.`, sim: 'Voltar para o mensal' };
      feito = 'Troca marcada! No fim do ano pago, esta licença volta para o plano mensal.';
    } else {
      corpo = { acao: 'trocar_ciclo', licenca_id: id, para: 'desfazer' };
      conf = { titulo: 'Desfazer a troca de plano?', texto: `A licença •••• ${esc(l.final_chave)} continua no plano ${l.ciclo === 'anual' ? 'anual' : 'mensal'}, como está hoje.`, sim: 'Desfazer troca' };
      feito = 'Troca desfeita. Nada muda na sua cobrança.';
    }
    if (!(await confirmar({ ...conf, nao: 'Voltar' }))) return;
    const btn = bm || bc; busy(btn, true, 'Salvando…');
    const { data, error } = await sb.functions.invoke('pagamentos', { body: corpo });
    busy(btn, false);
    if (error || !data || !data.ok) { console.error(error || data); return avisar((data && data.mensagem) || 'Não foi possível salvar agora. Tente de novo em instantes.', onde); }
    await Promise.all([carregarAssinaturas(), carregarFatura()]);
    avisar(feito, onde);
  });

  /* ---------- pagamentos (Asaas): Pix com QR Code aqui; cartão na página segura da Asaas ---------- */
  let fatura = null, temCadastroAsaas = true, pixTimer = null, pixPedido = null;
  const sincronizarMensalidade = () => sb.functions.invoke('pagamentos', { body: { acao: 'sincronizar' } }).then(() => carregarFatura()).catch(() => {});
  // o CPF/CNPJ só é pedido na primeira compra (depois fica guardado na Asaas)
  function prepararPagamento(form) {
    const campo = form.querySelector('[data-cpf]'); if (campo) campo.hidden = temCadastroAsaas;
  }
  async function pagar(corpo, form, avisoId, fechar) {
    const botao = form.querySelector('button[type="submit"]'), aviso = $(avisoId);
    corpo.acao = 'iniciar'; corpo.forma = form.forma.value; corpo.voltar = location.href.split('#')[0].split('?')[0];
    const campo = form.querySelector('[data-cpf]');
    if (campo && !campo.hidden) {
      const doc = digits(form.cpf.value);
      if (doc.length !== 11 && doc.length !== 14) { msg(aviso, 'Digite o CPF (11 números) ou o CNPJ (14 números) de quem paga.'); return form.cpf.focus(); }
      corpo.cpf_cnpj = doc;
    }
    msg(aviso, ''); busy(botao, true, corpo.forma === 'CREDIT_CARD' ? 'Abrindo a página de pagamento…' : 'Gerando o Pix…');
    const { data, error } = await sb.functions.invoke('pagamentos', { body: corpo });
    busy(botao, false);
    if (error || !data) { console.error(error); return msg(aviso, 'Não foi possível iniciar o pagamento agora. Tente de novo em instantes.'); }
    if (!data.ok) {
      if (data.precisa_cpf && campo) { temCadastroAsaas = false; campo.hidden = false; form.cpf.focus(); }
      return msg(aviso, data.mensagem || 'Não foi possível iniciar o pagamento agora.');
    }
    temCadastroAsaas = true;
    if (data.cortesia) {
      fechar(); await Promise.all([carregarAssinaturas(), carregarFatura()]);
      const per = corpo.tipo !== 'licenca' && (licencas.find(x => x.id === corpo.licenca_id) || {}).ciclo === 'anual' ? 'ano' : 'mês';
      return avisar(corpo.tipo === 'upgrade'
        ? `Pronto! A Premium já está liberada, sem custo até o próximo vencimento (cortesia). A partir dele: + ${reais(data.mensal)} por ${per}. No app, a Premium aparece na próxima checagem da licença.`
        : `Pronto! Liberado sem custo até o próximo vencimento (cortesia). A partir dele, entra na sua fatura: + ${reais(data.mensal)} por ${per}.`, telaAtual === 'estabelecimentos' ? 'ok-estab' : 'ok-assinatura');
    }
    if (corpo.forma === 'CREDIT_CARD') { location.href = data.link; return; }
    fechar(); abrirPix(data);
  }
  const jp = $('pix'), jpFundo = $('pix-fundo');
  function abrirPix(d) {
    pixPedido = d.pedido_id;
    $('pix-desc').innerHTML = `Valor: <strong>${reais(d.valor)}</strong>${d.dias ? ` (proporcional: ${d.dias} dias)` : ''}. Assim que o pagamento cair, a compra é liberada aqui.`;
    $('pix-qr').innerHTML = d.pix && d.pix.imagem ? `<img src="data:image/png;base64,${d.pix.imagem}" alt="QR Code do Pix">` : '<p class="estab-extra">O QR Code não pôde ser mostrado aqui. Pague pela página da cobrança, no link abaixo.</p>';
    $('pix-cola-box').hidden = !(d.pix && d.pix.payload); $('pix-cola').value = (d.pix && d.pix.payload) || '';
    $('pix-link').href = d.link || '#'; $('pix-link').hidden = !d.link;
    $('pix-status').textContent = 'Aguardando o pagamento… Esta janela atualiza sozinha.';
    jp.hidden = false; jpFundo.hidden = false; document.body.classList.add('no-scroll');
    clearInterval(pixTimer); pixTimer = setInterval(conferirPix, 4000);
  }
  async function conferirPix() {
    if (!pixPedido) return;
    const { data } = await sb.functions.invoke('pagamentos', { body: { acao: 'status', pedido_id: pixPedido } });
    if (data && (data.status === 'pago' || data.status === 'cortesia')) {
      clearInterval(pixTimer); pixPedido = null;
      $('pix-status').innerHTML = '<b>Pagamento confirmado!</b> Pode fechar esta janela.';
      await Promise.all([carregarAssinaturas(), carregarFatura()]);
    }
  }
  function fecharPix() {
    if (jp.hidden) return;
    clearInterval(pixTimer); pixPedido = null;
    jp.hidden = true; jpFundo.hidden = true; document.body.classList.remove('no-scroll');
  }
  jp.querySelector('[data-fechar-pix]').addEventListener('click', fecharPix);
  jpFundo.addEventListener('click', fecharPix);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharPix(); });
  $('pix-copiar').addEventListener('click', async () => {
    const t = $('pix-cola'); try { await navigator.clipboard.writeText(t.value); } catch (_e) { t.select(); document.execCommand('copy'); }
    $('pix-copiar').textContent = 'Copiado!'; setTimeout(() => { $('pix-copiar').textContent = 'Copiar código'; }, 2000);
  });

  // próxima fatura (itens) e pagamentos anteriores
  const STATUS_FATURA = { paga: 'Paga', pendente: 'Em aberto', vencida: 'Vencida', estornada: 'Estornada', removida: 'Cancelada' };
  const dataCurta = d => d ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(String(d).slice(0, 10) + 'T12:00:00Z')) : '';
  async function carregarFatura() {
    const { data, error } = await sb.rpc('minha_fatura');
    if (error) { console.error(error); return; }
    fatura = data; renderFatura(); resumoAdquirir();
    const a = data && data.assinatura && data.assinatura.status === 'ativa' ? data.assinatura : null;
    $('forma-atual').textContent = a ? `${a.forma === 'CREDIT_CARD' ? 'Cartão de crédito (cobrança automática)' : 'Pix'} · vence todo dia ${a.dia}` : 'Você ainda não tem mensalidade ativa.';
  }
  /* ---------- Indique e ganhe ---------- */
  let indicacoes = null;
  const SIT_IND = { aguardando: 'Aguardando o 1º pagamento', ativa: 'Gerando desconto', encerrada: 'Encerrada (6 meses)', anulada: 'Não vale (mesmo CPF/CNPJ)' };
  async function carregarIndicacoes() {
    if (!$('ind-link')) return;   // página sem a tela (ex.: demonstração antiga)
    const { data, error } = await sb.rpc('minhas_indicacoes');
    if (error || !data) { if (error) console.error(error); $('ind-link').textContent = 'Não foi possível carregar seu link agora.'; return; }
    indicacoes = data;
    const link = new URL('cadastro.html', location.href.split('#')[0].split('?')[0]).href + '?indicacao=' + encodeURIComponent(data.codigo || '');
    $('ind-link').textContent = link;
    $('ind-whats').href = 'https://wa.me/?text=' + encodeURIComponent('Uso o BarFácil para controlar comandas, estoque e caixa do meu bar. Dá para testar 7 dias grátis: ' + link);
    $('ind-proxima').textContent = reais(Number(data.desconto_proxima || 0));
    $('ind-saldo').textContent = reais(Math.max(0, Number(data.saldo || 0)));
    $('ind-total').textContent = reais(Number(data.total_ganho || 0));
    const L = data.indicados || [];
    $('ind-lista').innerHTML = L.length ? L.map(i => `<li><span>${esc(i.nome)} · ${esc(i.situacao === 'ativa' && i.ate ? 'gerando desconto até ' + dataCurta(i.ate) : (SIT_IND[i.situacao] || i.situacao))}</span><b>${reais(Number(i.ganho || 0))}</b></li>`).join('')
      : '<li><span>Ninguém se cadastrou pelo seu link ainda.</span></li>';
    renderFatura();
  }
  if ($('ind-copiar')) $('ind-copiar').addEventListener('click', async e => {
    const b = e.currentTarget, t = $('ind-link').textContent;
    try { await navigator.clipboard.writeText(t); }
    catch { const x = document.createElement('textarea'); x.value = t; document.body.appendChild(x); x.select(); document.execCommand('copy'); x.remove(); }
    b.classList.add('ok'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('ok'), 2000);
  });

  function renderFatura() {
    const f = fatura, box = $('fatura');
    if (!f || (!f.assinatura && !(f.historico || []).length && !(f.anuais || []).length)) return (box.innerHTML = '');
    const a = f.assinatura && f.assinatura.status === 'ativa' ? f.assinatura : null;
    const descInd = indicacoes ? Number(indicacoes.desconto_proxima || 0) : 0;
    const itens = (f.itens || []).map(i => `<li><span>${esc(i.descricao)}</span><b>${reais(i.valor)}</b></li>`).join('')
      + (descInd > 0 ? `<li class="fat-desc"><span>Desconto de indicação</span><b>−${reais(descInd)}</b></li>` : '');
    const hist = (f.historico || []).map(h => `<li><span>${esc(dataCurta(h.pago_em || h.vencimento))} · ${esc(h.descricao)}</span>`
      + `<span class="fat-st st-${esc(h.status)}">${esc(STATUS_FATURA[h.status] || h.status)}</span><b>${reais(h.valor)}</b>${h.link ? ` <a href="${esc(h.link)}" target="_blank" rel="noopener">ver</a>` : ''}</li>`).join('');
    box.innerHTML = `<article class="plan-card fatura-card">
      <div class="plan-top"><span class="plan-label">MENSALIDADE</span>${a ? `<span class="plan-status status-ativa">${a.forma === 'CREDIT_CARD' ? 'Cartão de crédito' : 'Pix'}</span>` : ''}</div>
      ${a ? `<h2>Próxima fatura <span>${reais(Math.max(0, Number(f.total) - descInd))}</span></h2><p class="plan-estab">Vence em ${esc(dataLonga(a.vencimento + 'T12:00:00'))} · todo dia ${a.dia}${a.forma === 'PIX' ? '. O Pix chega por e-mail alguns dias antes.' : '. Cobrada sozinha no cartão.'}</p>
        <ul class="fat-itens">${itens}</ul>` : '<p class="plan-estab">Nenhuma mensalidade ativa no momento.</p>'}
      ${hist ? `<details class="fat-hist"><summary>Pagamentos anteriores</summary><ul>${hist}</ul></details>` : ''}
    </article>${(f.anuais || []).map(an => `<article class="plan-card fatura-card">
      <div class="plan-top"><span class="plan-label">ANUIDADE · LICENÇA •••• ${esc(an.final_chave)}</span><span class="plan-status status-ativa">${an.forma === 'CREDIT_CARD' ? 'Cartão de crédito' : 'Pix'}</span></div>
      <h2>Próxima anuidade <span>${reais(an.valor)}</span></h2><p class="plan-estab">Vence em ${esc(dataLonga(an.vencimento + 'T12:00:00'))}${an.forma === 'PIX' ? '. O Pix chega por e-mail alguns dias antes.' : '. Cobrada sozinha no cartão.'}</p>
      <ul class="fat-itens">${(an.itens || []).map(i => `<li><span>${esc(i.descricao)}</span><b>${reais(i.valor)}</b></li>`).join('')}</ul>
    </article>`).join('')}`;
  }
  // valor proporcional de hoje até o vencimento (meses = tamanho do período: 1 mensal, 12 anual)
  function diaSP(d) { return /^\d{4}-\d\d-\d\d$/.test(String(d)) ? String(d) : new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(d)); }
  function proporcional(valor, venc, meses = 1) {
    const fim = new Date(diaSP(venc) + 'T12:00:00Z'), ini = new Date(fim); ini.setUTCMonth(ini.getUTCMonth() - meses);
    const hoje = new Date(diaSP(Date.now()) + 'T12:00:00Z');
    const ciclo = Math.round((fim - ini) / 864e5), dias = Math.max(0, Math.min(ciclo, Math.round((fim - hoje) / 864e5)));
    return { dias, valor: Math.round(valor * dias / ciclo * 100) / 100 };
  }
  // voltou da página de pagamento do cartão
  (function voltaDoCartao() {
    const q = new URLSearchParams(location.search).get('pagamento'); if (!q) return;
    history.replaceState(null, '', location.pathname + location.hash);
    const txt = { ok: 'Pagamento enviado! A confirmação chega em instantes e a compra aparece aqui sozinha.', cancelado: 'Pagamento cancelado. Nada foi cobrado.', expirado: 'A página de pagamento expirou. Nada foi cobrado; é só começar de novo.' }[q];
    if (txt) setTimeout(() => avisar(txt), 600);
    if (q === 'ok') [4000, 10000, 20000].forEach(t => setTimeout(() => { carregarAssinaturas(); carregarFatura(); }, t));
  })();

  // chave completa de uma licença paga (para ativar o app)
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-ver-chave]'); if (!b) return;
    busy(b, true, '…');
    const { data, error } = await sb.rpc('chave_da_licenca', { p_licenca: b.dataset.verChave });
    busy(b, false);
    if (error || !data) return avisar('Não foi possível mostrar a chave agora.');
    const span = document.createElement('code'); span.className = 'chave-lic'; span.textContent = data;
    b.replaceWith(span);
  });

  /* ---------- downloads: instaladores (releases privadas do GitHub) e chave de cada plataforma ---------- */
  // A função download-instalador do Supabase confere o login e devolve o arquivo mais novo
  // e, na hora de baixar, um link temporário do GitHub.
  const PASTAS = { windows: { nome: 'Windows' }, mobile: { nome: 'Android' } };
  const tamanho = n => n ? (n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1).replace('.', ',')} MB`) : '';
  const instalador = {};

  async function instaladorApi(plataforma, acao) {
    const { data, error } = await sb.functions.invoke('download-instalador', { body: { plataforma, acao } });
    if (error) {
      let motivo = 'falha';
      try { motivo = (await error.context.json()).motivo || motivo; } catch {}
      throw { motivo };
    }
    return data;
  }

  function mostrarChave(card, r) {
    const box = card.querySelector('[data-chave-box]'), nome = PASTAS[card.dataset.plataforma].nome;
    if (r.erro === 'teste_ja_usado') {
      box.innerHTML = `<p class="dl-key-label">Chave para ${nome}</p><p class="dl-key-info">Você já usou o período de teste gratuito no ${nome}. Para continuar, fale com a gente e assine o BarFácil.</p>`;
      return;
    }
    if (r.erro) { box.innerHTML = `<p class="dl-key-info err">Não foi possível carregar sua chave agora. Recarregue a página em instantes.</p>`; return; }
    if (!r.chave) {
      box.innerHTML = `<p class="dl-key-label">Chave para ${nome}</p><p class="dl-key-info">Você ainda não tem uma chave para ${nome}.</p><button type="button" class="link-button" data-gerar>Gerar minha chave de teste grátis (7 dias)</button>`;
      box.querySelector('[data-gerar]').addEventListener('click', e => pegarChave(card, true, e.currentTarget));
      return;
    }
    const tipo = r.teste ? 'Chave de teste · 7 dias a partir da 1ª ativação' : `Plano ${{ basica: 'Básico', premium: 'Premium' }[r.plano] || r.plano}`;
    box.innerHTML = `<p class="dl-key-label">Sua chave para ${nome}</p>
      <div class="dl-key-row"><code>${esc(r.chave)}</code><button type="button" class="dl-copy" data-copiar aria-live="polite"><span>Copiar</span><span>Copiada!</span></button></div>
      <p class="dl-key-info">${esc(tipo)}</p>`;
    box.querySelector('[data-copiar]').addEventListener('click', async e => {
      const b = e.currentTarget;
      // os dois textos ocupam o mesmo lugar: trocar entre eles não muda a largura do botão nem do card
      try { await navigator.clipboard.writeText(r.chave); }
      catch { const t = document.createElement('textarea'); t.value = r.chave; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
      b.classList.add('ok'); clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('ok'); }, 2000);
    });
  }

  async function pegarChave(card, criar, btn) {
    if (btn) busy(btn, true, 'Gerando…');
    const { data, error } = await sb.rpc('minha_chave', { p_plataforma: card.dataset.plataforma, p_criar: criar });
    if (btn) busy(btn, false);
    const r = error ? { erro: /teste_ja_usado/.test(error.message || '') ? 'teste_ja_usado' : 'falha' } : ((data && data[0]) || {});
    if (error && r.erro === 'falha') console.error(error);
    mostrarChave(card, r);
    if (criar && r.chave && r.criada_agora) carregarAssinaturas();
    return r;
  }

  async function carregarDownloads() {
    document.querySelectorAll('.dl-card').forEach(async card => {
      const plat = card.dataset.plataforma, arq = card.querySelector('[data-arquivo]'), btn = card.querySelector('[data-baixar]');
      pegarChave(card, false);
      try {
        const f = (await instaladorApi(plat, 'info')).arquivo;
        instalador[plat] = f;
        if (!f) { arq.textContent = 'Versão ainda não disponível. Volte em breve.'; return; }
        const data = f.data ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(f.data)) : '';
        arq.textContent = [f.versao ? 'Versão ' + f.versao.replace(/^v/, '') : '', tamanho(f.tamanho), data].filter(Boolean).join(' · ');
        btn.disabled = false;
      } catch (e) { console.error(e); arq.textContent = 'Não foi possível consultar os arquivos agora.'; }
    });
  }

  document.querySelectorAll('.dl-card [data-baixar]').forEach(btn => btn.addEventListener('click', async () => {
    const card = btn.closest('.dl-card'), plat = card.dataset.plataforma, f = instalador[plat];
    if (!f) return;
    busy(btn, true, 'Preparando o download…');
    try {
      // garante a chave de teste para quem ainda não tem (uma por conta e por plataforma)
      await pegarChave(card, true);
      const { url } = await instaladorApi(plat, 'baixar');
      location.href = url;
    } catch (e) {
      console.error(e);
      card.querySelector('[data-arquivo]').textContent = 'Não foi possível iniciar o download. Tente de novo.';
    } finally { setTimeout(() => busy(btn, false), 1500); }
  }));

  /* ---------- meus dados ---------- */
  async function carregarPerfil() {
    const { data } = await sb.from('clientes').select('nome, email, whatsapp, tipo_comercio, metodo').eq('id', user.id).maybeSingle();
    const m = user.user_metadata || {};
    const nome = (data && data.nome) || m.full_name || m.nome || '';
    $('usuario-nome').textContent = nome ? `Olá, ${nome.split(' ')[0]}!` : 'Olá!';
    $('usuario-email').textContent = user.email || (data && data.email) || '';
    const f = $('form-perfil');
    f.nome.value = nome;
    f.email.value = user.email || (data && data.email) || '';
    f.whatsapp.value = maskPhone((data && data.whatsapp) || m.whatsapp || '');
    f.tipo.value = (data && data.tipo_comercio) || '';
    // senha: só para quem se cadastrou por e-mail
    const google = data && data.metodo === 'google';
    $('senha-google').hidden = !google;
    $('form-trocar-senha').hidden = google;
    return !!data;
  }

  $('form-perfil').whatsapp.addEventListener('input', e => { e.target.value = maskPhone(e.target.value); });
  $('form-perfil').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, err = $('erro-perfil'), ok = $('ok-perfil');
    msg(ok, '');
    const nome = f.nome.value.trim();
    if (nome.length < 3) return msg(err, 'Digite seu nome completo.');
    if (!validPhone(f.whatsapp.value)) return msg(err, 'Digite um WhatsApp válido, com DDD.');
    msg(err, '');
    const btn = f.querySelector('button[type="submit"]');
    busy(btn, true, 'Salvando…');
    const mud = { nome, whatsapp: phoneE164(f.whatsapp.value) };
    if (f.tipo.value) mud.tipo_comercio = f.tipo.value;
    const { error } = await sb.from('clientes').update(mud).eq('id', user.id);
    busy(btn, false);
    if (error) return msg(err, 'Não foi possível salvar agora. Tente de novo.');
    $('usuario-nome').textContent = `Olá, ${nome.split(' ')[0]}!`;
    msg(ok, 'Dados atualizados.');
  });

  /* ---------- suporte: ticket enviado por e-mail para a DigitalJew (função suporte) ---------- */
  (function () {
    const f = $('form-suporte'); if (!f) return;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const err = $('erro-suporte'), ok = $('ok-suporte');
      msg(ok, '');
      const assunto = f.assunto.value, mensagem = f.mensagem.value.trim();
      if (!assunto) return msg(err, 'Escolha um assunto.');
      if (mensagem.length < 10) return msg(err, 'Escreva um pouco mais sobre o que aconteceu.');
      msg(err, '');
      const btn = f.querySelector('button[type="submit"]');
      busy(btn, true, 'Enviando…');
      let r = null;
      try { r = await sb.functions.invoke('suporte', { body: { assunto, mensagem } }); } catch (x) { r = { error: x }; }
      busy(btn, false);
      const motivo = r && r.data && r.data.motivo;
      if (r && r.data && r.data.ok) { f.reset(); return msg(ok, 'Mensagem enviada! A gente responde no seu e-mail.'); }
      if (motivo === 'aguarde') return msg(err, 'Você acabou de enviar uma mensagem. Espere alguns segundos para mandar outra.');
      if (motivo === 'nao_autenticado') return msg(err, 'Sua sessão expirou. Entre de novo para enviar.');
      msg(err, 'Não foi possível enviar agora. Tente de novo em instantes ou fale com a gente pelo WhatsApp.');
    });
  })();

  /* ---------- pedir a exclusão da conta (vai como ticket de suporte; concluída em até 15 dias) ---------- */
  if ($('pedir-exclusao')) {
    $('pedir-exclusao').addEventListener('click', () => { $('pedir-exclusao').hidden = true; $('exclusao-confirma').hidden = false; });
    $('exclusao-nao').addEventListener('click', () => { $('pedir-exclusao').hidden = false; $('exclusao-confirma').hidden = true; });
    $('exclusao-sim').addEventListener('click', async e => {
      const b = e.currentTarget; msg($('erro-exclusao'), '');
      busy(b, true, 'Enviando…');
      const mensagem = 'PEDIDO DE EXCLUSÃO DA CONTA E DOS DADOS\n\nConta: ' + ((user && user.email) || '') + '\nId: ' + ((user && user.id) || '')
        + '\nPedido feito pela Área do Cliente em ' + new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
        + '.\n\nApagar cadastro, estabelecimentos, licenças, backups e chat; cancelar a assinatura na Asaas. Prazo: 15 dias.';
      let r; try { r = await sb.functions.invoke('suporte', { body: { assunto: 'Outro', mensagem } }); } catch (x) { r = { error: x }; }
      busy(b, false);
      if (!r || r.error || !r.data || !r.data.ok) return msg($('erro-exclusao'), 'Não foi possível enviar agora. Tente de novo em instantes ou escreva para digitaljewsoftware@gmail.com.');
      $('exclusao-confirma').hidden = true;
      msg($('ok-exclusao'), 'Pedido recebido. Vamos confirmar pelo seu e-mail e concluir a exclusão em até 15 dias.');
    });
  }

  /* ---------- trocar senha: senha atual + nova + repetir ---------- */
  const ft = $('form-trocar-senha');
  const nivelTroca = ligarMedidor(ft.nova, $('medidor-trocar'), () => [user && user.email, $('form-perfil').nome.value]);
  const botaoTroca = ft.querySelector('button[type="submit"]');
  const atualizarTroca = () => { botaoTroca.disabled = !ft.atual.value || nivelTroca() < 2 || !ft.repetir.value; msg($('erro-senha'), ''); msg($('ok-senha'), ''); };
  ['atual', 'nova', 'repetir'].forEach(n => ft[n].addEventListener('input', atualizarTroca));
  ft.addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('erro-senha');
    if (nivelTroca() < 2) return msg(err, 'Escolha uma senha nova pelo menos média. Siga a dica abaixo dos campos.');
    if (ft.nova.value !== ft.repetir.value) return msg(err, 'As duas senhas novas não são iguais.'), ft.repetir.focus();
    if (ft.nova.value === ft.atual.value) return msg(err, 'A senha nova precisa ser diferente da atual.');
    busy(botaoTroca, true, 'Trocando…');
    try {
      // confere a senha atual antes de trocar
      const conf = await sb.auth.signInWithPassword({ email: user.email, password: ft.atual.value });
      if (conf.error) return msg(err, conf.error.status === 429 ? 'Muitas tentativas. Aguarde um minuto e tente de novo.' : 'A senha atual está incorreta.'), ft.atual.focus();
      const { error } = await sb.auth.updateUser({ password: ft.nova.value });
      if (error) return msg(err, /weak|short|characters/i.test(error.message || '') ? 'Essa senha não foi aceita. Use pelo menos 8 caracteres e siga a dica.' : 'Não foi possível trocar a senha agora. Tente de novo.');
      ft.reset(); nivelTroca();
      msg($('ok-senha'), 'Senha trocada. Use a nova na próxima vez que entrar.');
    } finally { busy(botaoTroca, false); botaoTroca.disabled = true; }
  });

  /* ---------- painel de pagamento (desliza da direita) ---------- */
  const drawer = $('pagamento'), fundo = $('pagamento-fundo');
  let voltarFoco = null;
  function abrirPagamento() {
    if (!drawer.hidden && drawer.classList.contains('open')) return;
    voltarFoco = document.activeElement;
    drawer.hidden = false; fundo.hidden = false;
    document.body.classList.add('no-scroll');
    requestAnimationFrame(() => { drawer.classList.add('open'); fundo.classList.add('open'); });
    setTimeout(() => $('form-cartao').numero.focus({ preventScroll: true }), 50);
  }
  function fecharPagamento(semHistorico) {
    if (drawer.hidden) return;
    drawer.classList.remove('open'); fundo.classList.remove('open');
    document.body.classList.remove('no-scroll');
    setTimeout(() => { drawer.hidden = true; fundo.hidden = true; }, 320);
    // ao fechar, o endereço volta para a tela que está aberta por trás do painel
    if (!semHistorico && location.hash === '#pagamento') history.replaceState(null, '', location.pathname + '#' + telaAtual);
    if (voltarFoco) voltarFoco.focus({ preventScroll: true });
  }
  document.querySelectorAll('[data-abrir-pagamento]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); history.pushState(null, '', '#pagamento'); abrirPagamento();
  }));
  $('pagamento-fechar').addEventListener('click', () => fecharPagamento());
  fundo.addEventListener('click', () => fecharPagamento());
  document.addEventListener('keydown', e => {
    if (drawer.hidden) return;
    if (e.key === 'Escape') return fecharPagamento();
    if (e.key === 'Tab') { // mantém o foco dentro do painel
      const f = [...drawer.querySelectorAll('button, input, a[href]')].filter(x => !x.disabled && x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* ---------- formulário do cartão (integração com a operadora: depois) ---------- */
  const BANDEIRAS = [
    ['Elo', /^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/],
    ['Hipercard', /^(606282|3841)/],
    ['American Express', /^3[47]/],
    ['Diners', /^3(0[0-5]|[68])/],
    ['Visa', /^4/],
    ['Mastercard', /^(5[1-5]|2(2[2-9]|[3-6]|7[01]|720))/]
  ];
  const bandeira = n => (BANDEIRAS.find(([, r]) => r.test(n)) || [''])[0];
  /* Ícones simplificados das bandeiras (troque pelos oficiais da operadora na integração). */
  const svg = body => `<svg viewBox="0 0 40 26" aria-hidden="true" focusable="false">${body}</svg>`;
  const txt = (t, cor, tam = 11, peso = 800, extra = '') => `<text x="20" y="17.5" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="${tam}" font-weight="${peso}" fill="${cor}"${extra}>${t}</text>`;
  const ICONES = {
    'Visa': svg('<rect width="40" height="26" rx="4" fill="#fff"/>' + txt('VISA', '#1a1f71', 11.5, 900, ' font-style="italic" letter-spacing=".5"')),
    'Mastercard': svg('<rect width="40" height="26" rx="4" fill="#fff"/><circle cx="16" cy="13" r="7.5" fill="#eb001b"/><circle cx="24" cy="13" r="7.5" fill="#f79e1b"/><path d="M20 6.6a7.5 7.5 0 0 1 0 12.8 7.5 7.5 0 0 1 0-12.8z" fill="#ff5f00"/>'),
    'Elo': svg('<rect width="40" height="26" rx="4" fill="#111"/><circle cx="8" cy="8.2" r="2.3" fill="#ffcb05"/><circle cx="8" cy="13" r="2.3" fill="#00a4e0"/><circle cx="8" cy="17.8" r="2.3" fill="#ef4123"/>' + '<text x="25.5" y="17.5" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="12" font-weight="800" fill="#fff">elo</text>'),
    'American Express': svg('<rect width="40" height="26" rx="4" fill="#2e77bc"/>' + txt('AMEX', '#fff', 10, 900, ' letter-spacing=".3"')),
    'Hipercard': svg('<rect width="40" height="26" rx="4" fill="#b3131b"/>' + txt('Hiper', '#fff', 10.5, 800)),
    'Diners': svg('<rect width="40" height="26" rx="4" fill="#fff"/><circle cx="20" cy="13" r="8.5" fill="#0079be"/><circle cx="20" cy="13" r="5.6" fill="#fff"/><rect x="19.2" y="7.4" width="1.6" height="11.2" fill="#0079be"/>')
  };
  function mostrarBandeira(b) {
    const el = $('bandeira');
    el.innerHTML = b ? `${ICONES[b] || ''}<span>${b}</span>` : '';
    el.classList.toggle('on', !!b);
  }
  function luhn(n) { let s = 0, dbl = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (dbl) { d *= 2; if (d > 9) d -= 9; } s += d; dbl = !dbl; } return s % 10 === 0; }
  function cpfValido(c) {
    if (!/^\d{11}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
    const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === +c[9] && dv(10) === +c[10];
  }
  const fc = $('form-cartao');
  fc.numero.addEventListener('input', () => {
    const n = digits(fc.numero.value).slice(0, 19), b = bandeira(n);
    fc.numero.value = b === 'American Express' ? n.replace(/^(\d{4})(\d{0,6})(\d{0,5}).*/, (m, a, b2, c) => [a, b2, c].filter(Boolean).join(' ')) : n.replace(/(\d{4})(?=\d)/g, '$1 ');
    mostrarBandeira(b);
    fc.cvv.maxLength = b === 'American Express' ? 4 : 3;
  });
  fc.validade.addEventListener('input', () => { const d = digits(fc.validade.value).slice(0, 4); fc.validade.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; });
  fc.cvv.addEventListener('input', () => { fc.cvv.value = digits(fc.cvv.value); });
  fc.cpf.addEventListener('input', () => {
    const d = digits(fc.cpf.value).slice(0, 11);
    fc.cpf.value = d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
  });

  function validarCartao() {
    const n = digits(fc.numero.value), b = bandeira(n);
    if (n.length < 13 || !luhn(n)) return ['numero', 'Número do cartão inválido. Confira os dígitos.'];
    if (fc.nome.value.trim().length < 3) return ['nome', 'Digite o nome como está impresso no cartão.'];
    const [mm, aa] = fc.validade.value.split('/').map(Number);
    const fim = new Date(2000 + (aa || 0), mm || 0, 1); // primeiro dia do mês seguinte
    if (!mm || mm > 12 || !aa || fim <= new Date()) return ['validade', 'Validade inválida ou cartão vencido.'];
    if (!new RegExp(b === 'American Express' ? '^\\d{4}$' : '^\\d{3}$').test(fc.cvv.value)) return ['cvv', 'CVV inválido.'];
    if (!cpfValido(digits(fc.cpf.value))) return ['cpf', 'CPF do titular inválido.'];
    return null;
  }

  /* Ponto de integração: troque por chamada ao SDK da operadora (tokenização) quando estiver pronta. */
  async function salvarCartao(dados) {
    const integ = cfg.payments || {};
    if (!integ.ready) throw { naoIntegrado: true };
    return integ.salvarCartao(dados);
  }

  fc.addEventListener('submit', async e => {
    e.preventDefault();
    msg($('aviso-cartao'), '');
    fc.querySelectorAll('.invalid').forEach(i => i.classList.remove('invalid'));
    const erro = validarCartao();
    if (erro) { fc[erro[0]].classList.add('invalid'); fc[erro[0]].focus(); return msg($('erro-cartao'), erro[1]); }
    msg($('erro-cartao'), '');
    const btn = fc.querySelector('button[type="submit"]');
    busy(btn, true, 'Salvando…');
    try {
      await salvarCartao({
        numero: digits(fc.numero.value), nome: fc.nome.value.trim(), validade: fc.validade.value,
        cvv: fc.cvv.value, cpf: digits(fc.cpf.value), recorrente: fc.recorrente.checked
      });
    } catch (e2) {
      msg($('aviso-cartao'), e2 && e2.naoIntegrado
        ? 'Dados conferidos. O cadastro de cartões será liberado quando concluirmos a integração com a operadora de pagamento. Por segurança, nenhum dado do cartão foi salvo ou enviado.'
        : 'Não foi possível salvar o cartão agora. Tente de novo.');
    } finally {
      busy(btn, false);
      fc.numero.value = ''; fc.cvv.value = ''; mostrarBandeira('');
    }
  });

  /* ---------- sair ---------- */
  $('sair').addEventListener('click', async () => {
    busy($('sair'), true, 'Saindo…');
    saindo = true;
    await sb.auth.signOut();
    location.replace('index.html');
  });

  /* ---------- início: só entra quem está logado ---------- */
  async function iniciar() {
    if (!sb) { $('area-carregando').textContent = 'A Área do Cliente ainda não está configurada neste site.'; return; }
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
      // quem veio para baixar o app e ainda não tem conta vai para o cadastro (e volta para os Downloads)
      if (location.hash === '#downloads') return location.replace('cadastro.html?voltar=downloads');
      return location.replace(ENTRAR);
    }
    user = session.user;
    sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && !saindo) location.replace(ENTRAR); });
    const temCadastro = await carregarPerfil();
    if (!temCadastro) return location.replace('cadastro.html' + (location.hash === '#downloads' ? '?voltar=downloads' : '')); // logou mas não completou o cadastro
    $('area-carregando').hidden = true;
    $('area-conteudo').hidden = false;
    rota();
    carregarAssinaturas();
    carregarFatura();
    carregarDownloads();
    carregarIndicacoes();
    sb.from('clientes').select('asaas_customer_id').eq('id', user.id).maybeSingle().then(({ data }) => { temCadastroAsaas = !!(data && data.asaas_customer_id); });
  }
  iniciar();
})();
