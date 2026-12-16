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
drop policy if exists "Comments follow review visibility" on public.review_comments;
create policy "Comments follow review visibility"
  on public.review_comments for select
  using (
    exists (
      select 1
      from public.ratings r
      where r.id = rating_id
        and (r.is_visible = true or r.user_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "Users insert own comment" on public.review_comments;
create policy "Users insert own comment"
  on public.review_comments for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.ratings r
      where r.id = rating_id
        and (r.is_visible = true or r.user_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "Users delete own comment" on public.review_comments;
create policy "Users delete own comment"
  on public.review_comments for delete
  using (auth.uid() = user_id or public.is_admin());

grant select on table public.review_comments to anon, authenticated;
grant insert, delete on table public.review_comments to authenticated;
grant all on table public.review_comments to service_role;

-- Reply names for visible reviews only. Email is not included.
create or replace view public.public_comments as
select
  c.id,
  c.rating_id,
  c.body,
  c.created_at,
  p.full_name,
  p.avatar_url
from public.review_comments c
join public.ratings r on r.id = c.rating_id
left join public.profiles p on p.id = c.user_id
where r.is_visible = true;

alter view public.public_comments set (security_invoker = off);

grant select on table public.public_comments to anon, authenticated, service_role;
