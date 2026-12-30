-- Run once in the Supabase SQL Editor to enable KINK Admin device passkeys.
create table if not exists public.admin_passkeys (
  credential_id text primary key,
  public_key text not null,
  counter bigint not null default 0,
  transports text[] not null default '{}',
  device_type text not null,
  backed_up boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.admin_passkeys enable row level security;
revoke all on table public.admin_passkeys from anon, authenticated;
grant all on table public.admin_passkeys to service_role;
