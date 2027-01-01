create trigger cam_nfl_settle after update of status, home_score, away_score, winner_id on public.cam_nfl_games for each row execute function public.cam_nfl_settlement_trigger();
create trigger cam_football_settle after update of status, home_score, away_score, outcome on public.cam_football_games for each row execute function public.cam_football_settlement_trigger();
