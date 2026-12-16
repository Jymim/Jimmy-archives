-- Jimmy Archives: run ONCE in the Logbook Supabase project (SQL Editor). All tables start with ja_ so nothing in the Logbook is touched.
create table if not exists ja_topics (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  sort int not null default 0
);
create table if not exists ja_lectures (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid references ja_topics(id) on delete set null,
  title text not null,
  description text not null default '',
  published boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
-- kind: slides (Google Slides / Canva link or uploaded PDF), video (YouTube link), file (Google Drive link)
create table if not exists ja_items (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references ja_lectures(id) on delete cascade,
  kind text not null check (kind in ('slides', 'video', 'file')),
  title text not null,
  url text,
  path text, -- uploaded PDF inside the public bucket "ja-slides"
  sort int not null default 0
);
create index if not exists ja_items_lecture on ja_items (lecture_id, sort);
insert into storage.buckets (id, name, public) values ('ja-slides', 'ja-slides', true) on conflict (id) do nothing;

alter table ja_topics enable row level security;
alter table ja_lectures enable row level security;
alter table ja_items enable row level security;
-- Anyone (no login) can read published lectures. Only the server (service role, after an admin check) can write.
drop policy if exists "public read topics" on ja_topics;
create policy "public read topics" on ja_topics for select to anon, authenticated using (true);
drop policy if exists "public read lectures" on ja_lectures;
create policy "public read lectures" on ja_lectures for select to anon, authenticated using (published);
drop policy if exists "public read items" on ja_items;
create policy "public read items" on ja_items for select to anon, authenticated
  using (exists (select 1 from ja_lectures l where l.id = lecture_id and l.published));
grant select on ja_topics, ja_lectures, ja_items to anon, authenticated;
grant all on ja_topics, ja_lectures, ja_items to service_role;

-- ===== Part 2: live quiz =====
create table if not exists ja_quizzes (id uuid primary key default gen_random_uuid(), title text not null, created_at timestamptz not null default now());
create table if not exists ja_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references ja_quizzes(id) on delete cascade,
  text text not null, image_path text,
  choices jsonb not null, correct int not null check (correct between 0 and 3),
  seconds int not null default 20 check (seconds between 5 and 120), sort int not null default 0
);
create table if not exists ja_sessions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references ja_quizzes(id) on delete cascade,
  pin text not null unique,
  state text not null default 'lobby' check (state in ('lobby', 'question', 'reveal', 'ended')),
  q_index int not null default -1, q_total int not null default 0,
  q_started_at timestamptz, current jsonb, reveal jsonb,
  created_at timestamptz not null default now()
);
create table if not exists ja_players (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references ja_sessions(id) on delete cascade,
  nickname text not null, icon text not null default 'star', score int not null default 0
);
create index if not exists ja_players_session on ja_players (session_id);
create table if not exists ja_answers (
  player_id uuid not null references ja_players(id) on delete cascade,
  session_id uuid not null references ja_sessions(id) on delete cascade,
  q_index int not null, choice int not null, ms int not null, points int not null,
  primary key (player_id, q_index)
);
insert into storage.buckets (id, name, public) values ('ja-quiz', 'ja-quiz', true) on conflict (id) do nothing;
alter table ja_quizzes enable row level security; alter table ja_questions enable row level security;
alter table ja_sessions enable row level security; alter table ja_players enable row level security; alter table ja_answers enable row level security;
-- Questions (they hold the correct answer), players and answers are server-only. Players only watch the session row, which never contains the answer until reveal.
drop policy if exists "public read sessions" on ja_sessions;
create policy "public read sessions" on ja_sessions for select to anon, authenticated using (true);
grant select on ja_sessions to anon, authenticated;
grant all on ja_quizzes, ja_questions, ja_sessions, ja_players, ja_answers to service_role;

-- ===== Part 3: link a quiz / live game to a lecture (run once; safe to run again) =====
alter table ja_quizzes add column if not exists lecture_id uuid references ja_lectures(id) on delete set null;
alter table ja_sessions add column if not exists lecture_id uuid references ja_lectures(id) on delete set null;

-- ===== Part 4: who can open a lecture, quiz extras (run once; safe to run again) =====
-- visibility: private = admin only, public = everyone (no login), years = signed-in students of the chosen years (year comes from the Logbook profile)
alter table ja_lectures add column if not exists visibility text not null default 'private' check (visibility in ('private', 'public', 'years'));
alter table ja_lectures add column if not exists years int[] not null default '{}';
update ja_lectures set visibility = 'public' where published and visibility = 'private' and cardinality(years) = 0;
-- Only fully public lectures are readable straight from the browser; the app reads the others on the server after checking who is asking.
drop policy if exists "public read lectures" on ja_lectures;
create policy "public read lectures" on ja_lectures for select to anon, authenticated using (visibility = 'public');
drop policy if exists "public read items" on ja_items;
create policy "public read items" on ja_items for select to anon, authenticated
  using (exists (select 1 from ja_lectures l where l.id = lecture_id and l.visibility = 'public'));
-- quiz extras: default seconds per question, and a points multiplier per question (0 = not scored, 1 = normal, 2 = double)
alter table ja_quizzes add column if not exists default_seconds int not null default 20 check (default_seconds between 5 and 120);
alter table ja_questions add column if not exists points_mult int not null default 1 check (points_mult in (0, 1, 2));
