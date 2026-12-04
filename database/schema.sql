-- =====================================================================
-- Schema do Sistema de Organização Financeira para MEI
-- Execute no SQL Editor do Supabase. Pode ser rodado mais de uma vez.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Tabelas
-- ---------------------------------------------------------------------

-- Catálogo global de categorias (somente leitura para os usuários).
create table if not exists public.categories (
  id   uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null,
  constraint categories_name_check check (char_length(btrim(name)) between 1 and 60),
  constraint categories_type_check check (type in ('INCOME', 'EXPENSE')),
  constraint categories_type_name_key unique (type, name),
  -- Necessária para a chave estrangeira composta de transactions.
  constraint categories_id_type_key unique (id, type)
);

-- Livro-caixa: entradas e saídas. O valor é sempre positivo; o sinal vem de `type`.
create table if not exists public.transactions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type         text not null,
  category_id  uuid not null,
  amount_cents bigint not null,
  occurred_on  date not null,
  description  text not null,
  created_at   timestamptz not null default now(),
  constraint transactions_type_check check (type in ('INCOME', 'EXPENSE')),
  constraint transactions_amount_check check (amount_cents > 0),
  constraint transactions_date_check
    check (occurred_on between date '1900-01-01' and date '9999-12-31'),
  constraint transactions_description_check
    check (char_length(btrim(description)) between 1 and 200),
  -- A categoria precisa ser do mesmo tipo (entrada ou saída) do lançamento.
  constraint transactions_category_fk
    foreign key (category_id, type) references public.categories (id, type)
);

-- Guias mensais do DAS. Uma por usuário e competência.
create table if not exists public.das_guides (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  competence_month smallint not null,
  competence_year  smallint not null,
  amount_cents     bigint not null,
  due_date         date not null,
  paid_on          date,
  created_at       timestamptz not null default now(),
  constraint das_guides_month_check check (competence_month between 1 and 12),
  constraint das_guides_year_check check (competence_year between 1900 and 9999),
  constraint das_guides_amount_check check (amount_cents > 0),
  constraint das_guides_user_competence_key unique (user_id, competence_year, competence_month)
);

-- Perfil do negócio. Um por usuário, e a identidade é o próprio usuário.
create table if not exists public.company_profiles (
  user_id                  uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  business_name            text not null,
  cnpj                     text,
  annual_ceiling_cents     bigint not null,
  monthly_das_amount_cents bigint not null,
  created_at               timestamptz not null default now(),
  constraint company_profiles_name_check
    check (char_length(btrim(business_name)) between 1 and 120),
  -- Só o formato (14 caracteres, números ou letras maiúsculas). O dígito
  -- verificador é conferido pelo domínio.
  constraint company_profiles_cnpj_check
    check (cnpj is null or cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$'),
  constraint company_profiles_ceiling_check check (annual_ceiling_cents > 0),
  constraint company_profiles_das_amount_check check (monthly_das_amount_cents > 0)
);


-- ---------------------------------------------------------------------
-- 2. Índices
-- ---------------------------------------------------------------------

create index if not exists transactions_user_date_idx
  on public.transactions (user_id, occurred_on desc);

create index if not exists transactions_category_idx
  on public.transactions (category_id, type);


-- ---------------------------------------------------------------------
-- 3. Segurança: RLS, permissões e políticas
-- ---------------------------------------------------------------------

alter table public.categories       enable row level security;
alter table public.transactions     enable row level security;
alter table public.das_guides       enable row level security;
alter table public.company_profiles enable row level security;

-- Parte do zero e concede só o necessário. O papel `anon` não acessa nada.
revoke all on table
  public.categories,
  public.transactions,
  public.das_guides,
  public.company_profiles
from anon, authenticated;

grant select                         on table public.categories       to authenticated;
grant select, insert, update, delete on table public.transactions     to authenticated;
grant select, insert, update         on table public.das_guides       to authenticated;
grant select, insert, update         on table public.company_profiles to authenticated;

-- categories: todo usuário logado lê; ninguém escreve pela API.
drop policy if exists "categories_select" on public.categories;
create policy "categories_select" on public.categories
  for select to authenticated
  using (true);

-- transactions: cada usuário vê e altera só os próprios lançamentos.
drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own" on public.transactions
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "transactions_insert_own" on public.transactions;
create policy "transactions_insert_own" on public.transactions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "transactions_update_own" on public.transactions;
create policy "transactions_update_own" on public.transactions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "transactions_delete_own" on public.transactions;
create policy "transactions_delete_own" on public.transactions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- das_guides: ler, criar e alterar as próprias guias.
drop policy if exists "das_guides_select_own" on public.das_guides;
create policy "das_guides_select_own" on public.das_guides
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "das_guides_insert_own" on public.das_guides;
create policy "das_guides_insert_own" on public.das_guides
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "das_guides_update_own" on public.das_guides;
create policy "das_guides_update_own" on public.das_guides
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- company_profiles: ler, criar e alterar o próprio perfil.
drop policy if exists "company_profiles_select_own" on public.company_profiles;
create policy "company_profiles_select_own" on public.company_profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "company_profiles_insert_own" on public.company_profiles;
create policy "company_profiles_insert_own" on public.company_profiles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "company_profiles_update_own" on public.company_profiles;
create policy "company_profiles_update_own" on public.company_profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);


-- ---------------------------------------------------------------------
-- 4. Funções de relatório
--    A API devolve no máximo 1.000 linhas por consulta, então os totais são
--    somados aqui, no banco. Rodam com os direitos de quem chama (o RLS vale)
--    e filtram pelo usuário de forma explícita.
-- ---------------------------------------------------------------------

-- Totais por mês de um ano. Devolve só os meses que têm lançamentos.
create or replace function public.get_monthly_totals(p_year integer)
returns table (competence_month integer, income_cents bigint, expense_cents bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    extract(month from t.occurred_on)::integer,
    coalesce(sum(t.amount_cents) filter (where t.type = 'INCOME'), 0)::bigint,
    coalesce(sum(t.amount_cents) filter (where t.type = 'EXPENSE'), 0)::bigint
  from public.transactions t
  where t.user_id = (select auth.uid())
    and t.occurred_on between make_date(p_year, 1, 1) and make_date(p_year, 12, 31)
  group by 1
  order by 1;
$$;

-- Total por categoria em um mês, do maior para o menor valor.
create or replace function public.get_totals_by_category(
  p_year integer,
  p_month integer,
  p_type text
)
returns table (category_id uuid, total_cents bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    t.category_id,
    sum(t.amount_cents)::bigint
  from public.transactions t
  where t.user_id = (select auth.uid())
    and t.type = p_type
    and t.occurred_on >= make_date(p_year, p_month, 1)
    and t.occurred_on < (make_date(p_year, p_month, 1) + interval '1 month')::date
  group by t.category_id
  order by 2 desc, 1;
$$;

revoke execute on function public.get_monthly_totals(integer) from public, anon;
grant  execute on function public.get_monthly_totals(integer) to authenticated;

revoke execute on function public.get_totals_by_category(integer, integer, text) from public, anon;
grant  execute on function public.get_totals_by_category(integer, integer, text) to authenticated;


-- ---------------------------------------------------------------------
-- 5. Categorias iniciais (rodar de novo não duplica)
-- ---------------------------------------------------------------------

insert into public.categories (name, type) values
  ('Vendas de produtos',        'INCOME'),
  ('Prestação de serviços',     'INCOME'),
  ('Outras receitas',           'INCOME'),
  ('Mercadorias e insumos',     'EXPENSE'),
  ('Aluguel',                   'EXPENSE'),
  ('Água, luz e internet',      'EXPENSE'),
  ('Transporte',                'EXPENSE'),
  ('Marketing e divulgação',    'EXPENSE'),
  ('Impostos e taxas',          'EXPENSE'),
  ('Equipamentos e manutenção', 'EXPENSE'),
  ('Outras despesas',           'EXPENSE')
on conflict (type, name) do nothing;