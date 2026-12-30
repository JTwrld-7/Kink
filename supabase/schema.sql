-- Run this once in Supabase Dashboard -> SQL Editor.
-- The browser never queries this table directly; the KINK server uses the
-- service-role key and applies section, publication, and membership checks.

create extension if not exists pgcrypto;

create table if not exists public.content (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 140),
  description text not null default '' check (char_length(description) <= 4000),
  video_url text,
  thumbnail_url text,
  photo_urls text[] not null default '{}',
  category text not null check (char_length(category) between 1 and 100),
  tags text[] not null default '{}',
  section text not null check (section in ('home', 'crave', 'new_photos', 'inner_circle')),
  access_level text check (access_level is null or access_level = 'monthly_subscription'),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint content_media_matches_section check (
    (section = 'new_photos' and cardinality(photo_urls) > 0 and video_url is null)
    or (section <> 'new_photos' and video_url is not null and cardinality(photo_urls) = 0)
  ),
  constraint inner_circle_is_members_only check (
    (section = 'inner_circle' and access_level = 'monthly_subscription')
    or (section <> 'inner_circle' and access_level is null)
  )
);

create index if not exists content_section_status_created_idx
  on public.content (section, status, created_at desc);
create index if not exists content_category_idx
  on public.content (category);

-- Account IDs are the UUIDs issued by the existing KINK account service.
-- A trusted payment webhook can maintain these rows when billing is connected.
create table if not exists public.inner_circle_subscriptions (
  account_id uuid primary key,
  status text not null check (status in ('active', 'canceled', 'expired', 'past_due')),
  current_period_end timestamptz not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_passkeys (
  credential_id text primary key,
  public_key text not null,
  counter bigint not null default 0,
  transports text[] not null default '{}',
  device_type text not null,
  backed_up boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.content enable row level security;
alter table public.inner_circle_subscriptions enable row level security;
alter table public.admin_passkeys enable row level security;

-- All reads and writes go through server.js. Do not add anon/authenticated
-- policies here: Inner Circle media URLs must never be exposed by a public key.
revoke all on table public.content from anon, authenticated;
revoke all on table public.inner_circle_subscriptions from anon, authenticated;
revoke all on table public.admin_passkeys from anon, authenticated;
grant all on table public.content to service_role;
grant all on table public.inner_circle_subscriptions to service_role;
grant all on table public.admin_passkeys to service_role;
