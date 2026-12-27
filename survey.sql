-- New table for the revised survey. The first edition remains independent.
begin;
create table public.survey_responses_v2 (
  nickname text not null check (char_length(nickname) between 1 and 60 and nickname ~ '[^[:space:]　]'),
  is_test boolean generated always as (lower(btrim(nickname)) = 'test') stored,
  submitted_at timestamptz not null default now(),
  language text not null check (language in ('zh', 'en')),
  q1_play_mode text not null check (q1_play_mode in ('vs_computer', 'both_sides', 'two_people', 'changed_mode', 'other')),
  q1_with_player text not null check (q1_with_player in ('yes', 'no')),
  q1_progress text not null check (q1_progress in ('finished', 'stopped')),
  q1_swapped text not null check (q1_swapped in ('yes', 'no')),
  q2_moment text not null check (q2_moment in ('scenario', 'comparison', 'money', 'swap', 'gameplay', 'notes', 'discussion', 'other')),
  q2_reaction text check (char_length(q2_reaction) <= 5000 and q2_reaction ~ '[^[:space:]　]'),
  q2_other text check (char_length(q2_other) <= 5000 and q2_other ~ '[^[:space:]　]'),
  q3_game_meaning text not null check (char_length(q3_game_meaning) <= 5000 and q3_game_meaning ~ '[^[:space:]　]'),
  q4_influences text[] not null check (
    cardinality(q4_influences) between 1 and 9 and array_ndims(q4_influences) = 1 and
    q4_influences <@ array['scenarios', 'differences', 'balances', 'chance', 'swap', 'notes', 'outcome', 'discussion', 'other']
  ),
  q4_other text check (char_length(q4_other) <= 5000 and q4_other ~ '[^[:space:]　]'),
  q4_swap_rule text check (char_length(q4_swap_rule) <= 5000 and q4_swap_rule ~ '[^[:space:]　]'),
  q4_read_notes text not null check (q4_read_notes in ('yes', 'no')),
  q5_views text[] not null check (
    cardinality(q5_views) between 1 and 6 and array_ndims(q5_views) = 1 and
    q5_views <@ array['familiar', 'plausible', 'larger', 'smaller', 'mismatch', 'other']
  ),
  q5_other text check (char_length(q5_other) <= 5000 and q5_other ~ '[^[:space:]　]'),
  q6_shift text not null check (q6_shift in ('noticed', 'reconsidered', 'reinforced', 'unchanged', 'undecided', 'other')),
  q6_comment text check (char_length(q6_comment) <= 5000 and q6_comment ~ '[^[:space:]　]'),
  q7_change text check (char_length(q7_change) <= 5000 and q7_change ~ '[^[:space:]　]'),
  id uuid primary key,
  check (case when q1_play_mode = 'two_people' then q1_with_player = 'yes'
              when q1_play_mode in ('vs_computer', 'both_sides') then q1_with_player = 'no'
              else true end),
  check (q1_with_player = 'yes' or (q2_moment <> 'discussion' and 'discussion' <> all(q4_influences))),
  check (q1_swapped = 'yes' or (q2_moment <> 'swap' and 'swap' <> all(q4_influences) and q4_swap_rule is null)),
  check ((q2_moment = 'other') = (q2_other is not null)),
  check ((q2_moment <> 'other') = (q2_reaction is not null)),
  check (('other' = any(q4_influences)) = (q4_other is not null)),
  check (('other' = any(q5_views)) = (q5_other is not null)),
  check (q6_shift <> 'other' or q6_comment is not null)
);
alter table public.survey_responses_v2 enable row level security;
revoke all privileges on table public.survey_responses_v2 from public, anon, authenticated;
grant insert (
  id, language, nickname, q1_play_mode, q1_with_player, q1_progress, q1_swapped,
  q2_moment, q2_reaction, q2_other, q3_game_meaning, q4_influences, q4_other, q4_swap_rule,
  q4_read_notes, q5_views, q5_other, q6_shift, q6_comment, q7_change
) on table public.survey_responses_v2 to anon;
create policy "Submit revised playtest surveys" on public.survey_responses_v2
  for insert to anon with check (nickname is not null and q3_game_meaning is not null);
commit;
