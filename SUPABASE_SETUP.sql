-- Arrow Escape analytics. Run this whole script in Supabase SQL Editor.
create table if not exists public.arrow_player_sessions (
  session_id text primary key,
  device text not null default 'unknown' check (device in ('mobile','desktop','unknown')),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
alter table public.arrow_player_sessions enable row level security;
revoke all on public.arrow_player_sessions from anon, authenticated;

-- Public game clients can only register/update a heartbeat through this function.
create or replace function public.track_arrow_player(p_session_id text, p_device text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if length(p_session_id) < 10 or length(p_session_id) > 80 then return; end if;
  insert into public.arrow_player_sessions(session_id, device, first_seen, last_seen)
  values (p_session_id, case when p_device in ('mobile','desktop') then p_device else 'unknown' end, now(), now())
  on conflict (session_id) do update set device=excluded.device, last_seen=now();
end; $$;
revoke all on function public.track_arrow_player(text,text) from public;
grant execute on function public.track_arrow_player(text,text) to anon, authenticated;

-- Add your own Supabase Auth user UUID here after creating an account in Authentication > Users.
create table if not exists public.arrow_admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.arrow_admins enable row level security;
revoke all on public.arrow_admins from anon, authenticated;

create or replace function public.arrow_admin_stats()
returns json language plpgsql security definer set search_path = public as $$
declare result json;
begin
  if not exists (select 1 from public.arrow_admins where user_id = auth.uid()) then
    raise exception 'Not authorized';
  end if;
  select json_build_object(
    'online', count(*) filter (where last_seen > now() - interval '90 seconds'),
    'today', count(*) filter (where first_seen >= date_trunc('day', now())),
    'total', count(*),
    'mobile_online', count(*) filter (where last_seen > now() - interval '90 seconds' and device='mobile'),
    'desktop_online', count(*) filter (where last_seen > now() - interval '90 seconds' and device='desktop')
  ) into result from public.arrow_player_sessions;
  return result;
end; $$;
revoke all on function public.arrow_admin_stats() from public;
grant execute on function public.arrow_admin_stats() to authenticated;
