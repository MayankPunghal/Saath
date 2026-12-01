-- Saath backend. Paste into Supabase > SQL Editor > Run (choose "Run and enable RLS"). Safe to re-run.
-- Also turn OFF Authentication > Sign In / Providers > Email > "Confirm email" (usernames are not real emails).

create table if not exists rooms (
  id uuid primary key, building text not null default '', name text not null,
  beds int not null default 2, notes text not null default '', created_at timestamptz default now());
create table if not exists guests (
  id uuid primary key, name text not null, phone text not null default '',
  side text not null default 'both',      -- bride | groom | both
  grp text not null default '',           -- Family, Friends, ...
  count int not null default 1,           -- heads (guest + family/plus-ones)
  rsvp text not null default 'pending',   -- pending | yes | maybe | no
  diet text not null default 'veg',       -- veg | nonveg | jain
  room_id uuid references rooms(id) on delete set null,
  notes text not null default '', created_at timestamptz default now());
create table if not exists events (
  id uuid primary key, name text not null, date text not null default '',
  start_time text not null default '', end_time text not null default '',
  venue text not null default '', expected int not null default 0,
  note text not null default '', created_at timestamptz default now());
create table if not exists event_guests (
  id uuid primary key, event_id uuid not null references events(id) on delete cascade,
  guest_id uuid not null references guests(id) on delete cascade, unique (event_id, guest_id));
alter table guests add column if not exists arrive text not null default '';  -- check-in day (YYYY-MM-DD), '' = from the start
alter table guests add column if not exists depart text not null default '';  -- check-out day; the room is free again that night
alter table event_guests add column if not exists sent boolean not null default false;  -- invite message sent
create table if not exists bookings (
  id uuid primary key, kind text not null default 'other', vendor text not null,
  contact text not null default '', phone text not null default '',
  event_id uuid references events(id) on delete set null,
  total int not null default 0, status text not null default 'booked', -- enquiry | booked | done | cancelled
  due_date text not null default '', notes text not null default '', created_at timestamptz default now());
alter table bookings add column if not exists contacts jsonb not null default '[]'::jsonb;  -- [{name, phone}, ...]
create table if not exists payments (
  id uuid primary key, booking_id uuid not null references bookings(id) on delete cascade,
  amount int not null, paid_on text not null default '', note text not null default '');
create table if not exists tasks (
  id uuid primary key, event_id uuid not null references events(id) on delete cascade,
  text text not null, assignee text not null default '', done boolean not null default false);
alter table tasks alter column event_id drop not null;  -- general tasks have no event
alter table tasks add column if not exists due_date text not null default '';
alter table tasks add column if not exists note text not null default '';
create table if not exists settings (id text primary key, value text not null default '');

-- Access: a signed-in user can read/write only after joining with the family code.
create table if not exists members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique, created_at timestamptz default now());
create table if not exists family (id int primary key default 1 check (id = 1), code text not null);

create or replace function is_member() returns boolean language sql security definer stable set search_path = public as
$$ select exists (select 1 from members where user_id = auth.uid()) $$;

-- The first person to join sets the family code; everyone after must match it.
create or replace function join_family(p_code text, p_uname text) returns void language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if length(trim(p_code)) < 4 then raise exception 'Family code must be at least 4 characters'; end if;
  select f.code into c from family f where f.id = 1;
  if c is null then insert into family (id, code) values (1, trim(p_code));
  elsif c <> trim(p_code) then raise exception 'Wrong family code'; end if;
  insert into members (user_id, username) values (auth.uid(), p_uname) on conflict (user_id) do nothing;
end $$;

create or replace function family_code() returns text language sql security definer stable set search_path = public as
$$ select code from family where id = 1 and is_member() $$;

revoke execute on function is_member(), join_family(text, text), family_code() from public, anon;
grant execute on function is_member(), join_family(text, text), family_code() to authenticated;

alter table members enable row level security;
drop policy if exists own on members;
create policy own on members for select to authenticated using (user_id = auth.uid());
alter table family enable row level security;   -- no policies: only the functions above can read it

do $$ declare t text; begin
  foreach t in array array['rooms','guests','events','event_guests','bookings','payments','tasks','settings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists open on %I', t);
    execute format('drop policy if exists member on %I', t);
    execute format('create policy member on %I for all to authenticated using (is_member()) with check (is_member())', t);
    begin execute format('alter publication supabase_realtime add table %I', t);
    exception when duplicate_object then null; end;
  end loop;
end $$;
