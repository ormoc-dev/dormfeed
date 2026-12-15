-- Ormoc Dormitory Feedback — run this in Supabase SQL Editor

-- Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- Ratings (one review per Google account)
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

-- Lets PostgREST embed profiles on ratings (profiles.id mirrors auth.users.id)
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

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep updated_at fresh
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

-- Helper: is current user an admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.ratings enable row level security;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles for select
  using (true);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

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

drop policy if exists "Admins can delete ratings" on public.ratings;
create policy "Admins can delete ratings"
  on public.ratings for delete
  using (public.is_admin());

-- Public summary view for average stats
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

-- Run the summary as the visitor, so row security on ratings still applies.
alter view public.rating_stats set (security_invoker = on);

grant usage on schema public to anon, authenticated, service_role;

grant select on table public.profiles to anon, authenticated;
grant update on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

grant select on table public.ratings to anon, authenticated;
grant insert, update, delete on table public.ratings to authenticated;
grant all on table public.ratings to service_role;

grant select on table public.rating_stats to anon, authenticated, service_role;

-- Likes, dislikes, and comments on a review
create table if not exists public.review_reactions (
  rating_id uuid not null references public.ratings (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  reaction text not null check (reaction in ('like', 'dislike')),
  created_at timestamptz not null default now(),
  primary key (rating_id, user_id)
);

create table if not exists public.review_comments (
  id uuid primary key default gen_random_uuid(),
  rating_id uuid not null references public.ratings (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists review_comments_rating_idx
  on public.review_comments (rating_id, created_at);

alter table public.review_reactions enable row level security;
alter table public.review_comments enable row level security;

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

grant select on table public.review_reactions to anon, authenticated;
grant insert, update, delete on table public.review_reactions to authenticated;
grant all on table public.review_reactions to service_role;

grant select on table public.review_comments to anon, authenticated;
grant insert, delete on table public.review_comments to authenticated;
grant all on table public.review_comments to service_role;

-- After you sign in once with Google, promote yourself to admin:
-- update public.profiles set role = 'admin' where email = 'you@gmail.com';
