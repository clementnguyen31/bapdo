-- Bapdo (lean bulk dashboard): schema + seed.
-- Run in the Supabase SQL editor, or with `supabase db push`.

create table if not exists daily_entries (
  date        date primary key,
  weight_kg   numeric(5, 2),
  kcal        numeric(6, 0),
  protein_g   numeric(6, 1),
  fat_g       numeric(6, 1),
  carbs_g     numeric(6, 1),
  steps       integer,
  updated_at  timestamptz not null default now()
);

create table if not exists settings (
  id                     smallint primary key default 1 check (id = 1), -- single row
  target_kcal            numeric(6, 0) not null default 2400,
  protein_g              numeric(6, 1) not null default 105,
  fat_g                  numeric(6, 1) not null default 80,
  carbs_g                numeric(6, 1) not null default 315,
  weekly_tolerance_kcal  numeric(6, 0) not null default 300
);

create table if not exists weekly_history (
  week_start     date primary key, -- Monday
  avg_weight_kg  numeric(5, 2) not null
);

-- The app talks to Supabase from the server only, with the secret key.
-- RLS without any policy blocks the public (anon / publishable) key entirely.
alter table daily_entries  enable row level security;
alter table settings       enable row level security;
alter table weekly_history enable row level security;

insert into settings (id) values (1) on conflict (id) do nothing;

insert into weekly_history (week_start, avg_weight_kg) values
  ('2026-08-24', 53.86),
  ('2026-08-31', 54.03),
  ('2026-09-07', 54.08),
  ('2026-09-14', 54.43),
  ('2026-09-21', 54.30),
  ('2026-09-28', 54.41),
  ('2026-10-12', 54.25),
  ('2026-10-19', 54.29),
  ('2026-10-26', 54.33),
  ('2026-11-02', 54.53),
  ('2026-11-09', 54.34)
on conflict (week_start) do update set avg_weight_kg = excluded.avg_weight_kg;
