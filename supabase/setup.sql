-- Saath backend. Paste into Supabase > SQL Editor > Run. Safe to re-run.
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
create table if not exists bookings (
  id uuid primary key, kind text not null default 'other', vendor text not null,
  contact text not null default '', phone text not null default '',
  event_id uuid references events(id) on delete set null,
  total int not null default 0, status text not null default 'booked', -- enquiry | booked | done | cancelled
  due_date text not null default '', notes text not null default '', created_at timestamptz default now());
create table if not exists payments (
  id uuid primary key, booking_id uuid not null references bookings(id) on delete cascade,
  amount int not null, paid_on text not null default '', note text not null default '');
create table if not exists tasks (
  id uuid primary key, event_id uuid not null references events(id) on delete cascade,
  text text not null, assignee text not null default '', done boolean not null default false);

-- No login: anyone holding the app link + anon key can read/write. Share the link only with family.
do $$ declare t text; begin
  foreach t in array array['rooms','guests','events','event_guests','bookings','payments','tasks'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists open on %I', t);
    execute format('create policy open on %I for all to anon, authenticated using (true) with check (true)', t);
    begin execute format('alter publication supabase_realtime add table %I', t);
    exception when duplicate_object then null; end;
  end loop;
end $$;
