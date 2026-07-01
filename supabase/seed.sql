insert into episodes (
  season,
  episode,
  episode_code,
  title_en,
  title_zh,
  video_object_key,
  duration_seconds
) values (
  1,
  1,
  'S01E01',
  'Pilot',
  '试播集',
  'videos/s01e01.mp4',
  1378
)
on conflict (episode_code) do nothing;

insert into subtitle_lines (
  episode_id,
  line_index,
  start_time,
  end_time,
  text_en,
  text_zh
)
select
  e.id,
  1,
  1313.2,
  1316.8,
  'Any ideas, Raj?',
  '你觉得呢，拉杰？'
from episodes e
where e.episode_code = 'S01E01'
and not exists (
  select 1
  from subtitle_lines s
  where s.episode_id = e.id and s.line_index = 1
);

insert into subtitle_lines (
  episode_id,
  line_index,
  start_time,
  end_time,
  text_en,
  text_zh
)
select
  e.id,
  2,
  900.4,
  903.7,
  'Bazinga.',
  'Bazinga。'
from episodes e
where e.episode_code = 'S01E01'
and not exists (
  select 1
  from subtitle_lines s
  where s.episode_id = e.id and s.line_index = 2
);
