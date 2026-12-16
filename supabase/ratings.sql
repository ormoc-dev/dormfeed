-- Run this second, after profiles.sql.
-- Table: public.ratings

create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  overall int not null check (overall between 1 and 5),
  cleanliness int check (cleanliness between 1 and 5),
  safety int check (safety between 1 and 5),
  facilities int check (facilities between 1 and 5),
  value_for_money int check (value_for_money between 1 and 5),
  comment text,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id)
);

create index if not exists ratings_visible_created_idx
  on public.ratings (is_visible, created_at desc);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'ratings_user_id_profiles_fkey'
  ) then
    alter table public.ratings
      add constraint ratings_user_id_profiles_fkey
      foreign key (user_id) references public.profiles (id) on delete cascade;
  end if;
end $$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists ratings_set_updated_at on public.ratings;
create trigger ratings_set_updated_at
  before update on public.ratings
  for each row execute function public.set_updated_at();

alter table public.ratings enable row level security;

drop policy if exists "Visible ratings are public" on public.ratings;
create policy "Visible ratings are public"
  on public.ratings for select
  using (is_visible = true or auth.uid() = user_id or public.is_admin());

drop policy if exists "Users can insert own rating" on public.ratings;
create policy "Users can insert own rating"
  on public.ratings for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own rating" on public.ratings;
create policy "Users can update own rating"
  on public.ratings for update
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

-- Authors can edit their scores and comment. They cannot un-hide a review.
-- Admins (and the SQL editor, which has no user JWT) still can.
create or replace function public.protect_rating_visibility()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.role() in ('authenticated', 'anon') and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.is_visible := true;
    else
      new.is_visible := old.is_visible;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists ratings_protect_visibility on public.ratings;
create trigger ratings_protect_visibility
  before insert or update on public.ratings
  for each row execute function public.protect_rating_visibility();

revoke all on function public.protect_rating_visibility() from public, anon, authenticated;

drop policy if exists "Admins can delete ratings" on public.ratings;
drop policy if exists "Users can delete own rating" on public.ratings;
create policy "Users can delete own rating"
  on public.ratings for delete
  using (auth.uid() = user_id or public.is_admin());

create or replace view public.rating_stats as
select
  count(*)::int as total_reviews,
  round(avg(overall)::numeric, 2) as avg_overall,
  round(avg(cleanliness)::numeric, 2) as avg_cleanliness,
  round(avg(safety)::numeric, 2) as avg_safety,
  round(avg(facilities)::numeric, 2) as avg_facilities,
  round(avg(value_for_money)::numeric, 2) as avg_value,
  count(*) filter (where overall = 5)::int as five_star,
  count(*) filter (where overall = 4)::int as four_star,
  count(*) filter (where overall = 3)::int as three_star,
  count(*) filter (where overall = 2)::int as two_star,
  count(*) filter (where overall = 1)::int as one_star
from public.ratings
where is_visible = true;

alter view public.rating_stats set (security_invoker = on);

grant select on table public.ratings to anon, authenticated;
grant insert, update, delete on table public.ratings to authenticated;
grant all on table public.ratings to service_role;
grant select on table public.rating_stats to anon, authenticated, service_role;

-- Public cards: name and photo only, and only for a visible review.
-- security_invoker off so this can read profiles after the profiles select
-- policy was limited to the owner and admins. Email and role are not selected.
create or replace view public.public_reviews as
select
  r.id,
  r.overall,
  r.cleanliness,
  r.safety,
  r.facilities,
  r.value_for_money,
  r.comment,
  r.created_at,
  r.updated_at,
  case when r.user_id = auth.uid() then r.user_id else null end as user_id,
  p.full_name,
  p.avatar_url
from public.ratings r
left join public.profiles p on p.id = r.user_id
where r.is_visible = true;

alter view public.public_reviews set (security_invoker = off);

grant select on table public.public_reviews to anon, authenticated, service_role;
