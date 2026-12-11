-- Los 50 jugadores de la casa del Trucazo (truco_bots) también juegan al chinchón.
-- Arrancan con un historial de chinchón (se suma a sus partidas reales en el ranking),
-- y un trabajo programado le pide al servidor que los haga jugar cada 30 segundos.
begin;

insert into public.chinchon_bots (user_id)
select user_id from public.truco_bots
on conflict (user_id) do nothing;

with t as (
  select user_id, row_number() over (order by user_id) as n from public.truco_bots
), s(n, points, wins, played) as (values
(1, 100, 4, 9),
(2, 11, 1, 3),
(3, 61, 2, 5),
(4, 1447, 46, 87),
(5, 283, 7, 20),
(6, 2269, 95, 200),
(7, 2231, 84, 161),
(8, 3378, 121, 257),
(9, 1071, 34, 70),
(10, 18, 2, 5),
(11, 15, 3, 6),
(12, 2575, 91, 200),
(13, 2458, 58, 166),
(14, 3529, 120, 233),
(15, 22, 1, 3),
(16, 993, 25, 72),
(17, 1644, 65, 128),
(18, 2572, 88, 214),
(19, 2771, 71, 207),
(20, 1885, 45, 124),
(21, 542, 20, 36),
(22, 1198, 64, 113),
(23, 1616, 47, 101),
(24, 2755, 80, 180),
(25, 2290, 81, 143),
(26, 3, 1, 4),
(27, 1615, 79, 139),
(28, 1971, 75, 136),
(29, 1068, 25, 69),
(30, 1096, 45, 88),
(31, 2290, 67, 159),
(32, 384, 13, 36),
(33, 2675, 77, 170),
(34, 103, 3, 8),
(35, 800, 21, 49),
(36, 1696, 63, 119),
(37, 1722, 41, 106),
(38, 394, 10, 24),
(39, 202, 5, 15),
(40, 315, 12, 29),
(41, 2050, 45, 133),
(42, 3302, 161, 283),
(43, 637, 19, 45),
(44, 766, 18, 51),
(45, 547, 24, 48),
(46, 675, 33, 58),
(47, 151, 10, 18),
(48, 1791, 90, 157),
(49, 2233, 71, 182),
(50, 2772, 103, 211)
)
insert into public.chinchon_stats_base (user_id, points, wins, played)
select t.user_id, s.points, s.wins, s.played from t join s using (n)
on conflict (user_id) do nothing;

commit;

-- Turno de la casa del chinchón cada 30 segundos (misma clave que el del Truco)
select cron.schedule('chinchon-casa', '30 seconds', $cron$
  select net.http_post(
    url := 'https://piuqvrtqooqppcurueid.supabase.co/functions/v1/chinchon',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer sb_publishable_pGTOCLWitz928WEb9lTfIQ_44rVgLTh',
      'apikey', 'sb_publishable_pGTOCLWitz928WEb9lTfIQ_44rVgLTh',
      'x-region', 'us-west-2',
      'x-cron-key', (select value from public.truco_config where key = 'cron_key')
    ),
    body := '{"op":"bots_tick"}'::jsonb,
    timeout_milliseconds := 20000
  );
$cron$);
