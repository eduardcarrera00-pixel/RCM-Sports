-- Limpieza pedida por el dueño (audit del 3 dic 2026): respaldos puntuales de oct–nov y una tabla vacía.
-- Aplicada en producción el 3 dic 2026 (versión 20261203220751). Ninguna función, vista ni tarea programada las usaba.
-- Sin CASCADE: si algo dependiera de ellas, la migración falla y no borra nada.
drop table if exists ae_private.bak20261020_fake_take_ids;
drop table if exists ae_private.bak20261020_free_take_votes;
drop table if exists ae_private.bak20261020_free_takes;
drop table if exists ae_private.bak20261020_notifications;
drop table if exists ae_private.bak20261020_take_replies;
drop table if exists ae_private.bak20261020_take_results;
drop table if exists cam_backup.admin_changes_20261113b;
drop table if exists cam_backup.admin_picks_backfill_20261113;
drop table if exists cam_backup.articles_20261118;
drop table if exists cam_backup.function_defs_20261113;
drop table if exists cam_backup.quiniela_games_20261112;
drop table if exists cam_backup.quiniela_picks_20261112;
drop table if exists public."CSV";
