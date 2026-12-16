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
drop policy if exists "Users read own reaction" on public.review_reactions;
create policy "Users read own reaction"
  on public.review_reactions for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users insert own reaction" on public.review_reactions;
create policy "Users insert own reaction"
  on public.review_reactions for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.ratings r
      where r.id = rating_id
        and (r.is_visible = true or r.user_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "Users update own reaction" on public.review_reactions;
create policy "Users update own reaction"
  on public.review_reactions for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.ratings r
      where r.id = rating_id
        and (r.is_visible = true or r.user_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "Users delete own reaction" on public.review_reactions;
create policy "Users delete own reaction"
  on public.review_reactions for delete
  using (auth.uid() = user_id);

revoke select on table public.review_reactions from anon;
grant select on table public.review_reactions to authenticated;
grant insert, update, delete on table public.review_reactions to authenticated;
grant all on table public.review_reactions to service_role;

-- Totals only. No user id. Hidden reviews are excluded.
create or replace view public.review_reaction_counts as
select
  rr.rating_id,
  count(*) filter (where rr.reaction = 'like')::int as likes,
  count(*) filter (where rr.reaction = 'dislike')::int as dislikes
from public.review_reactions rr
join public.ratings r on r.id = rr.rating_id
where r.is_visible = true
group by rr.rating_id;

alter view public.review_reaction_counts set (security_invoker = off);

grant select on table public.review_reaction_counts to anon, authenticated, service_role;
