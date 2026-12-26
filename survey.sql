-- Run once in the Cost of Pink project. A response has no player or device identifier.
begin;
create table public.survey_responses (
  id uuid primary key,
  submitted_at timestamptz not null default now(),
  language text not null check (language in ('zh', 'en')),
  q1_play_mode text not null check (q1_play_mode in ('vs_computer', 'both_sides', 'two_people', 'changed_mode')),
  q2_memorable text check (q2_memorable in ('yes', 'no', 'unsure', 'prefer_not_to_answer')),
  q2_reaction text check (char_length(q2_reaction) between 1 and 5000),
  q2_thoughts text check (char_length(q2_thoughts) between 1 and 5000),
  q3_game_meaning text check (char_length(q3_game_meaning) between 1 and 5000),
  q3_detail text check (char_length(q3_detail) between 1 and 5000),
  q3_read_notes text check (q3_read_notes in ('every_time', 'some', 'saw_not_read', 'never_saw', 'cannot_recall')),
  q4_gap text not null check (q4_gap in ('smaller', 'similar', 'larger', 'varies', 'no_experience', 'unsure')),
  q5_roles text check (char_length(q5_roles) between 1 and 5000),
  q5_after_swap text check (char_length(q5_after_swap) between 1 and 5000),
  q6_change text check (char_length(q6_change) between 1 and 5000),
  q7_familiarity text check (q7_familiarity in ('never_heard', 'heard_only', 'rough_idea', 'could_explain', 'cannot_recall')),
  q8_compared text check (q8_compared in ('yes', 'no', 'cannot_recall')),
  other_feedback text check (char_length(other_feedback) between 1 and 5000),
  constraint relevant_followup check (
    case
      when q2_memorable = 'yes' then q2_reaction is not null and q2_reaction ~ '[^[:space:]　]' and q2_thoughts is null
      when q2_memorable in ('no', 'unsure') then q2_reaction is null
      else q2_reaction is null and q2_thoughts is null
    end
  )
);
alter table public.survey_responses enable row level security;
revoke all privileges on table public.survey_responses from public, anon, authenticated;
grant insert (
  id, language, q1_play_mode, q2_memorable, q2_reaction, q2_thoughts,
  q3_game_meaning, q3_detail, q3_read_notes, q4_gap, q5_roles, q5_after_swap,
  q6_change, q7_familiarity, q8_compared, other_feedback
) on table public.survey_responses to anon;
create policy "Submit completed playtest surveys" on public.survey_responses
  for insert to anon with check (q1_play_mode is not null and q4_gap is not null);
commit;
