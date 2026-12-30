-- ¿Quién será campeón?: LaLiga, Premier y Champions 2026/27 se pueden elegir otra vez (30 dic 2026, pedido de Eduard).
-- Cerraron el 30 oct. Quien no eligió puede hacerlo hasta el 18 ene 2027, 23:59 de Toronto: la Champions vuelve el 19.
-- Lo ya elegido no se toca (una elección por cuenta y liga) y los puntos de cada club son los mismos.
-- La NFL no se reabre: para sus playoffs está el cuadro.
update public.ae_take_questions
   set closes_at = '2027-01-19T04:59:00Z'
 where period = 'season' and season = '2026/27' and competition in ('laliga', 'premier', 'champions')
   and status = 'open' and correct_option_id is null;

-- Volver atrás: update public.ae_take_questions set closes_at = '2026-10-30T23:59:00Z' where (las mismas condiciones);
