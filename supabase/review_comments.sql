-- Run this fourth, after ratings.sql.
-- Table: public.review_comments

create table if not exists public.review_comments (
  id uuid primary key default gen_random_uuid(),
  rating_id uuid not null references public.ratings (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists review_comments_rating_idx
  on public.review_comments (rating_id, created_at);

alter table public.review_comments enable row level security;

drop policy if exists "Comments are public" on public.review_comments;
create policy "Comments are public"
  on public.review_comments for select
  using (true);

drop policy if exists "Users insert own comment" on public.review_comments;
create policy "Users insert own comment"
  on public.review_comments for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own comment" on public.review_comments;
create policy "Users delete own comment"
  on public.review_comments for delete
  using (auth.uid() = user_id or public.is_admin());

grant select on table public.review_comments to anon, authenticated;
grant insert, delete on table public.review_comments to authenticated;
grant all on table public.review_comments to service_role;
