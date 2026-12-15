-- Novos preços (dez/2026): Básica R$ 15,90 + R$ 7,90 por aparelho extra; Premium R$ 29,90 + R$ 12,90 por aparelho extra.
-- Rodar uma vez no SQL Editor do Supabase. Pode rodar de novo sem problema.
insert into precos (chave, valor, descricao) values
  ('basica', 15.90, 'BarFácil Básica'), ('premium', 29.90, 'BarFácil Premium'),
  ('garcom', 12.90, 'Aparelho de garçom'), ('garcom_basica', 7.90, 'Aparelho de garçom')
on conflict (chave) do update set valor = excluded.valor, descricao = excluded.descricao;

-- mensalidade: o aparelho de garçom passa a custar conforme o plano da licença
create or replace function itens_mensalidade(p_cliente uuid)
returns table (licenca_id uuid, descricao text, valor numeric)
language sql stable security definer set search_path = public as $$
  with l as (
    select lic.*, coalesce(e.titulo, '') as estab
    from licenses lic left join estabelecimentos e on e.id = lic.estabelecimento_id
    where lic.cliente_id = p_cliente and lic.cobranca_asaas and not lic.revoked
      and lic.cancelada_ate is null
  )
  select l.id,
    (select descricao from precos where chave = case when l.tier = 'premium' and (l.downgrade_at is null or l.downgrade_at > now()) then 'premium' else 'basica' end)
      || ' · ' || case l.platform when 'mobile' then 'Android' when 'web' then 'Web' else 'Windows' end
      || ' · •••• ' || right(l.license_key, 4) || case when l.estab <> '' then ' · ' || l.estab else '' end,
    (select valor from precos where chave = case when l.tier = 'premium' and (l.downgrade_at is null or l.downgrade_at > now()) then 'premium' else 'basica' end)
  from l
  union all
  select l.id, l.aux_vagas || ' aparelho' || case when l.aux_vagas > 1 then 's' else '' end || ' de garçom · •••• ' || right(l.license_key, 4),
    l.aux_vagas * coalesce((select valor from precos where chave = case when l.tier = 'premium' and (l.downgrade_at is null or l.downgrade_at > now()) then 'garcom' else 'garcom_basica' end),
                           (select valor from precos where chave = 'garcom'))
  from l where l.aux_vagas > 0;
$$;
revoke all on function itens_mensalidade(uuid) from public, anon, authenticated;
