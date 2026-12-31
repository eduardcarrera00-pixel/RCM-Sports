-- Hashtags que la gente sigue, sin el de la marca (Eduard, 31 dic 2026: «que los hashtags
-- lleguen mejor a la gente, quita CAM Sports e intenta poner algo que atraiga a gente»).
-- Cinco como mucho: es el tope de Instagram y TikTok. X no lleva hashtags.

create or replace function cam_social.hashtags(p_tabla text, p_deporte text default '')
returns text language sql immutable set search_path to '' as $$
  select case
    when p_tabla = 'nfl_rankings' then '#NFL #PowerRankings #NFLMexico #FutbolAmericano #Football'
    when p_tabla = 'champions_rankings' then '#ChampionsLeague #UCL #PowerRankings #Futbol #Football'
    when p_tabla like 'ae_editorial_weekly_pick%' then '#Pronosticos #Picks'
    when p_deporte = 'NFL' then '#NFL #NFLMexico #FutbolAmericano #Football'
    when p_deporte = 'Fútbol' then '#Futbol #Football #Soccer'
    when p_deporte = 'Fútbol Americano Colegial' then '#CollegeFootball #CFB #NCAA #FutbolAmericano'
    when p_deporte = 'Básquetbol' then '#NBA #Basquetbol #Basketball'
    when p_deporte = 'Tenis' then '#Tenis #Tennis'
    when p_deporte = 'Ciclismo' then '#Ciclismo #Cycling'
    when p_deporte = 'Picks' then '#Pronosticos #Picks'
    else '#Deportes' end
$$;
revoke all on function cam_social.hashtags(text, text) from public, anon, authenticated;

-- Las dos funciones que ponían «#CAMSports» fijo: se cambia solo ese trozo.
do $mig$
declare f record; def text; viejo constant text := $v$E'\n#CAMSports'$v$;
begin
  for f in select * from (values
      ('cam_social.capture()'::regprocedure, $v$E'\n'||cam_social.hashtags(tg_table_name,r->>'category')$v$),
      ('public.cam_resolve_weekly_pick(uuid,text)'::regprocedure, $v$E'\n'||cam_social.hashtags('ae_editorial_weekly_picks')$v$)) t(fn, nuevo)
  loop
    def := pg_get_functiondef(f.fn);
    if (length(def) - length(replace(def, viejo, ''))) / length(viejo) <> 1 then
      raise exception 'No encontré el hashtag en %', f.fn;
    end if;
    execute replace(def, viejo, f.nuevo);
  end loop;
end $mig$;

-- Los mensajes promocionales (en pausa desde el 28 oct): listos para cuando se reanuden.
alter table cam_social.promos alter column hashtags set default '#Futbol #NFL #LigaMX #Football';
update cam_social.promos p set hashtags = case
    when p.id = 'rankings-nfl' then '#NFL #PowerRankings #NFLMexico #FutbolAmericano #Football'
    when p.id = 'rankings-champions' then '#ChampionsLeague #UCL #PowerRankings #Futbol #Football'
    when p.id = 'rankings-porque' then '#PowerRankings #NFL #ChampionsLeague #Futbol #FutbolAmericano'
    when p.theme = 'campeon' then '#LaLiga #PremierLeague #ChampionsLeague #LigaMX #NFL'
    when p.theme = 'picks' then '#Pronosticos #Futbol #NFL #LigaMX #ChampionsLeague'
    when p.theme in ('takes', 'opiniones') then '#Futbol #NFL #LigaMX #ChampionsLeague #DebateDeportivo'
    when p.theme = 'noticias' then '#Futbol #NFL #LigaMX #ChampionsLeague #NoticiasDeportivas'
    else '#Futbol #NFL #LigaMX #ChampionsLeague #Football' end
where p.hashtags ~* '#CAMSports';
