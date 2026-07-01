create extension if not exists pg_trgm;

create table if not exists episodes (
  id uuid primary key default gen_random_uuid(),
  season integer not null,
  episode integer not null,
  episode_code text not null unique,
  title_en text not null,
  title_zh text,
  video_object_key text,
  duration_seconds numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (season, episode)
);

create table if not exists subtitle_lines (
  id uuid primary key default gen_random_uuid(),
  episode_id uuid not null references episodes(id) on delete cascade,
  line_index integer not null,
  start_time numeric not null,
  end_time numeric not null,
  text_en text not null,
  text_zh text,
  search_text text generated always as (
    trim(
      coalesce(text_en, '') || ' ' || coalesce(text_zh, '')
    )
  ) stored,
  created_at timestamptz not null default now(),
  unique (episode_id, line_index)
);

create table if not exists share_assets (
  id uuid primary key default gen_random_uuid(),
  line_id uuid not null references subtitle_lines(id) on delete cascade,
  share_token text not null,
  share_title text,
  created_at timestamptz not null default now()
);

create index if not exists subtitle_lines_search_trgm_idx
on subtitle_lines
using gin (search_text gin_trgm_ops);
