-- Lo que falta en parties-stub.sql para probar 20261230010000_cam_top10_gente.sql en un PostgreSQL local.
create schema if not exists cam_rapida; create schema if not exists cam_redaccion;
create table cam_rapida.lecturas (parte text not null check (parte in ('inicio','deportes')), nombre text not null, consulta text not null, primary key (parte, nombre));
create table cam_redaccion.top10 (user_id uuid primary key, lista jsonb not null, updated_by uuid not null, updated_at timestamptz not null default now());
create table cam_redaccion.publicaciones (id uuid primary key default gen_random_uuid(), kind text not null default 'noticia', package jsonb not null default '{}'::jsonb, article_id uuid, created_at timestamptz not null default now(), undone_at timestamptz);
