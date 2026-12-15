-- Run this third, after ratings.sql.
-- Table: public.review_reactions

create table if not exists public.review_reactions (
  rating_id uuid not null references public.ratings (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  reaction text not null check (reaction in ('like', 'dislike')),
  created_at timestamptz not null default now(),
  primary key (rating_id, user_id)
);

alter table public.review_reactions enable row level security;

drop policy if exists "Reactions are public" on public.review_reactions;
create policy "Reactions are public"
  on public.review_reactions for select
  using (true);

drop policy if exists "Users insert own reaction" on public.review_reactions;
create policy "Users insert own reaction"
  on public.review_reactions for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own reaction" on public.review_reactions;
create policy "Users update own reaction"
  on public.review_reactions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own reaction" on public.review_reactions;
create policy "Users delete own reaction"
  on public.review_reactions for delete
  using (auth.uid() = user_id);

grant select on table public.review_reactions to anon, authenticated;
grant insert, update, delete on table public.review_reactions to authenticated;
grant all on table public.review_reactions to service_role;
