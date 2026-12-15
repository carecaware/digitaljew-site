-- Plano anual, upgrade Básica → Premium e troca de ciclo (mensal ↔ anual).
-- Rode no SQL Editor do Supabase DEPOIS de pagamentos.sql (e de precos-2026-12.sql). Seguro para rodar mais de uma vez.
-- Depois implante de novo as funções pagamentos e asaas-webhook (e a schedule-downgrade do app).
--
-- Regras:
--  - Anual = 12 meses pelo preço de 10. Cada licença anual tem a sua própria assinatura anual na Asaas
--    (tabela assinaturas_anuais); os aparelhos de garçom dessa licença entram nela e vencem junto.
--  - Licenças mensais continuam na fatura mensal única do cliente (assinaturas_asaas).
--  - Upgrade: paga agora a diferença proporcional aos dias que faltam no período (mensal ou anual);
--    abaixo de R$ 5,00 é cortesia. A Premium só libera depois do pagamento confirmado.
--  - Volta para a Básica marcada (downgrade_at preenchido): a próxima cobrança já vem com o valor da Básica.
--  - Mensal → anual: vale a partir do próximo vencimento da fatura mensal (anual_desde).
--  - Anual → mensal: vale no fim do ano pago (mensal_desde). Os dias entre o fim do anual e o próximo
--    vencimento da fatura mensal ficam sem custo.

-- ---------- preços ----------
insert into precos (chave, valor, descricao) values
  ('premium', 34.90, 'BarFácil Premium'),
  ('basica_anual', 159.00, 'BarFácil Básica anual'), ('premium_anual', 349.00, 'BarFácil Premium anual'),
  ('garcom_anual', 129.00, 'Aparelho de garçom (anual)'), ('garcom_basica_anual', 79.00, 'Aparelho de garçom (anual)')
on conflict (chave) do update set valor = excluded.valor, descricao = excluded.descricao;

-- ---------- licenças ----------
alter table licenses add column if not exists ciclo text not null default 'mensal';
alter table licenses drop constraint if exists licenses_ciclo_check;
alter table licenses add constraint licenses_ciclo_check check (ciclo in ('mensal','anual'));
alter table licenses add column if not exists anual_desde date;    -- mensal → anual marcado (a partir desta data)
alter table licenses add column if not exists mensal_desde date;   -- anual → mensal marcado (a partir desta data)

alter table pedidos drop constraint if exists pedidos_tipo_check;
alter table pedidos add constraint pedidos_tipo_check check (tipo in ('licenca','garcom','upgrade'));

-- uma assinatura anual por licença
create table if not exists assinaturas_anuais (
  licenca_id uuid primary key references licenses(id) on delete cascade,
  cliente_id uuid not null references clientes(id) on delete cascade,
  asaas_subscription_id text unique,
  forma text not null default 'PIX' check (forma in ('PIX','CREDIT_CARD')),
  proximo_vencimento date not null,
  valor numeric(10,2) not null default 0,
  status text not null default 'ativa',            -- ativa | cancelada
  atualizado_em timestamptz not null default now()
);
create index if not exists assinaturas_anuais_cliente_idx on assinaturas_anuais(cliente_id);
alter table assinaturas_anuais enable row level security;
drop policy if exists "cliente vê as próprias anuidades" on assinaturas_anuais;
create policy "cliente vê as próprias anuidades" on assinaturas_anuais for select using (cliente_id = auth.uid());

-- plano que entra na PRÓXIMA cobrança: com a volta para a Básica marcada, já cobra a Básica
create or replace function plano_cobrado(lic licenses) returns text
language sql immutable as $$
  select case when lic.tier = 'premium' and lic.downgrade_at is null then 'premium' else 'basica' end;
$$;

-- ---------- fatura mensal (só licenças mensais) ----------
create or replace function itens_mensalidade(p_cliente uuid)
returns table (licenca_id uuid, descricao text, valor numeric)
language sql stable security definer set search_path = public as $$
  with a as (select proximo_vencimento from assinaturas_asaas where cliente_id = p_cliente),
  l as (
    select lic.*, plano_cobrado(lic) as plano, coalesce(e.titulo, '') as estab
    from licenses lic left join estabelecimentos e on e.id = lic.estabelecimento_id
    where lic.cliente_id = p_cliente and lic.cobranca_asaas and not lic.revoked
      and lic.cancelada_ate is null
      and ((lic.ciclo = 'mensal' and lic.anual_desde is null)
           or (lic.ciclo = 'anual' and lic.mensal_desde is not null
               and lic.mensal_desde <= coalesce((select proximo_vencimento from a), lic.mensal_desde)))
  )
  select l.id,
    (select descricao from precos where chave = l.plano)
      || ' · ' || case l.platform when 'mobile' then 'Android' when 'web' then 'Web' else 'Windows' end
      || ' · •••• ' || right(l.license_key, 4) || case when l.estab <> '' then ' · ' || l.estab else '' end,
    (select valor from precos where chave = l.plano)
  from l
  union all
  select l.id, l.aux_vagas || ' aparelho' || case when l.aux_vagas > 1 then 's' else '' end || ' de garçom · •••• ' || right(l.license_key, 4),
    l.aux_vagas * coalesce((select valor from precos where chave = case when l.plano = 'premium' then 'garcom' else 'garcom_basica' end),
                           (select valor from precos where chave = 'garcom'))
  from l where l.aux_vagas > 0;
$$;
revoke all on function itens_mensalidade(uuid) from public, anon, authenticated;

-- ---------- anuidade de uma licença ----------
create or replace function itens_anual(p_licenca uuid)
returns table (descricao text, valor numeric)
language sql stable security definer set search_path = public as $$
  with l as (
    select lic.*, plano_cobrado(lic) as plano, coalesce(e.titulo, '') as estab
    from licenses lic left join estabelecimentos e on e.id = lic.estabelecimento_id
    where lic.id = p_licenca
  )
  select (select descricao from precos where chave = l.plano || '_anual')
      || ' · ' || case l.platform when 'mobile' then 'Android' when 'web' then 'Web' else 'Windows' end
      || ' · •••• ' || right(l.license_key, 4) || case when l.estab <> '' then ' · ' || l.estab else '' end,
    (select valor from precos where chave = l.plano || '_anual')
  from l
  union all
  select l.aux_vagas || ' aparelho' || case when l.aux_vagas > 1 then 's' else '' end || ' de garçom (anual) · •••• ' || right(l.license_key, 4),
    l.aux_vagas * (select valor from precos where chave = case when l.plano = 'premium' then 'garcom_anual' else 'garcom_basica_anual' end)
  from l where l.aux_vagas > 0;
$$;
revoke all on function itens_anual(uuid) from public, anon, authenticated;

create or replace function valor_anual(p_licenca uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(round(sum(valor), 2), 0) from itens_anual(p_licenca);
$$;
revoke all on function valor_anual(uuid) from public, anon, authenticated;

-- ---------- próxima cobrança de uma licença (também é até quando vale se for cancelada) ----------
create or replace function proxima_cobranca_licenca(lic licenses, desde timestamptz) returns timestamptz
language plpgsql stable security definer set search_path = public as $$
declare v date;
begin
  if lic.cobranca_asaas then
    if lic.ciclo = 'anual' then
      select proximo_vencimento into v from assinaturas_anuais where licenca_id = lic.id;
    else
      select proximo_vencimento into v from assinaturas_asaas where cliente_id = lic.cliente_id and status = 'ativa';
    end if;
    if v is not null then return (v::timestamp + interval '23 hours 59 minutes') at time zone 'America/Sao_Paulo'; end if;
  end if;
  return case when desde is null then null else proxima_data_cobranca(desde) end;
end $$;
revoke all on function proxima_cobranca_licenca(licenses, timestamptz) from public, anon, authenticated;

-- ---------- área do cliente: licenças (agora com ciclo e trocas marcadas) ----------
drop function if exists minhas_licencas();
create function minhas_licencas()
returns table (
  id uuid, final_chave text, plataforma text, plano text, situacao text, dias_teste int,
  teste_termina_em timestamptz, proxima_cobranca timestamptz, volta_para_basica_em timestamptz,
  ativada boolean, cancelada_ate timestamptz, pode_cancelar boolean, estabelecimento_id uuid,
  aux_vagas int, aux_em_uso int,
  ciclo text,                       -- mensal | anual
  anual_desde date,                 -- passa para o anual nesta data
  mensal_desde date,                -- volta para o mensal nesta data
  cobranca_site boolean             -- paga pelo site (pode fazer upgrade e trocar o ciclo)
)
language sql stable security definer set search_path = public as $$
  with l as (
    select lic.*, lic as lic_row,
      (select min(a.activated_at) from license_activations a where a.license_id = lic.id) as primeira_ativacao,
      exists (select 1 from premium_keys p where p.license_id = lic.id and not p.revoked) as tem_chave_premium,
      inicio_cobranca(lic) as cobranca_desde
    from licenses lic
    where not lic.revoked and eh_minha_licenca(lic)
  ), c as (
    select l.*,
      l.trial_days is not null as teste,
      l.expires_at is not null and l.expires_at < now() as vencida,
      l.cancelada_ate is not null and l.cancelada_ate > now() as cancelada,
      case when (l.tier = 'premium' or l.tem_chave_premium)
                and not (l.downgrade_at is not null and l.downgrade_at <= now())
           then 'premium' else 'basica' end as plano_pago
    from l
  )
  select
    c.id, right(c.license_key, 4), c.platform,
    case when c.teste then 'teste' else c.plano_pago end,
    case when c.teste and c.expires_at is null then 'aguardando_ativacao'
         when c.vencida and c.teste then 'teste_encerrado'
         when c.vencida then 'expirada'
         when c.cancelada then 'cancelada'
         when c.teste then 'teste'
         else 'ativa' end,
    c.trial_days,
    case when c.teste then c.expires_at end,
    case when c.teste or c.vencida or c.cancelada then null
         else proxima_cobranca_licenca(c.lic_row, c.cobranca_desde) end,
    case when not c.teste and not c.cancelada and c.downgrade_at > now() then c.downgrade_at end,
    c.primeira_ativacao is not null,
    case when c.cancelada then c.cancelada_ate end,
    not c.teste and not c.vencida and not c.cancelada,
    c.estabelecimento_id,
    coalesce(c.aux_vagas, 0),
    (select count(*)::int from aux_devices d where d.license_id = c.id and d.desconectado_em is null),
    c.ciclo, c.anual_desde, c.mensal_desde,
    c.cobranca_asaas and not c.teste
  from c
  order by c.created_at;
$$;
revoke all on function minhas_licencas() from public, anon;
grant execute on function minhas_licencas() to authenticated;

-- ---------- área do cliente: próxima fatura, anuidades e histórico ----------
create or replace function minha_fatura() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'assinatura', (select jsonb_build_object('forma', a.forma, 'vencimento', a.proximo_vencimento, 'dia', a.dia_vencimento, 'status', a.status)
                   from assinaturas_asaas a where a.cliente_id = auth.uid()),
    'itens', coalesce((select jsonb_agg(jsonb_build_object('descricao', descricao, 'valor', valor)) from itens_mensalidade(auth.uid())), '[]'::jsonb),
    'total', valor_mensalidade(auth.uid()),
    'anuais', coalesce((select jsonb_agg(jsonb_build_object('licenca_id', aa.licenca_id, 'final_chave', right(lic.license_key, 4),
                          'vencimento', aa.proximo_vencimento, 'forma', aa.forma, 'valor', valor_anual(aa.licenca_id),
                          'itens', (select jsonb_agg(jsonb_build_object('descricao', i.descricao, 'valor', i.valor)) from itens_anual(aa.licenca_id) i))
                          order by aa.proximo_vencimento)
                        from assinaturas_anuais aa join licenses lic on lic.id = aa.licenca_id
                        where aa.cliente_id = auth.uid() and aa.status = 'ativa'), '[]'::jsonb),
    'historico', coalesce((select jsonb_agg(jsonb_build_object('descricao', f.descricao, 'valor', f.valor, 'vencimento', f.vencimento,
                                   'status', f.status, 'forma', f.forma, 'pago_em', f.pago_em, 'link', f.link) order by f.criado_em desc)
                           from (select * from faturas where cliente_id = auth.uid() order by criado_em desc limit 24) f), '[]'::jsonb)
  ) where auth.uid() is not null;
$$;
revoke all on function minha_fatura() from public, anon;
grant execute on function minha_fatura() to authenticated;
