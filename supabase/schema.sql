-- Chinchón: usa la misma base que el Sudoku y el Truco.
-- Las cuentas (auth + profiles) y los amigos (friendships) ya existen y se comparten;
-- acá solo van las tablas de las partidas de chinchón.

-- Partidas: el estado completo (con todas las cartas) solo lo toca el servidor ------
create table if not exists public.chinchon_rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  host_id uuid not null references public.profiles (id) on delete cascade,
  status text not null,
  state jsonb not null,
  version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RLS activado y sin políticas: desde la app no se puede leer ni escribir
alter table public.chinchon_rooms enable row level security;

-- Lo que ve cada jugador (sus cartas, nunca las ajenas) ----------------------
create table if not exists public.chinchon_views (
  room_id uuid not null references public.chinchon_rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  view jsonb not null,
  version integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index if not exists chinchon_views_user on public.chinchon_views (user_id, updated_at desc);

alter table public.chinchon_views enable row level security;

drop policy if exists "ver mi vista" on public.chinchon_views;
create policy "ver mi vista" on public.chinchon_views
  for select using (auth.uid() = user_id);

-- Avisos en tiempo real cuando cambia la vista de un jugador
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chinchon_views'
  ) then
    alter publication supabase_realtime add table public.chinchon_views;
  end if;
end $$;

-- Guarda la sala y las vistas de los jugadores en una sola llamada (más rápido)
create or replace function public.chinchon_save(
  p_id uuid, p_code text, p_host uuid, p_status text, p_state jsonb,
  p_version integer, p_prev integer, p_views jsonb
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_prev is null then
    insert into chinchon_rooms (id, code, host_id, status, state, version)
    values (p_id, p_code, p_host, p_status, p_state, p_version);
  else
    update chinchon_rooms
      set status = p_status, state = p_state, version = p_version, updated_at = now()
      where id = p_id and version = p_prev;
    if not found then return false; end if;
  end if;
  insert into chinchon_views (room_id, user_id, view, version, updated_at)
    select p_id, (v ->> 'user_id')::uuid, v -> 'view', p_version, now()
    from jsonb_array_elements(p_views) v
  on conflict (room_id, user_id) do update
    set view = excluded.view, version = excluded.version, updated_at = now();
  return true;
end;
$$;

revoke execute on function public.chinchon_save(uuid, text, uuid, text, jsonb, integer, integer, jsonb) from public, anon, authenticated;
grant execute on function public.chinchon_save(uuid, text, uuid, text, jsonb, integer, integer, jsonb) to service_role;

-- Ranking de chinchón ---------------------------------------------------------
-- Cuando una partida online termina, se anota el resultado de cada persona.
-- Puntos: ganar = 10 por cada rival (persona) vencido; +10 si ganó con chinchón;
-- +5 si ganó sin reengancharse; terminar la partida perdiendo = 1; abandonar = 0.
-- Solo cuentan partidas con al menos 2 personas, y como mucho 3 victorias por día
-- contra el mismo rival (las siguientes cuentan como victoria pero no suman por ese rival).

create table if not exists public.chinchon_results (
  id bigserial primary key,
  room_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  won boolean not null,
  abandoned boolean not null default false,
  chinchon boolean not null default false,
  players integer not null,
  rivals uuid[] not null default '{}',
  points integer not null,
  created_at timestamptz not null default now(),
  unique (room_id, user_id)
);

create index if not exists chinchon_results_user on public.chinchon_results (user_id, created_at desc);
create index if not exists chinchon_results_date on public.chinchon_results (created_at desc);

alter table public.chinchon_results enable row level security;
drop policy if exists "ver mis resultados" on public.chinchon_results;
create policy "ver mis resultados" on public.chinchon_results
  for select using (auth.uid() = user_id);

create or replace function public.chinchon_record_result()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  st jsonb := new.state;
  seats jsonb := st -> 'seats';
  m jsonb := st -> 'match';
  w integer;
  i integer;
  s jsonb;
  humans uuid[] := '{}';
  present uuid[] := '{}';
  wuid uuid;
  r uuid;
  elig integer := 0;
  is_ch boolean;
  reeng boolean;
  pts integer;
  n integer := coalesce((st ->> 'players')::integer, 2);
  day_start timestamptz := date_trunc('day', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires';
begin
  if new.status <> 'finished' or (tg_op = 'UPDATE' and old.status = 'finished') then return new; end if;
  if m is null or jsonb_typeof(m -> 'winner') is distinct from 'number' then return new; end if;
  w := (m ->> 'winner')::integer;

  for i in 0 .. jsonb_array_length(seats) - 1 loop
    s := seats -> i;
    if s ->> 'type' = 'user' then
      present := present || (s ->> 'userId')::uuid;
      humans := humans || (s ->> 'userId')::uuid;
    elsif s ->> 'type' = 'cpu' and s ? 'leftBy' then
      humans := humans || (s ->> 'leftBy')::uuid;
    end if;
  end loop;
  select coalesce(array_agg(distinct x), '{}') into humans from unnest(humans) x;
  -- Contra la compu sola no cuenta
  if coalesce(array_length(humans, 1), 0) < 2 then return new; end if;

  if seats -> w ->> 'type' = 'user' then wuid := (seats -> w ->> 'userId')::uuid; end if;

  if wuid is not null then
    foreach r in array humans loop
      continue when r = wuid;
      if (select count(*) from chinchon_results c
          where c.user_id = wuid and c.won and c.created_at >= day_start and r = any (c.rivals)) < 3 then
        elig := elig + 1;
      end if;
    end loop;
    is_ch := coalesce((m -> 'hand' -> 'result' ->> 'chinchon')::boolean, false)
             and (m -> 'hand' -> 'result' ->> 'cutter')::integer = w;
    reeng := coalesce((m -> 'reenganche' ->> w)::boolean, false);
    pts := 10 * elig
           + case when elig > 0 and is_ch then 10 else 0 end
           + case when elig > 0 and not reeng then 5 else 0 end;
    insert into chinchon_results (room_id, user_id, won, chinchon, players, rivals, points)
    values (new.id, wuid, true, is_ch, n, array_remove(humans, wuid), pts)
    on conflict (room_id, user_id) do nothing;
  end if;

  foreach r in array humans loop
    continue when r = wuid;
    insert into chinchon_results (room_id, user_id, won, abandoned, players, rivals, points)
    values (new.id, r, false, not (r = any (present)), n, array_remove(humans, r),
            case when r = any (present) then 1 else 0 end)
    on conflict (room_id, user_id) do nothing;
  end loop;
  return new;
end;
$$;

revoke execute on function public.chinchon_record_result() from public, anon, authenticated;

drop trigger if exists chinchon_rooms_result on public.chinchon_rooms;
create trigger chinchon_rooms_result
  after insert or update of status on public.chinchon_rooms
  for each row execute function public.chinchon_record_result();

-- Ranking: p_scope 'global' | 'friends', p_period 'month' | 'all'.
-- Devuelve los primeros lim y, aparte, la fila de quien consulta aunque esté más abajo.
create or replace function public.chinchon_ranking(p_scope text default 'global', p_period text default 'month', lim integer default 50)
returns table (pos bigint, user_id uuid, username text, first_name text, last_name text, avatar_url text,
               points bigint, wins bigint, played bigint)
language sql
stable
security definer
set search_path = public
as $$
  with me as (select auth.uid() as id),
  friends as (
    select case when f.requester = me.id then f.addressee else f.requester end as id
    from friendships f, me
    where f.status = 'accepted' and me.id in (f.requester, f.addressee)
    union select id from me
  ),
  agg as (
    select c.user_id, sum(c.points)::bigint as points,
           count(*) filter (where c.won)::bigint as wins, count(*)::bigint as played
    from chinchon_results c
    where p_period = 'all'
       or c.created_at >= date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires'
    group by c.user_id
  ),
  base as (
    select p.id, p.username, p.first_name, p.last_name, p.avatar_url,
           coalesce(a.points, 0) as points, coalesce(a.wins, 0) as wins, coalesce(a.played, 0) as played
    from profiles p
    left join agg a on a.user_id = p.id
    where (p_scope = 'friends' and p.id in (select id from friends))
       or (p_scope <> 'friends' and a.user_id is not null)
  ),
  ranked as (
    select rank() over (order by b.points desc, b.wins desc) as pos, b.*
    from base b
  )
  select r.pos, r.id, r.username, r.first_name, r.last_name, r.avatar_url, r.points, r.wins, r.played
  from ranked r
  where r.pos <= lim or r.id = (select id from me)
  order by r.pos, r.username;
$$;

revoke execute on function public.chinchon_ranking(text, text, integer) from public, anon;
grant execute on function public.chinchon_ranking(text, text, integer) to authenticated;

-- =====================================================================================
-- Mesas públicas, niveles y jugadores de la casa
-- =====================================================================================

-- Lista de mesas públicas (sin cartas): quién está sentado y cuántos puntos lleva.
-- La escribe solo el servidor del juego; la ve cualquiera con sesión.
create table if not exists public.chinchon_lobby (
  room_id uuid primary key references public.chinchon_rooms (id) on delete cascade,
  host_id uuid not null references public.profiles (id) on delete cascade,
  players integer not null check (players between 2 and 6),
  limit_pts integer not null default 100,
  status text not null,
  taken integer not null,
  hand_no integer not null default 0,
  seats jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists chinchon_lobby_updated on public.chinchon_lobby (updated_at desc);

alter table public.chinchon_lobby enable row level security;
drop policy if exists "ver mesas" on public.chinchon_lobby;
create policy "ver mesas" on public.chinchon_lobby for select to authenticated using (true);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chinchon_lobby'
  ) then
    alter publication supabase_realtime add table public.chinchon_lobby;
  end if;
end $$;

-- Jugadores de la casa del chinchón (los juega el servidor). Nadie los puede leer desde la app.
create table if not exists public.chinchon_bots (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.chinchon_bots enable row level security;
revoke all on public.chinchon_bots from anon, authenticated;

-- Historial con el que arrancan los de la casa (se suma a sus partidas reales en el ranking)
create table if not exists public.chinchon_stats_base (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  points integer not null default 0,
  wins integer not null default 0,
  played integer not null default 0
);
alter table public.chinchon_stats_base enable row level security;
revoke all on public.chinchon_stats_base from anon, authenticated;

-- Resultado de una partida: ahora también cuentan como abandono los que se levantaron
-- de una mesa pública (state.gone)
create or replace function public.chinchon_record_result()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  st jsonb := new.state;
  seats jsonb := st -> 'seats';
  m jsonb := st -> 'match';
  w integer;
  i integer;
  s jsonb;
  g text;
  humans uuid[] := '{}';
  present uuid[] := '{}';
  wuid uuid;
  r uuid;
  elig integer := 0;
  is_ch boolean;
  reeng boolean;
  pts integer;
  n integer := coalesce((st ->> 'players')::integer, 2);
  day_start timestamptz := date_trunc('day', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires';
begin
  if new.status <> 'finished' or (tg_op = 'UPDATE' and old.status = 'finished') then return new; end if;
  if m is null or jsonb_typeof(m -> 'winner') is distinct from 'number' then return new; end if;
  w := (m ->> 'winner')::integer;

  for i in 0 .. jsonb_array_length(seats) - 1 loop
    s := seats -> i;
    if s ->> 'type' = 'user' then
      present := present || (s ->> 'userId')::uuid;
      humans := humans || (s ->> 'userId')::uuid;
    elsif s ->> 'type' = 'cpu' and s ? 'leftBy' then
      humans := humans || (s ->> 'leftBy')::uuid;
    end if;
  end loop;
  if jsonb_typeof(st -> 'gone') = 'array' then
    for g in select jsonb_array_elements_text(st -> 'gone') loop
      humans := humans || g::uuid;
    end loop;
  end if;
  select coalesce(array_agg(distinct x), '{}') into humans from unnest(humans) x;
  -- Contra la compu sola no cuenta
  if coalesce(array_length(humans, 1), 0) < 2 then return new; end if;

  if seats -> w ->> 'type' = 'user' then wuid := (seats -> w ->> 'userId')::uuid; end if;

  if wuid is not null then
    foreach r in array humans loop
      continue when r = wuid;
      if (select count(*) from chinchon_results c
          where c.user_id = wuid and c.won and c.created_at >= day_start and r = any (c.rivals)) < 3 then
        elig := elig + 1;
      end if;
    end loop;
    is_ch := coalesce((m -> 'hand' -> 'result' ->> 'chinchon')::boolean, false)
             and (m -> 'hand' -> 'result' ->> 'cutter')::integer = w;
    reeng := coalesce((m -> 'reenganche' ->> w)::boolean, false);
    pts := 10 * elig
           + case when elig > 0 and is_ch then 10 else 0 end
           + case when elig > 0 and not reeng then 5 else 0 end;
    insert into chinchon_results (room_id, user_id, won, chinchon, players, rivals, points)
    values (new.id, wuid, true, is_ch, n, array_remove(humans, wuid), pts)
    on conflict (room_id, user_id) do nothing;
  end if;

  foreach r in array humans loop
    continue when r = wuid;
    insert into chinchon_results (room_id, user_id, won, abandoned, players, rivals, points)
    values (new.id, r, false, not (r = any (present)), n, array_remove(humans, r),
            case when r = any (present) then 1 else 0 end)
    on conflict (room_id, user_id) do nothing;
  end loop;
  return new;
end;
$$;

revoke execute on function public.chinchon_record_result() from public, anon, authenticated;

-- Ranking (ahora suma el historial de arranque de los de la casa)
create or replace function public.chinchon_ranking(p_scope text default 'global', p_period text default 'month', lim integer default 50)
returns table (pos bigint, user_id uuid, username text, first_name text, last_name text, avatar_url text,
               points bigint, wins bigint, played bigint)
language sql
stable
security definer
set search_path = public
as $$
  with me as (select auth.uid() as id),
  friends as (
    select case when f.requester = me.id then f.addressee else f.requester end as id
    from friendships f, me
    where f.status = 'accepted' and me.id in (f.requester, f.addressee)
    union select id from me
  ),
  rows as (
    select c.user_id, c.points, case when c.won then 1 else 0 end as wins, 1 as played
    from chinchon_results c
    where p_period = 'all'
       or c.created_at >= date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires'
    union all
    select b.user_id, b.points, b.wins, b.played from chinchon_stats_base b where p_period = 'all'
  ),
  agg as (
    select x.user_id, sum(x.points)::bigint as points, sum(x.wins)::bigint as wins, sum(x.played)::bigint as played
    from rows x group by x.user_id
  ),
  base as (
    select p.id, p.username, p.first_name, p.last_name, p.avatar_url,
           coalesce(a.points, 0) as points, coalesce(a.wins, 0) as wins, coalesce(a.played, 0) as played
    from profiles p
    left join agg a on a.user_id = p.id
    where (p_scope = 'friends' and p.id in (select id from friends))
       or (p_scope <> 'friends' and a.user_id is not null)
  ),
  ranked as (
    select rank() over (order by b.points desc, b.wins desc) as pos, b.*
    from base b
  )
  select r.pos, r.id, r.username, r.first_name, r.last_name, r.avatar_url, r.points, r.wins, r.played
  from ranked r
  where r.pos <= lim or r.id = (select id from me)
  order by r.pos, r.username;
$$;

revoke execute on function public.chinchon_ranking(text, text, integer) from public, anon;
grant execute on function public.chinchon_ranking(text, text, integer) to authenticated;

-- Puntos históricos de varios jugadores (para mostrar su nivel en las mesas)
create or replace function public.chinchon_points(p_ids uuid[])
returns table (user_id uuid, points bigint, wins bigint, played bigint)
language sql
stable
security definer
set search_path = public
as $$
  select x.user_id, sum(x.points)::bigint, sum(x.wins)::bigint, sum(x.played)::bigint
  from (
    select c.user_id, c.points, case when c.won then 1 else 0 end as wins, 1 as played
    from chinchon_results c where c.user_id = any (p_ids)
    union all
    select b.user_id, b.points, b.wins, b.played from chinchon_stats_base b where b.user_id = any (p_ids)
  ) x
  group by x.user_id;
$$;

revoke execute on function public.chinchon_points(uuid[]) from public, anon;
grant execute on function public.chinchon_points(uuid[]) to authenticated, service_role;

-- Los 50 jugadores de la casa están en supabase/bots_seed.sql
-- Turno de la casa cada 30 segundos (usa la misma clave que el del Truco):
-- select cron.schedule('chinchon-casa', '30 seconds', $cron$
--   select net.http_post(
--     url := 'https://piuqvrtqooqppcurueid.supabase.co/functions/v1/chinchon',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'Authorization', 'Bearer <CLAVE_PUBLICA>',
--       'apikey', '<CLAVE_PUBLICA>',
--       'x-region', 'us-west-2',
--       'x-cron-key', (select value from public.truco_config where key = 'cron_key')
--     ),
--     body := '{"op":"bots_tick"}'::jsonb,
--     timeout_milliseconds := 20000
--   );
-- $cron$);

-- ================= Perfiles y configuración (como el Trucazo) =================
-- Biografía, redes y privacidad propias del Chinchonazo (como sudoku_* y truco_*)
alter table public.profiles add column if not exists chinchon_bio text;
alter table public.profiles add column if not exists chinchon_links jsonb not null default '{}'::jsonb;
alter table public.profiles add column if not exists chinchon_private boolean not null default false;

-- Reportes de errores: van a la tabla del Trucazo, marcados como del Chinchonazo
alter table public.truco_reports drop constraint if exists truco_reports_game_check;
alter table public.truco_reports add constraint truco_reports_game_check check (game = any (array['truco'::text, 'sudokazo'::text, 'chinchonazo'::text]));

-- Ficha de un jugador: puntos y puesto (siempre); ganadas, jugadas, racha y país solo si el perfil
-- no es privado, o si es amigo o soy yo. streak > 0 = ganando seguidas, < 0 = perdiendo seguidas.
create or replace function public.chinchon_card(p_user uuid)
returns table (points bigint, wins bigint, played bigint, streak integer, pos bigint, country text, private boolean)
language sql stable security definer set search_path = public as $$
  with rows as (
    select c.user_id, c.points, case when c.won then 1 else 0 end as wins, 1 as played from chinchon_results c
    union all
    select b.user_id, b.points, b.wins, b.played from chinchon_stats_base b
  ),
  agg as (
    select x.user_id, sum(x.points)::bigint as points, sum(x.wins)::bigint as wins, sum(x.played)::bigint as played
    from rows x group by x.user_id
  ),
  mine as (select coalesce((select a.points from agg a where a.user_id = p_user), 0) as points,
                  coalesce((select a.wins from agg a where a.user_id = p_user), 0) as wins,
                  coalesce((select a.played from agg a where a.user_id = p_user), 0) as played),
  recent as (
    select c.won, row_number() over (order by c.created_at desc) as n
    from chinchon_results c where c.user_id = p_user
  ),
  first_change as (
    select min(r.n) as n from recent r where r.won is distinct from (select won from recent where n = 1)
  ),
  st as (
    select case
      when not exists (select 1 from recent) then 0
      else (coalesce((select n from first_change), (select count(*) + 1 from recent)) - 1)::int
           * case when (select won from recent where n = 1) then 1 else -1 end
    end as streak
  ),
  pr as (select p.country, coalesce(p.chinchon_private, false) as private from profiles p where p.id = p_user),
  ok as (select (p_user = auth.uid() or not (select private from pr) or truco_are_friends(auth.uid(), p_user)) as ok)
  select m.points,
         case when ok.ok then m.wins end,
         case when ok.ok then m.played end,
         case when ok.ok then st.streak end,
         case when m.played > 0 then (select count(*) + 1 from agg a where a.points > m.points) end,
         case when ok.ok then (select country from pr) end,
         (select private from pr)
  from mine m, st, ok;
$$;
revoke execute on function public.chinchon_card(uuid) from public, anon;
grant execute on function public.chinchon_card(uuid) to authenticated;
-- ================= Chincoins: las monedas del Chinchonazo =================
-- Igual que las trucoins: todo lo calcula la base; la app solo avisa que ganó.
-- Contra la máquina: al ganar, según el límite (100: 5, 75: 4, 50: 3, 25: 2) + 1 por cada rival de más.
--   Tope de 50 por día y nada si dos premios caen en menos de 60 segundos.
-- Online (solo mesas públicas, al terminar): ganar 12 (+2 por cada rival de más de uno), terminar perdiendo 3,
--   abandonar 0. Sin tope. Los jugadores de la casa no cobran.
create table if not exists public.chinchon_wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  balance integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.chinchon_wallets enable row level security;
drop policy if exists "ver mi billetera" on public.chinchon_wallets;
create policy "ver mi billetera" on public.chinchon_wallets for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.chinchon_wallets from anon, authenticated;

create table if not exists public.chinchon_coin_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount integer not null,
  base integer,
  reason text not null,
  ref text,
  capped boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists chinchon_coin_log_user on public.chinchon_coin_log (user_id, created_at desc);
create unique index if not exists chinchon_coin_log_online on public.chinchon_coin_log (user_id, ref) where reason in ('online', 'online-perdida');
alter table public.chinchon_coin_log enable row level security;
drop policy if exists "ver mis movimientos" on public.chinchon_coin_log;
create policy "ver mis movimientos" on public.chinchon_coin_log for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.chinchon_coin_log from anon, authenticated;

-- Acredita (con tope diario opcional) y devuelve cuánto sumó y el saldo
create or replace function public.chinchon_credit(p_user uuid, p_base integer, p_reason text, p_ref text, p_cap integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  used integer := 0;
  amount integer := p_base;
begin
  if p_cap is not null then
    select coalesce(sum(l.base), 0) into used from chinchon_coin_log l
    where l.user_id = p_user and l.reason = p_reason and l.amount > 0
      and (l.created_at at time zone 'America/Argentina/Buenos_Aires')::date = today;
    amount := greatest(0, least(amount, p_cap - used));
  end if;
  if amount > 0 then
    insert into chinchon_coin_log (user_id, amount, base, reason, ref, capped) values (p_user, amount, amount, p_reason, p_ref, p_cap is not null);
    insert into chinchon_wallets (user_id, balance) values (p_user, amount)
    on conflict (user_id) do update set balance = chinchon_wallets.balance + excluded.balance, updated_at = now();
  end if;
  return jsonb_build_object(
    'amount', amount,
    'mult', 1,
    'left_today', case when p_cap is not null then greatest(0, p_cap - used - amount) end,
    'balance', coalesce((select w.balance from chinchon_wallets w where w.user_id = p_user), 0)
  );
end;
$$;
revoke all on function public.chinchon_credit(uuid, integer, text, text, integer) from public, anon, authenticated;

-- Ganaste contra la máquina
create or replace function public.chinchon_award(p_players integer, p_limit integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  base integer;
  res jsonb;
begin
  if uid is null then raise exception 'Tenés que iniciar sesión'; end if;
  if exists (select 1 from chinchon_coin_log l where l.user_id = uid and l.amount > 0 and l.reason = 'libre'
             and l.created_at > now() - interval '60 seconds') then
    return jsonb_build_object('amount', 0, 'reason', 'muy-rapido', 'balance', coalesce((select w.balance from chinchon_wallets w where w.user_id = uid), 0));
  end if;
  base := case p_limit when 100 then 5 when 75 then 4 when 50 then 3 when 25 then 2 else 0 end
          + greatest(0, least(coalesce(p_players, 2), 6) - 2);
  res := chinchon_credit(uid, base, 'libre', p_players || 'x' || p_limit, 50);
  return res || jsonb_build_object('reason', case when (res ->> 'amount')::int = 0 and base > 0 then 'tope' else 'libre' end);
end;
$$;
revoke all on function public.chinchon_award(integer, integer) from public, anon;
grant execute on function public.chinchon_award(integer, integer) to authenticated;

-- Al terminar una mesa: resultado para el ranking (como antes) y, si es pública, chincoins
create or replace function public.chinchon_record_result()
returns trigger language plpgsql security definer set search_path = public as $function$
declare
  st jsonb := new.state;
  seats jsonb := st -> 'seats';
  m jsonb := st -> 'match';
  w integer;
  i integer;
  s jsonb;
  g text;
  humans uuid[] := '{}';
  present uuid[] := '{}';
  wuid uuid;
  r uuid;
  elig integer := 0;
  is_ch boolean;
  reeng boolean;
  pts integer;
  n integer := coalesce((st ->> 'players')::integer, 2);
  rivals integer;
  pub boolean := coalesce(st ->> 'visibility', 'private') = 'public';
  day_start timestamptz := date_trunc('day', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires';
begin
  if new.status <> 'finished' or (tg_op = 'UPDATE' and old.status = 'finished') then return new; end if;
  if m is null or jsonb_typeof(m -> 'winner') is distinct from 'number' then return new; end if;
  w := (m ->> 'winner')::integer;

  for i in 0 .. jsonb_array_length(seats) - 1 loop
    s := seats -> i;
    if s ->> 'type' = 'user' then
      present := present || (s ->> 'userId')::uuid;
      humans := humans || (s ->> 'userId')::uuid;
    elsif s ->> 'type' = 'cpu' and s ? 'leftBy' then
      humans := humans || (s ->> 'leftBy')::uuid;
    end if;
  end loop;
  if jsonb_typeof(st -> 'gone') = 'array' then
    for g in select jsonb_array_elements_text(st -> 'gone') loop
      humans := humans || g::uuid;
    end loop;
  end if;
  select coalesce(array_agg(distinct x), '{}') into humans from unnest(humans) x;
  if coalesce(array_length(humans, 1), 0) < 2 then return new; end if;
  rivals := array_length(humans, 1) - 1;

  if seats -> w ->> 'type' = 'user' then wuid := (seats -> w ->> 'userId')::uuid; end if;

  if wuid is not null then
    foreach r in array humans loop
      continue when r = wuid;
      if (select count(*) from chinchon_results c
          where c.user_id = wuid and c.won and c.created_at >= day_start and r = any (c.rivals)) < 3 then
        elig := elig + 1;
      end if;
    end loop;
    is_ch := coalesce((m -> 'hand' -> 'result' ->> 'chinchon')::boolean, false)
             and (m -> 'hand' -> 'result' ->> 'cutter')::integer = w;
    reeng := coalesce((m -> 'reenganche' ->> w)::boolean, false);
    pts := 10 * elig
           + case when elig > 0 and is_ch then 10 else 0 end
           + case when elig > 0 and not reeng then 5 else 0 end;
    insert into chinchon_results (room_id, user_id, won, chinchon, players, rivals, points)
    values (new.id, wuid, true, is_ch, n, array_remove(humans, wuid), pts)
    on conflict (room_id, user_id) do nothing;
  end if;

  foreach r in array humans loop
    continue when r = wuid;
    insert into chinchon_results (room_id, user_id, won, abandoned, players, rivals, points)
    values (new.id, r, false, not (r = any (present)), n, array_remove(humans, r),
            case when r = any (present) then 1 else 0 end)
    on conflict (room_id, user_id) do nothing;
  end loop;

  -- Chincoins (solo mesas públicas; los de la casa no cobran; una sola vez por mesa)
  if pub then
    foreach r in array humans loop
      continue when exists (select 1 from chinchon_bots b where b.user_id = r);
      continue when exists (select 1 from chinchon_coin_log l where l.user_id = r and l.ref = new.id::text and l.reason in ('online', 'online-perdida'));
      if r = wuid then
        perform chinchon_credit(r, 12 + 2 * greatest(0, rivals - 1), 'online', new.id::text, null);
      elsif r = any (present) then
        perform chinchon_credit(r, 3, 'online-perdida', new.id::text, null);
      end if;
    end loop;
  end if;
  return new;
end;
$function$;
revoke execute on function public.chinchon_record_result() from public, anon, authenticated;
-- ================= Colección y tienda (como en el Trucazo) =================
-- Lo que elige cada uno (baraja y mesa) vive en profiles.chinchon_collection; lo que compró, en chinchon_items.
alter table public.profiles add column if not exists chinchon_collection jsonb;

create table if not exists public.chinchon_items (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  item_id text not null,
  source text not null default 'tienda',
  created_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);
alter table public.chinchon_items enable row level security;
drop policy if exists "ver mis items" on public.chinchon_items;
create policy "ver mis items" on public.chinchon_items for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.chinchon_items from anon, authenticated;

create table if not exists public.chinchon_shop (
  kind text not null,
  item_id text not null,
  price integer not null check (price > 0),
  sale_price integer check (sale_price is null or sale_price > 0),
  active boolean not null default true,
  primary key (kind, item_id)
);
alter table public.chinchon_shop enable row level security;
drop policy if exists "ver la tienda" on public.chinchon_shop;
create policy "ver la tienda" on public.chinchon_shop for select to authenticated using (active);
revoke insert, update, delete on public.chinchon_shop from anon, authenticated;

-- Mismos precios que en el Trucazo
insert into public.chinchon_shop (kind, item_id, price) values
  ('decks', 'neon', 1000), ('decks', 'deco', 1000), ('decks', 'fileteado', 1000), ('decks', 'celeste', 1000), ('decks', 'gaucho', 1000),
  ('mesas', 'bodegon', 400), ('mesas', 'poker', 400), ('mesas', 'campo', 400), ('mesas', 'cafe', 400),
  ('mesas', 'tango', 600), ('mesas', 'parrilla', 600)
on conflict (kind, item_id) do nothing;

-- Comprar con chincoins
create or replace function public.chinchon_buy(p_kind text, p_item text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cost integer;
  bal integer;
begin
  if uid is null then raise exception 'Tenés que iniciar sesión'; end if;
  select coalesce(s.sale_price, s.price) into cost from chinchon_shop s where s.kind = p_kind and s.item_id = p_item and s.active;
  if cost is null then raise exception 'Ese ítem no está a la venta'; end if;
  perform 1 from chinchon_wallets w where w.user_id = uid for update;
  if exists (select 1 from chinchon_items i where i.user_id = uid and i.kind = p_kind and i.item_id = p_item) then
    raise exception 'Ya lo tenés en tu colección';
  end if;
  update chinchon_wallets w set balance = w.balance - cost, updated_at = now()
  where w.user_id = uid and w.balance >= cost
  returning w.balance into bal;
  if bal is null then raise exception 'No te alcanzan las chincoins'; end if;
  insert into chinchon_items (user_id, kind, item_id, source) values (uid, p_kind, p_item, 'tienda');
  insert into chinchon_coin_log (user_id, amount, base, reason, ref, capped) values (uid, -cost, -cost, 'compra', p_kind || ':' || p_item, false);
  return jsonb_build_object('balance', bal, 'paid', cost);
end;
$$;
revoke all on function public.chinchon_buy(text, text) from public, anon;
grant execute on function public.chinchon_buy(text, text) to authenticated;

-- Solo se puede elegir lo que es tuyo (lo de regalo, la de Navidad mientras dure, o lo comprado)
create or replace function public.chinchon_collection_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v text;
begin
  if uid is null or uid <> new.id then return new; end if;
  if new.chinchon_collection is not distinct from old.chinchon_collection then return new; end if;
  v := new.chinchon_collection ->> 'decks';
  if v is distinct from (old.chinchon_collection ->> 'decks') and coalesce(v, 'random') not in ('random', 'clasica')
     and not (v = 'navidad' and now() < '2027-01-09T03:00:00Z'::timestamptz)
     and not exists (select 1 from chinchon_items i where i.user_id = uid and i.kind = 'decks' and i.item_id = v) then
    raise exception 'Esa baraja no es tuya: se compra en la tienda';
  end if;
  v := new.chinchon_collection ->> 'mesas';
  if v is distinct from (old.chinchon_collection ->> 'mesas') and coalesce(v, 'random') not in ('random', 'clasica', 'bar')
     and not exists (select 1 from chinchon_items i where i.user_id = uid and i.kind = 'mesas' and i.item_id = v) then
    raise exception 'Esa mesa no es tuya: se compra en la tienda';
  end if;
  return new;
end;
$$;
drop trigger if exists chinchon_collection_guard on public.profiles;
create trigger chinchon_collection_guard before update of chinchon_collection on public.profiles
  for each row execute function public.chinchon_collection_guard();
