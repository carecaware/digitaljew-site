// Edge Function: pagamentos — chamada pela área do cliente (precisa do login do cliente).
//
//   { acao: "iniciar", tipo: "licenca", plano: "basica"|"premium", plataforma: "windows"|"mobile", ciclo: "mensal"|"anual",
//     estabelecimento_id, forma: "PIX"|"CREDIT_CARD", cpf_cnpj?, voltar? }
//   { acao: "iniciar", tipo: "garcom", licenca_id, quantidade, forma, cpf_cnpj?, voltar? }
//   { acao: "iniciar", tipo: "upgrade", licenca_id, forma, voltar? }   -> Básica → Premium (paga a diferença proporcional)
//   { acao: "manter_premium", licenca_id }   -> desfaz a volta para a Básica marcada (sem cobrança)
//   { acao: "trocar_ciclo", licenca_id, para: "anual"|"mensal"|"desfazer" }   -> vale no próximo vencimento
//   { acao: "sincronizar_cliente", cliente_id }   -> só com a service role (ex.: função schedule-downgrade do app)
//      -> { ok, pedido_id, valor, cortesia?, pix?: { payload, imagem, expira }, link?, precisa_cpf? }
//   { acao: "status", pedido_id }   -> { ok, status, licenca_id }
//   { acao: "sincronizar" }         -> acerta o valor da mensalidade na Asaas (depois de cancelar/reverter)
//   { acao: "cancelar_pedido", pedido_id } -> desiste de um Pix ainda não pago
//
// Erros: { ok: false, motivo, mensagem }. Implantação: supabase functions deploy pagamentos
import {
  admin, asaas, AsaasErro, motivoAsaas, cors, json, checkoutUrl, precos, valorMensalidade, sincronizarAssinatura,
  aplicarPedido, cpfCnpjValido, hojeBR, primeiroVencimento, proporcional, somaMeses, validadeAte,
} from "../_shared/asaas.ts";

const NOME_PLAT: Record<string, string> = { windows: "Windows", mobile: "Android" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const sb = admin();
  try {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    // chamada interna (outra função do Supabase, com a service role): só acerta os valores na Asaas
    const servico = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (servico && token === servico) {
      const b = await req.json().catch(() => ({}));
      if (b.acao === "sincronizar_cliente" && b.cliente_id) return json(await sincronizarAssinatura(sb, String(b.cliente_id)));
      return json({ ok: false, motivo: "acao_invalida" }, 400);
    }
    const { data: u } = await sb.auth.getUser(token);
    const user = u && u.user;
    if (!user) return json({ ok: false, motivo: "sem_login", mensagem: "Entre na sua conta para continuar." }, 401);
    const body = await req.json().catch(() => ({}));
    const acao = String(body.acao || "");

    if (acao === "status") {
      const { data: p } = await sb.from("pedidos").select("status, licenca_id").eq("id", body.pedido_id).eq("cliente_id", user.id).maybeSingle();
      if (!p) return json({ ok: false, motivo: "nao_encontrado" });
      return json({ ok: true, status: p.status, licenca_id: p.licenca_id });
    }
    if (acao === "sincronizar") return json(await sincronizarAssinatura(sb, user.id));
    if (acao === "cancelar_pedido") {
      const { data: p } = await sb.from("pedidos").select("*").eq("id", body.pedido_id).eq("cliente_id", user.id).maybeSingle();
      if (!p || p.status !== "aguardando") return json({ ok: true });
      try { if (p.asaas_payment_id) await asaas("DELETE", `/payments/${p.asaas_payment_id}`); } catch (_e) { /* já paga ou removida */ }
      try { if (p.asaas_checkout_id) await asaas("POST", `/checkouts/${p.asaas_checkout_id}/cancel`); } catch (_e) { /* idem */ }
      await sb.from("pedidos").update({ status: "cancelado" }).eq("id", p.id).eq("status", "aguardando");
      return json({ ok: true });
    }
    if (acao === "manter_premium" || acao === "trocar_ciclo") {
      const { data: lic } = await sb.from("licenses").select("*").eq("id", body.licenca_id).maybeSingle();
      if (!lic || lic.cliente_id !== user.id || lic.revoked || !lic.cobranca_asaas || lic.trial_days)
        return json({ ok: false, motivo: "licenca", mensagem: "Licença não encontrada." });
      if (lic.cancelada_ate || (lic.expires_at && Date.parse(lic.expires_at) < Date.now()))
        return json({ ok: false, motivo: "licenca", mensagem: "Esta licença está cancelada ou vencida." });
      if (acao === "manter_premium") {
        if (lic.tier !== "premium" || !lic.downgrade_at || Date.parse(lic.downgrade_at) <= Date.now())
          return json({ ok: false, motivo: "nada", mensagem: "Não há volta para a Básica marcada nesta licença." });
        await sb.from("licenses").update({ downgrade_at: null }).eq("id", lic.id);
        await sincronizarAssinatura(sb, user.id);
        return json({ ok: true });
      }
      const para = String(body.para || "");
      if (para === "anual") {
        if (lic.ciclo !== "mensal" || lic.anual_desde) return json({ ok: false, motivo: "nada", mensagem: "Esta licença já está no anual ou com a troca marcada." });
        const { data: ass } = await sb.from("assinaturas_asaas").select("proximo_vencimento").eq("cliente_id", user.id).eq("status", "ativa").maybeSingle();
        if (!ass) return json({ ok: false, motivo: "sem_mensalidade", mensagem: "Não encontramos a sua mensalidade. Fale com a gente pelo WhatsApp." });
        const desde = String(ass.proximo_vencimento);
        await sb.from("licenses").update({ anual_desde: desde }).eq("id", lic.id);
        await sb.from("assinaturas_anuais").upsert({ licenca_id: lic.id, cliente_id: user.id, asaas_subscription_id: null, forma: "PIX",
          proximo_vencimento: desde, valor: 0, status: "ativa", atualizado_em: new Date().toISOString() });
        await sincronizarAssinatura(sb, user.id);
        return json({ ok: true, desde });
      }
      if (para === "mensal") {
        if (lic.ciclo !== "anual" || lic.mensal_desde) return json({ ok: false, motivo: "nada", mensagem: "Esta licença já está no mensal ou com a troca marcada." });
        const { data: aa } = await sb.from("assinaturas_anuais").select("proximo_vencimento").eq("licenca_id", lic.id).maybeSingle();
        if (!aa) return json({ ok: false, motivo: "sem_anuidade", mensagem: "Não encontramos a anuidade desta licença. Fale com a gente pelo WhatsApp." });
        const desde = String(aa.proximo_vencimento);
        await sb.from("licenses").update({ mensal_desde: desde }).eq("id", lic.id);
        // a fatura mensal já vence depois do fim do anual: a licença entra nela e vale até esse vencimento (dias sem custo)
        const { data: ass } = await sb.from("assinaturas_asaas").select("proximo_vencimento").eq("cliente_id", user.id).eq("status", "ativa").maybeSingle();
        if (ass && String(ass.proximo_vencimento) > desde) await sb.from("licenses").update({ expires_at: validadeAte(String(ass.proximo_vencimento)) }).eq("id", lic.id);
        await sincronizarAssinatura(sb, user.id);
        return json({ ok: true, desde });
      }
      if (para === "desfazer") {
        if (lic.anual_desde) {
          await sb.from("licenses").update({ anual_desde: null }).eq("id", lic.id);
          await sincronizarAssinatura(sb, user.id);
          await sb.from("assinaturas_anuais").delete().eq("licenca_id", lic.id);
          return json({ ok: true });
        }
        if (lic.mensal_desde) {
          const desde = String(lic.mensal_desde);
          if (desde <= hojeBR()) return json({ ok: false, motivo: "tarde", mensagem: "A troca já aconteceu." });
          await sb.from("licenses").update({ mensal_desde: null, expires_at: validadeAte(desde) }).eq("id", lic.id);
          await sincronizarAssinatura(sb, user.id);
          return json({ ok: true });
        }
        return json({ ok: false, motivo: "nada", mensagem: "Não há troca marcada nesta licença." });
      }
      return json({ ok: false, motivo: "acao_invalida" }, 400);
    }
    if (acao !== "iniciar") return json({ ok: false, motivo: "acao_invalida" }, 400);

    // ---------- iniciar uma compra ----------
    const forma = body.forma === "CREDIT_CARD" ? "CREDIT_CARD" : "PIX";
    const { data: cli } = await sb.from("clientes").select("id, nome, email, whatsapp, asaas_customer_id").eq("id", user.id).maybeSingle();
    if (!cli) return json({ ok: false, motivo: "sem_cadastro", mensagem: "Complete o seu cadastro antes de comprar." });
    const P = await precos(sb);
    const tipo = body.tipo === "garcom" ? "garcom" : body.tipo === "upgrade" ? "upgrade" : "licenca";
    let dados: any, descricao: string, mensal: number;
    // período em que o valor de agora é proporcional (null = 1ª compra do mês: paga o mês inteiro)
    let periodo: { venc: string; meses: number } | null = null, anual = false;
    const { data: ass } = await sb.from("assinaturas_asaas").select("*").eq("cliente_id", user.id).eq("status", "ativa").maybeSingle();
    if (tipo === "licenca") {
      const plano = body.plano === "premium" ? "premium" : "basica", plataforma = body.plataforma === "mobile" ? "mobile" : "windows";
      anual = body.ciclo === "anual";
      const { data: est } = await sb.from("estabelecimentos").select("id, titulo").eq("id", body.estabelecimento_id).eq("cliente_id", user.id).maybeSingle();
      if (!est) return json({ ok: false, motivo: "estabelecimento", mensagem: "Escolha um dos seus estabelecimentos." });
      dados = { plano, plataforma, estabelecimento_id: est.id, ciclo: anual ? "anual" : "mensal" };
      const pr = P[anual ? plano + "_anual" : plano];
      descricao = `${pr.descricao} · ${NOME_PLAT[plataforma]} · ${est.titulo}`;
      mensal = pr.valor;
      if (!anual && ass) periodo = { venc: ass.proximo_vencimento, meses: 1 };
    } else {
      const { data: lic } = await sb.from("licenses").select("id, license_key, cliente_id, cobranca_asaas, revoked, cancelada_ate, expires_at, tier, downgrade_at, ciclo, aux_vagas, trial_days")
        .eq("id", body.licenca_id).maybeSingle();
      if (!lic || lic.cliente_id !== user.id || lic.revoked) return json({ ok: false, motivo: "licenca", mensagem: "Licença não encontrada." });
      if (lic.cancelada_ate || (lic.expires_at && Date.parse(lic.expires_at) < Date.now()))
        return json({ ok: false, motivo: "licenca", mensagem: "Esta licença está cancelada ou vencida." });
      if (!lic.cobranca_asaas || lic.trial_days)
        return json({ ok: false, motivo: "licenca_manual", mensagem: "Esta licença não é cobrada pelo site. Fale com a gente pelo WhatsApp." });
      anual = lic.ciclo === "anual";
      if (anual) {
        const { data: aa } = await sb.from("assinaturas_anuais").select("proximo_vencimento").eq("licenca_id", lic.id).maybeSingle();
        if (!aa) return json({ ok: false, motivo: "sem_anuidade", mensagem: "Não encontramos a anuidade desta licença. Fale com a gente pelo WhatsApp." });
        periodo = { venc: aa.proximo_vencimento, meses: 12 };
      } else {
        if (!ass) return json({ ok: false, motivo: "sem_mensalidade", mensagem: "Não encontramos a sua mensalidade. Fale com a gente pelo WhatsApp." });
        periodo = { venc: ass.proximo_vencimento, meses: 1 };
      }
      const sufixo = anual ? "_anual" : "", final = String(lic.license_key).slice(-4);
      // plano que entra na próxima cobrança (volta para a Básica marcada já conta como Básica)
      const premiumCobrado = lic.tier === "premium" && !lic.downgrade_at;
      if (tipo === "garcom") {
        const qtd = Math.max(1, Math.min(10, parseInt(body.quantidade, 10) || 1));
        dados = { licenca_id: lic.id, quantidade: qtd, ciclo: anual ? "anual" : "mensal" };
        descricao = `${qtd} aparelho${qtd > 1 ? "s" : ""} de garçom${anual ? " (anual)" : ""} · licença •••• ${final}`;
        const unit = premiumCobrado ? P["garcom" + sufixo] : (P["garcom_basica" + sufixo] || P["garcom" + sufixo]);
        mensal = unit.valor * qtd;
      } else {
        if (premiumCobrado) return json({ ok: false, motivo: "ja_premium", mensagem: "Esta licença já é Premium." });
        if (lic.tier === "premium" && lic.downgrade_at && Date.parse(lic.downgrade_at) > Date.now())
          return json({ ok: false, motivo: "manter_premium", mensagem: "Esta licença ainda está na Premium: use “Continuar na Premium”." });
        const aux = Number(lic.aux_vagas || 0);
        mensal = Math.round(((P["premium" + sufixo].valor - P["basica" + sufixo].valor)
          + aux * (P["garcom" + sufixo].valor - P["garcom_basica" + sufixo].valor)) * 100) / 100;
        dados = { licenca_id: lic.id, ciclo: anual ? "anual" : "mensal" };
        descricao = `Upgrade para a Premium${anual ? " (anual)" : ""} · licença •••• ${final}`;
      }
    }

    // cliente na Asaas (o CPF/CNPJ é pedido só na primeira compra)
    let customer = cli.asaas_customer_id;
    if (!customer) {
      const doc = String(body.cpf_cnpj || "").replace(/\D/g, "");
      if (!doc) return json({ ok: false, motivo: "precisa_cpf", precisa_cpf: true, mensagem: "Informe o CPF ou CNPJ de quem paga." });
      if (!cpfCnpjValido(doc)) return json({ ok: false, motivo: "cpf_invalido", precisa_cpf: true, mensagem: "CPF ou CNPJ inválido. Confira os números." });
      const fone = String(cli.whatsapp || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
      const c = await asaas("POST", "/customers", { name: cli.nome || cli.email, email: cli.email, cpfCnpj: doc,
        mobilePhone: fone || undefined, externalReference: "cliente:" + cli.id, notificationDisabled: false });
      customer = c.id;
      await sb.from("clientes").update({ asaas_customer_id: customer }).eq("id", cli.id);
    }

    // valor de agora: 1ª compra paga o período inteiro; as seguintes, só os dias até o vencimento
    let valor = mensal, proximo = anual && tipo === "licenca" ? somaMeses(hojeBR(), 12) : primeiroVencimento(), cortesia = false, dias: number | null = null;
    if (periodo) {
      const pr = proporcional(mensal, periodo.venc, hojeBR(), periodo.meses);
      proximo = periodo.venc; dias = pr.dias; valor = pr.cortesia ? 0 : pr.valor; cortesia = pr.cortesia;
    }
    dados.proximo_vencimento = proximo;
    const { data: ped, error: e1 } = await sb.from("pedidos").insert({
      cliente_id: user.id, tipo, dados, descricao, valor, valor_mensal: mensal, forma,
    }).select("id").single();
    if (e1) throw e1;

    if (cortesia || valor <= 0) {
      await aplicarPedido(sb, ped.id);
      return json({ ok: true, pedido_id: ped.id, valor: 0, cortesia: true, dias, mensal, proximo_vencimento: proximo });
    }

    const ref = "pedido:" + ped.id;
    if (forma === "PIX") {
      const pg = await asaas("POST", "/payments", { customer, billingType: "PIX", value: valor, dueDate: hojeBR(),
        description: descricao + (periodo ? ` (proporcional: ${dias} dias)` : ""), externalReference: ref });
      await sb.from("pedidos").update({ asaas_payment_id: pg.id }).eq("id", ped.id);
      let pix: any = null;
      try { const q = await asaas("GET", `/payments/${pg.id}/pixQrCode`); pix = { payload: q.payload, imagem: q.encodedImage, expira: q.expirationDate }; }
      catch (_e) { pix = null; } // sem QR (ex.: chave Pix ainda não ativa): o cliente paga pela página da cobrança
      return json({ ok: true, pedido_id: ped.id, valor, dias, mensal, proximo_vencimento: proximo, pix, link: pg.invoiceUrl });
    }

    // cartão: página de pagamento da própria Asaas (o cartão não passa por aqui)
    // a Asaas só aceita endereço público de retorno (localhost e arquivo local não servem)
    const publico = (u: string) => /^https:\/\/[^/]+\.[a-z]{2,}/i.test(u) && !/^https:\/\/(localhost|127\.|192\.168\.)/i.test(u);
    const voltar = publico(String(body.voltar || "")) ? String(body.voltar) : (Deno.env.get("SITE_URL") || "https://www.asaas.com");
    const base = voltar.split("#")[0].split("?")[0];
    const co: any = {
      billingTypes: ["CREDIT_CARD"], chargeTypes: [periodo ? "DETACHED" : "RECURRENT"], minutesToExpire: 60,
      externalReference: ref, customer,
      callback: { successUrl: base + "?pagamento=ok#assinatura", cancelUrl: base + "?pagamento=cancelado#assinatura", expiredUrl: base + "?pagamento=expirado#assinatura" },
      items: [{ name: (tipo === "licenca" ? P[anual ? dados.plano + "_anual" : dados.plano].descricao : tipo === "upgrade" ? "Upgrade para a Premium" : "Aparelho de garçom").slice(0, 30),
        description: descricao + (periodo ? ` (proporcional: ${dias} dias)` : anual ? " (1ª anuidade)" : " (1ª mensalidade)"), quantity: 1, value: valor }],
    };
    if (!periodo) co.subscription = { cycle: anual ? "YEARLY" : "MONTHLY", nextDueDate: hojeBR() + " 12:00:00" };
    // a Asaas exige endereço para cartão: sem endereço cadastrado, o cliente preenche os dados na página dela
    // (o aviso de "checkout pago" liga o cliente criado lá a esta conta)
    const cus = await asaas("GET", `/customers/${customer}`);
    if (!(cus && cus.postalCode && cus.address)) delete co.customer;
    const c = await asaas("POST", "/checkouts", co);
    await sb.from("pedidos").update({ asaas_checkout_id: c.id }).eq("id", ped.id);
    return json({ ok: true, pedido_id: ped.id, valor, dias, mensal, proximo_vencimento: proximo, link: c.link || checkoutUrl(c.id) });
  } catch (e) {
    console.error(e instanceof AsaasErro ? JSON.stringify(e.detalhe) : e);
    return json({ ok: false, motivo: "erro", mensagem: motivoAsaas(e) });
  }
});
