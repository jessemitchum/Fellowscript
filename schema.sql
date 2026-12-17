-- mimétés · shared Bible study notes
-- Run this whole file once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- It is safe to run again: it only creates what is missing and replaces functions and policies.
--
-- Data-safety design:
--   • Notes and replies are never hard-deleted by the app. "Delete" sets deleted_at, and the
--     author or a group leader can restore them. There is no DELETE permission on those tables.
--   • Every edit to a note or reply keeps the previous text in note_history / reply_history.
--   • Authors, groups and Bible references can't be changed after a note is written.

create extension if not exists pgcrypto;

-- ───────────────────────── tables ─────────────────────────
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  first_name   text not null check (char_length(btrim(first_name)) between 1 and 40),
  last_initial text not null check (last_initial ~ '^[A-Za-z]$'),
  created_at   timestamptz not null default now()
);

create table if not exists public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  code        text not null unique check (code ~ '^[A-Z]{1,3}-[A-Z2-9]{4,8}$'),
  created_by  uuid not null references public.profiles (id),
  created_at  timestamptz not null default now()
);

create table if not exists public.members (
  group_id  uuid not null references public.groups (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      text not null default 'member' check (role in ('leader', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- ref is "book.chapter.verse" with book 0-65 (0 = Genesis, 65 = Revelation)
create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid references public.groups (id) on delete cascade,   -- null = private note
  author     uuid not null default auth.uid() references public.profiles (id),
  ref        text not null check (ref ~ '^[0-9]{1,2}\.[0-9]{1,3}\.[0-9]{1,3}$'),
  body       text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid
);
-- v7: a note can cover a range of verses (ref = first verse, vend = last verse in the same chapter)
alter table public.notes add column if not exists vend smallint;
do $$ begin
  alter table public.notes add constraint notes_vend_ok check (vend is null or vend between 1 and 200);
exception when duplicate_object then null; end $$;
create index if not exists notes_group_ref on public.notes (group_id, ref);
-- v14: a note can be a question (kind = 'q'), kept open until its author marks it answered
alter table public.notes add column if not exists kind text;
alter table public.notes add column if not exists resolved_at timestamptz;
alter table public.notes add column if not exists answer text;
do $$ begin
  alter table public.notes add constraint notes_kind_ok check (kind is null or kind = 'q');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.notes add constraint notes_answer_len check (answer is null or char_length(answer) <= 2000);
exception when duplicate_object then null; end $$;
create index if not exists notes_author on public.notes (author);

create table if not exists public.replies (
  id         uuid primary key default gen_random_uuid(),
  note_id    uuid not null references public.notes (id) on delete cascade,
  group_id   uuid not null references public.groups (id) on delete cascade,
  author     uuid not null default auth.uid() references public.profiles (id),
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid
);
-- a reply can answer another reply on the same note
alter table public.replies add column if not exists reply_to uuid references public.replies (id) on delete set null;
create index if not exists replies_note on public.replies (note_id);
create index if not exists replies_group on public.replies (group_id);

create table if not exists public.reactions (
  note_id    uuid not null references public.notes (id) on delete cascade,
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji      text not null check (emoji in ('🙏', '❤️', '💡', '👍', '❓')),
  created_at timestamptz not null default now(),
  primary key (note_id, user_id, emoji)
);
create index if not exists reactions_group on public.reactions (group_id);

-- word = -1 for a whole verse, otherwise the word's position in the verse
create table if not exists public.highlights (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  tr         text not null check (tr in ('BSB', 'KJV')),
  ref        text not null check (ref ~ '^[0-9]{1,2}\.[0-9]{1,3}\.[0-9]{1,3}$'),
  word       int  not null default -1 check (word >= -1 and word < 400),
  color      smallint not null check (color between 1 and 5),
  group_id   uuid references public.groups (id) on delete set null,   -- null = only me
  updated_at timestamptz not null default now(),
  primary key (user_id, tr, ref, word)
);
create index if not exists highlights_group on public.highlights (group_id);

create table if not exists public.note_history (
  id         bigint generated always as identity primary key,
  note_id    uuid not null references public.notes (id) on delete cascade,
  body       text not null,
  changed_by uuid,
  changed_at timestamptz not null default now()
);
create table if not exists public.reply_history (
  id         bigint generated always as identity primary key,
  reply_id   uuid not null references public.replies (id) on delete cascade,
  body       text not null,
  changed_by uuid,
  changed_at timestamptz not null default now()
);

-- ───────────────────────── helpers ─────────────────────────
create or replace function public.is_member(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where group_id = g and user_id = auth.uid());
$$;

create or replace function public.is_leader(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where group_id = g and user_id = auth.uid() and role = 'leader');
$$;

create or replace function public.shares_group(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from members a join members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other);
$$;

-- ───────────────────────── privacy: consent, age and a parent's permission ─────────────────────────
-- One row per person, written only by the functions further down (give_consent, set_parent_ok).
-- Nobody can read it directly, not even the person's group: leaders only see who needs a parent's permission.
create table if not exists public.privacy (
  user_id         uuid primary key references public.profiles (id) on delete cascade,
  consent_version text not null check (consent_version ~ '^[0-9]{4}-[0-9]{2}(-[0-9]{2})?$'),
  consent_at      timestamptz not null default now(),
  minor_until     date,          -- the day the person is old enough to agree for themselves; null = already old enough
  parent_ok_at    timestamptz,   -- when a leader recorded a parent's or guardian's permission
  parent_ok_by    uuid references public.profiles (id) on delete set null,
  parent_ok_note  text check (parent_ok_note is null or char_length(parent_ok_note) <= 200)
);
alter table public.privacy enable row level security;   -- no policies on purpose: only the functions below use it
revoke all on public.privacy from anon, authenticated;

-- Below this age a parent or guardian must give permission before anything is saved or shared.
-- 16 is the highest age any EU country sets (GDPR article 8); it also covers under-13s in the US (COPPA)
-- and the UK. Change the number to suit where your church is; it applies to people who join afterwards.
create or replace function public.consent_age() returns int language sql immutable as $$ select 16 $$;

-- True when the signed-in person has agreed to the privacy notice and, if they're young,
-- a parent has given permission. Every rule that saves or shares something checks this.
create or replace function public.can_write() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from privacy p where p.user_id = auth.uid()
    and (p.minor_until is null or p.minor_until <= current_date or p.parent_ok_at is not null));
$$;

-- True for someone still under consent_age().
create or replace function public.is_minor(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from privacy where user_id = u and minor_until > current_date);
$$;

-- Invite codes: letters and digits that are easy to read aloud, from a secure random source.
create or replace function public.random_code(n int) returns text
language plpgsql volatile set search_path = public as $$
declare
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  c text := ''; i int;
begin
  -- skip the version and variant bytes of each UUID, which aren't random
  for i in 0..n - 1 loop
    c := c || substr(alphabet, 1 + get_byte(b, (array[0,1,2,3,4,5,7,9,10,11,12,13,14,15,16,17,18,19,20,21,23,25,26,27,28,29,30,31])[i + 1]) % length(alphabet), 1);
  end loop;
  return c;
end $$;

-- The device's internet address as Supabase sees it, used only to slow down code guessing.
create or replace function public.client_ip() returns text
language plpgsql stable set search_path = public as $$
declare h json;
begin
  h := nullif(current_setting('request.headers', true), '')::json;
  return nullif(btrim(split_part(coalesce(h->>'cf-connecting-ip', h->>'x-forwarded-for', ''), ',', 1)), '');
exception when others then return null;
end $$;

-- Start a group: the person who starts it becomes its leader.
create or replace function public.create_group(group_name text) returns public.groups
language plpgsql security definer set search_path = public as $$
declare
  g groups;
  prefix text := upper(left(regexp_replace(coalesce(group_name, ''), '[^A-Za-z]', '', 'g'), 3));
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
  i int;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'Add your name first'; end if;
  if is_minor(auth.uid()) then raise exception 'Groups are started by an adult leader. Ask your leader for an invite code.'; end if;
  if not can_write() then raise exception 'Agree to the privacy notice first'; end if;
  if prefix = '' then prefix := 'GRP'; end if;
  loop
    c := prefix || '-' || random_code(6);
    exit when not exists (select 1 from groups where code = c);
  end loop;
  insert into groups (name, code, created_by) values (btrim(group_name), c, auth.uid()) returning * into g;
  insert into members (group_id, user_id, role) values (g.id, auth.uid(), 'leader');
  return g;
end $$;

-- Join with a code like WED-7KQ2.
create table if not exists public.join_attempts (
  user_id uuid not null,
  at      timestamptz not null default now()
);
create index if not exists join_attempts_user on public.join_attempts (user_id, at);
alter table public.join_attempts add column if not exists ip text;   -- kept one day, only to slow down guessing
create index if not exists join_attempts_ip on public.join_attempts (ip, at);
alter table public.join_attempts enable row level security;   -- no policies: only the functions below use it

create or replace function public.join_group(group_code text) returns public.groups
language plpgsql security definer set search_path = public as $$
declare g groups; misses int; ipm int; addr text := client_ip();
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'Add your name first'; end if;
  if not exists (select 1 from privacy where user_id = auth.uid()) then raise exception 'Agree to the privacy notice first'; end if;
  select count(*) into misses from join_attempts where user_id = auth.uid() and at > now() - interval '1 hour';
  select count(*) into ipm from join_attempts where addr is not null and ip = addr and at > now() - interval '1 hour';
  if misses >= 10 or ipm >= 30 then raise exception 'Too many wrong codes. Please wait an hour, or ask your leader for a new invite link.'; end if;
  select * into g from groups where code = upper(btrim(group_code));
  if not found then
    insert into join_attempts (user_id, ip) values (auth.uid(), addr);
    delete from join_attempts where at < now() - interval '1 day';
    return null;                      -- the app says "No group with that code"
  end if;
  insert into members (group_id, user_id) values (g.id, auth.uid()) on conflict do nothing;
  return g;
end $$;

-- A leader can make another member a leader (or back to member).
create or replace function public.set_role(g uuid, member uuid, new_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_leader(g) then raise exception 'Only a leader can do that'; end if;
  if new_role not in ('leader', 'member') then raise exception 'Unknown role'; end if;
  if new_role = 'leader' and is_minor(member) then raise exception 'Leaders need to be adults'; end if;
  update members set role = new_role where group_id = g and user_id = member;
end $$;

-- ───────────────────────── triggers: keep history, lock fields ─────────────────────────
create or replace function public.notes_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.id := old.id; new.author := old.author;
  -- v16: the author may share a saved note with a group they belong to, or make it private; nobody else can move it
  if not (auth.uid() = old.author and (new.group_id is null or is_member(new.group_id))) then new.group_id := old.group_id; end if;
  new.ref := old.ref; new.created_at := old.created_at; new.vend := old.vend;
  if auth.uid() is distinct from old.author then
    new.body := old.body;                 -- leaders may hide or restore, never rewrite
    new.kind := old.kind; new.resolved_at := old.resolved_at; new.answer := old.answer;   -- v14: only the asker answers their question
  end if;
  if new.body is distinct from old.body then
    insert into note_history (note_id, body, changed_by) values (old.id, old.body, auth.uid());
    new.updated_at := now();
  end if;
  if new.deleted_at is not null and old.deleted_at is null then new.deleted_by := auth.uid(); end if;
  if new.deleted_at is null then new.deleted_by := null; end if;
  return new;
end $$;
drop trigger if exists notes_guard on public.notes;
create trigger notes_guard before update on public.notes for each row execute function public.notes_guard();

create or replace function public.replies_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.id := old.id; new.author := old.author; new.note_id := old.note_id;
  new.group_id := old.group_id; new.created_at := old.created_at;
  if new.reply_to is not null then new.reply_to := old.reply_to; end if; -- can only be cleared (when the reply it answered is removed)
  if auth.uid() is distinct from old.author then new.body := old.body; end if;
  if new.body is distinct from old.body then
    insert into reply_history (reply_id, body, changed_by) values (old.id, old.body, auth.uid());
    new.updated_at := now();
  end if;
  if new.deleted_at is not null and old.deleted_at is null then new.deleted_by := auth.uid(); end if;
  if new.deleted_at is null then new.deleted_by := null; end if;
  return new;
end $$;
drop trigger if exists replies_guard on public.replies;
create trigger replies_guard before update on public.replies for each row execute function public.replies_guard();

-- a reply's group always matches its note's group
create or replace function public.replies_group() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select group_id into new.group_id from notes where id = new.note_id;
  if new.group_id is null then raise exception 'Private notes have no replies'; end if;
  -- an answer to a reply must be on the same note
  if new.reply_to is not null and not exists (select 1 from replies r where r.id = new.reply_to and r.note_id = new.note_id) then new.reply_to := null; end if;
  return new;
end $$;
drop trigger if exists replies_group on public.replies;
create trigger replies_group before insert on public.replies for each row execute function public.replies_group();

create or replace function public.reactions_group() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select group_id into new.group_id from notes where id = new.note_id;
  if new.group_id is null then raise exception 'Private notes have no reactions'; end if;
  return new;
end $$;
drop trigger if exists reactions_group on public.reactions;
create trigger reactions_group before insert on public.reactions for each row execute function public.reactions_group();

-- ───────────────────────── row-level security ─────────────────────────
alter table public.profiles     enable row level security;
alter table public.groups       enable row level security;
alter table public.members      enable row level security;
alter table public.notes        enable row level security;
alter table public.replies      enable row level security;
alter table public.reactions    enable row level security;
alter table public.highlights   enable row level security;
alter table public.note_history enable row level security;
alter table public.reply_history enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or shares_group(id));
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists groups_read on public.groups;
create policy groups_read on public.groups for select to authenticated using (is_member(id));
drop policy if exists groups_rename on public.groups;
create policy groups_rename on public.groups for update to authenticated using (is_leader(id)) with check (is_leader(id));

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated using (is_member(group_id));
drop policy if exists members_leave on public.members;
create policy members_leave on public.members for delete to authenticated
  using (user_id = auth.uid() or is_leader(group_id));

drop policy if exists notes_read on public.notes;
create policy notes_read on public.notes for select to authenticated
  using (author = auth.uid() or (group_id is not null and is_member(group_id)));
drop policy if exists notes_write on public.notes;
create policy notes_write on public.notes for insert to authenticated
  with check (author = auth.uid() and can_write() and (group_id is null or is_member(group_id)));
drop policy if exists notes_change on public.notes;
create policy notes_change on public.notes for update to authenticated
  using (author = auth.uid() or (group_id is not null and is_leader(group_id)))
  with check (can_write() and (author = auth.uid() or (group_id is not null and is_leader(group_id))));
-- no delete policy: notes can only be hidden (deleted_at), never erased by the app

drop policy if exists replies_read on public.replies;
create policy replies_read on public.replies for select to authenticated using (is_member(group_id));
drop policy if exists replies_write on public.replies;
create policy replies_write on public.replies for insert to authenticated
  with check (author = auth.uid() and can_write() and is_member((select n.group_id from notes n where n.id = note_id)));
drop policy if exists replies_change on public.replies;
create policy replies_change on public.replies for update to authenticated
  using (author = auth.uid() or is_leader(group_id))
  with check (can_write() and (author = auth.uid() or is_leader(group_id)));

drop policy if exists reactions_read on public.reactions;
create policy reactions_read on public.reactions for select to authenticated using (is_member(group_id));
drop policy if exists reactions_write on public.reactions;
create policy reactions_write on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and can_write() and is_member((select n.group_id from notes n where n.id = note_id)));
drop policy if exists reactions_remove on public.reactions;
create policy reactions_remove on public.reactions for delete to authenticated using (user_id = auth.uid());

drop policy if exists highlights_read on public.highlights;
create policy highlights_read on public.highlights for select to authenticated
  using (user_id = auth.uid() or (group_id is not null and is_member(group_id)));
drop policy if exists highlights_write on public.highlights;
create policy highlights_write on public.highlights for insert to authenticated
  with check (user_id = auth.uid() and can_write() and (group_id is null or is_member(group_id)));
drop policy if exists highlights_change on public.highlights;
create policy highlights_change on public.highlights for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and can_write() and (group_id is null or is_member(group_id)));
drop policy if exists highlights_remove on public.highlights;
create policy highlights_remove on public.highlights for delete to authenticated using (user_id = auth.uid());

drop policy if exists note_history_read on public.note_history;
create policy note_history_read on public.note_history for select to authenticated
  using (exists (select 1 from notes n where n.id = note_id and (n.author = auth.uid() or (n.group_id is not null and is_member(n.group_id)))));
drop policy if exists reply_history_read on public.reply_history;
create policy reply_history_read on public.reply_history for select to authenticated
  using (exists (select 1 from replies r where r.id = reply_id and is_member(r.group_id)));

revoke all on all tables in schema public from anon;
grant select, insert, update on public.profiles, public.notes, public.replies to authenticated;
grant select, update on public.groups to authenticated;
grant select, delete on public.members to authenticated;
grant select, insert, delete on public.reactions to authenticated;
grant select, insert, update, delete on public.highlights to authenticated;
grant select on public.note_history, public.reply_history to authenticated;
grant execute on function public.create_group(text), public.join_group(text), public.set_role(uuid, uuid, text) to authenticated;

-- ───────────────────────── live updates ─────────────────────────
alter table public.reactions  replica identity full;
alter table public.highlights replica identity full;
do $$
declare t text;
begin
  foreach t in array array['notes', 'replies', 'reactions', 'highlights', 'members'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Live cursors use a private Realtime channel per group ("group:<id>"): only members may join it.
drop policy if exists group_presence_read on realtime.messages;
create policy group_presence_read on realtime.messages for select to authenticated
  using (realtime.topic() like 'group:%' and public.is_member(substr(realtime.topic(), 7)::uuid));
drop policy if exists group_presence_write on realtime.messages;
create policy group_presence_write on realtime.messages for insert to authenticated
  with check (realtime.topic() like 'group:%' and public.is_member(substr(realtime.topic(), 7)::uuid) and public.can_write());
-- v3.3: "Show on a TV". The TV page isn't signed in, so it talks to the leader's phone on a private channel
-- named by the 6-digit code it shows (tv:123456). Only short-lived broadcast messages, nothing stored.
drop policy if exists tv_link_read on realtime.messages;
create policy tv_link_read on realtime.messages for select to anon, authenticated
  using (realtime.topic() ~ '^tv:[0-9]{6}$' and realtime.messages.extension = 'broadcast');
drop policy if exists tv_link_write on realtime.messages;
create policy tv_link_write on realtime.messages for insert to anon, authenticated
  with check (realtime.topic() ~ '^tv:[0-9]{6}$' and realtime.messages.extension = 'broadcast');

-- ───────────────────────── v2: this week's passage, feedback ─────────────────────────
-- passage is "book.chapter" or "book.chapter.verse" or "book.chapter.verse-verse" (book 0-65)
-- v2.9: up to 10 of these, separated by commas, e.g. "42.3.1-21,42.4,18.23"
-- notes with verse 0 (e.g. "42.3.0") are notes on the whole chapter
alter table public.groups add column if not exists passage text;
alter table public.groups add column if not exists passage_note text;
alter table public.groups add column if not exists passage_set_at timestamptz;
-- v15: the week's key verse, shown on everyone's Home, e.g. "44.12.12" or "44.12.1-2"
alter table public.groups add column if not exists passage_key text;
alter table public.groups drop constraint if exists groups_passage_key_ok;
alter table public.groups add constraint groups_passage_key_ok check (passage_key is null or (char_length(passage_key) <= 20 and passage_key ~ '^[0-9]{1,2}\.[0-9]{1,3}\.[0-9]{1,3}(-[0-9]{1,3})?$'));
-- v17: a small profile (a color and one line about you) and the reader's names for their highlight colors
alter table public.profiles add column if not exists color text;
alter table public.profiles add column if not exists about text;
alter table public.profiles add column if not exists hl_names jsonb;
alter table public.profiles drop constraint if exists profiles_color_ok;
alter table public.profiles add constraint profiles_color_ok check (color is null or color ~ '^#[0-9a-fA-F]{6}$');
alter table public.profiles drop constraint if exists profiles_about_ok;
alter table public.profiles add constraint profiles_about_ok check (about is null or char_length(about) <= 80);
alter table public.profiles drop constraint if exists profiles_hl_names_ok;
alter table public.profiles add constraint profiles_hl_names_ok check (hl_names is null or (jsonb_typeof(hl_names) = 'array' and jsonb_array_length(hl_names) <= 5 and char_length(hl_names::text) <= 200));
alter table public.groups drop constraint if exists groups_passage_ok;
alter table public.groups add constraint groups_passage_ok check (
  (passage is null or (char_length(passage) <= 200 and passage ~ '^[0-9]{1,2}\.[0-9]{1,3}(\.[0-9]{1,3}(-[0-9]{1,3})?)?(,[0-9]{1,2}\.[0-9]{1,3}(\.[0-9]{1,3}(-[0-9]{1,3})?)?){0,9}$'))
  and (passage_note is null or char_length(passage_note) <= 200));

-- leaders may rename a group or set its passage, but never change its code or creator
create or replace function public.groups_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.id := old.id; new.created_at := old.created_at;
  if coalesce(current_setting('fs.trusted', true), '') <> '1' then new.code := old.code; new.created_by := old.created_by; end if;
  if new.passage is distinct from old.passage or new.passage_note is distinct from old.passage_note then
    new.passage_set_at := now();
  else
    new.passage_set_at := old.passage_set_at;
  end if;
  return new;
end $$;
drop trigger if exists groups_guard on public.groups;
create trigger groups_guard before update on public.groups for each row execute function public.groups_guard();

-- feedback from testers: anyone may send; only you read it (Supabase → Table Editor → feedback)
create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id    uuid default auth.uid(),
  name       text check (name is null or char_length(name) <= 60),
  message    text not null check (char_length(btrim(message)) between 1 and 4000),
  page       text check (page is null or char_length(page) <= 200),
  device     text check (device is null or char_length(device) <= 300)
);
alter table public.feedback enable row level security;
drop policy if exists feedback_send on public.feedback;
create policy feedback_send on public.feedback for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());
grant insert on public.feedback to anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'groups') then
    alter publication supabase_realtime add table public.groups;
  end if;
end $$;

-- ───────────────────────── v3: group video call link ─────────────────────────
-- a meeting link set by a leader; only members can read it.
-- Daily rooms (https://<team>.daily.co/<room>) run inside Fellowscript; Zoom, Google Meet, Teams, Jitsi,
-- Whereby and Webex links open in their own app.
alter table public.groups add column if not exists call_url text;
alter table public.groups drop constraint if exists groups_call_ok;
alter table public.groups add constraint groups_call_ok check (
  call_url is null or (char_length(call_url) <= 420 and (
    call_url ~ '^https://[a-z0-9-]+\.daily\.co/[A-Za-z0-9_-]{1,64}$'
    or call_url ~ '^https://(([a-z0-9-]+\.)?zoom\.(us|com)|meet\.google\.com|teams\.(microsoft|live)\.com|meet\.jit\.si|8x8\.vc|whereby\.com|[a-z0-9-]+\.webex\.com)/[^[:space:]"''<>]+$')));

-- ───────────────────────── v4: markup (underline, circle, box, symbols, tags, links) ─────────────────────────
create table if not exists public.marks (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  tr         text not null check (tr in ('BSB', 'KJV')),
  ref        text not null check (ref ~ '^[0-9]{1,2}\.[0-9]{1,3}\.[0-9]{1,3}$'),
  word       int  not null default -1 check (word >= -1 and word < 400),
  kind       text not null check (kind in ('style', 'sym', 'tag', 'link')),
  value      text not null check (char_length(value) between 1 and 300),
  group_id   uuid references public.groups (id) on delete set null,   -- null = only me
  updated_at timestamptz not null default now(),
  primary key (user_id, tr, ref, word, kind)
);
create index if not exists marks_group on public.marks (group_id);
alter table public.marks enable row level security;
drop policy if exists marks_read on public.marks;
create policy marks_read on public.marks for select to authenticated
  using (user_id = auth.uid() or (group_id is not null and is_member(group_id)));
drop policy if exists marks_write on public.marks;
create policy marks_write on public.marks for insert to authenticated
  with check (user_id = auth.uid() and can_write() and (group_id is null or is_member(group_id)));
drop policy if exists marks_change on public.marks;
create policy marks_change on public.marks for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and can_write() and (group_id is null or is_member(group_id)));
drop policy if exists marks_remove on public.marks;
create policy marks_remove on public.marks for delete to authenticated using (user_id = auth.uid());
revoke all on public.marks from anon;
grant select, insert, update, delete on public.marks to authenticated;
alter table public.marks replica identity full;
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'marks') then
    alter publication supabase_realtime add table public.marks;
  end if;
end $$;

-- ───────────────────────── v5: leaders can delete a group ─────────────────────────
-- Nobody loses their writing: every member's group notes and replies are copied back to them as private notes first.
-- Then the group, its members list, shared notes, replies and reactions are removed. Shared highlights and markup become private.
create or replace function public.delete_group(g uuid, confirm_name text) returns void
language plpgsql security definer set search_path = public as $$
declare gname text;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not is_leader(g) then raise exception 'Only a leader can delete a group'; end if;
  select name into gname from groups where id = g;
  if gname is null then raise exception 'No group like that'; end if;
  if lower(btrim(coalesce(confirm_name, ''))) <> lower(btrim(gname)) then raise exception 'Type the group name exactly to delete it'; end if;
  insert into notes (author, ref, body, created_at, updated_at)
    select n.author, n.ref, left('[' || gname || '] ' || n.body, 4000), n.created_at, n.updated_at
    from notes n where n.group_id = g and n.deleted_at is null;
  insert into notes (author, ref, body, created_at, updated_at)
    select r.author, n.ref, left('[' || gname || ', reply to ' || coalesce(p.first_name || ' ' || p.last_initial || '.', 'a note') || '] ' || r.body, 4000), r.created_at, r.updated_at
    from replies r join notes n on n.id = r.note_id left join profiles p on p.id = n.author
    where r.group_id = g and r.deleted_at is null and n.deleted_at is null;
  delete from groups where id = g;
end $$;
revoke all on function public.delete_group(uuid, text) from public, anon;
grant execute on function public.delete_group(uuid, text) to authenticated;

-- ───────────────────────── v6: lessons (prepared teaching, step by step) ─────────────────────────
-- A leader prepares a lesson as a list of steps tied to verses. Members can't see a lesson until a leader
-- starts teaching it (status 'live'); afterwards it stays as a recap (status 'done').
create table if not exists public.lessons (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  author      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title       text not null default 'Untitled lesson' check (char_length(title) between 1 and 120),
  passage     text not null default '' check (char_length(passage) <= 40),
  steps       jsonb not null default '[]'::jsonb check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) <= 60 and pg_column_size(steps) < 60000),
  status      text not null default 'draft' check (status in ('draft', 'live', 'done')),
  at          int  not null default 0 check (at >= 0 and at < 60),
  taught_at   timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists lessons_group on public.lessons (group_id, updated_at desc);
-- v3: who came, when it started and ended, answers shown on the TV, when questions close, when the recap was sent
alter table public.lessons add column if not exists meta jsonb not null default '{}'::jsonb;
alter table public.lessons drop constraint if exists lessons_meta_ok;
alter table public.lessons add constraint lessons_meta_ok check (jsonb_typeof(meta) = 'object' and pg_column_size(meta) < 40000);
alter table public.lessons enable row level security;
drop policy if exists lessons_read on public.lessons;
create policy lessons_read on public.lessons for select to authenticated
  using (is_leader(group_id) or (status <> 'draft' and is_member(group_id)));
drop policy if exists lessons_add on public.lessons;
create policy lessons_add on public.lessons for insert to authenticated
  with check (author = auth.uid() and can_write() and is_leader(group_id));
drop policy if exists lessons_change on public.lessons;
create policy lessons_change on public.lessons for update to authenticated
  using (is_leader(group_id)) with check (can_write() and is_leader(group_id));
drop policy if exists lessons_remove on public.lessons;
create policy lessons_remove on public.lessons for delete to authenticated using (is_leader(group_id));
revoke all on public.lessons from anon;
grant select, insert, update, delete on public.lessons to authenticated;

create or replace function public.lessons_guard() returns trigger language plpgsql as $$
begin
  new.id := old.id; new.group_id := old.group_id; new.created_at := old.created_at;
  if coalesce(current_setting('fs.trusted', true), '') <> '1' then new.author := old.author; end if;
  new.updated_at := now();
  if new.status = 'live' and old.status <> 'live' then new.taught_at := now(); end if;
  return new;
end $$;
drop trigger if exists lessons_guard on public.lessons;
create trigger lessons_guard before update on public.lessons for each row execute function public.lessons_guard();

-- Leader-only notes for each step (never sent to members).
create table if not exists public.lesson_private (
  lesson_id  uuid primary key references public.lessons (id) on delete cascade,
  notes      jsonb not null default '{}'::jsonb check (jsonb_typeof(notes) = 'object' and pg_column_size(notes) < 60000),
  updated_at timestamptz not null default now()
);
alter table public.lesson_private enable row level security;
drop policy if exists lesson_private_all on public.lesson_private;
create policy lesson_private_all on public.lesson_private for all to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id and is_leader(l.group_id)))
  with check (can_write() and exists (select 1 from public.lessons l where l.id = lesson_id and is_leader(l.group_id)));
revoke all on public.lesson_private from anon;
grant select, insert, update, delete on public.lesson_private to authenticated;

-- Members' answers to lesson questions (one answer per person per step; they can change it).
create table if not exists public.lesson_answers (
  lesson_id  uuid not null references public.lessons (id) on delete cascade,
  step_id    text not null check (step_id ~ '^[A-Za-z0-9_-]{1,24}$'),
  author     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  group_id   uuid references public.groups (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (lesson_id, step_id, author)
);
-- v3: a member can hide their name from the group on an answer
alter table public.lesson_answers add column if not exists anon boolean not null default false;
-- questions close when the leader says so (open_until), otherwise they stay open
create or replace function public.lesson_open(m jsonb, st text) returns boolean language sql stable as $$
  select st = 'live' or coalesce(m->>'open_until', '') !~ '^\d{4}-\d\d-\d\d' or (m->>'open_until')::timestamptz > now()
$$;
create index if not exists lesson_answers_group on public.lesson_answers (group_id);
-- v9: each answer has its own random id ("handle"). Members see the handle instead of the writer when names are hidden.
alter table public.lesson_answers add column if not exists handle uuid not null default gen_random_uuid();
do $$ begin
  -- Realtime tells every member the primary key of a removed row, so the writer can't be part of it.
  if exists (select 1 from pg_constraint where conrelid = 'public.lesson_answers'::regclass and contype = 'p'
             and array_length(conkey, 1) = 3) then
    execute (select format('alter table public.lesson_answers drop constraint %I', conname) from pg_constraint
             where conrelid = 'public.lesson_answers'::regclass and contype = 'p');
    alter table public.lesson_answers add constraint lesson_answers_one unique (lesson_id, step_id, author);
    alter table public.lesson_answers add primary key (handle);
  end if;
end $$;
-- A name is hidden when the writer chose to hide it, or the leader hid names for that question.
create or replace function public.answer_hidden(l uuid, st text, a boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select a or exists (select 1 from lessons where id = l and steps @> jsonb_build_array(jsonb_build_object('id', st, 'anon', true)));
$$;
-- What a member may see of answers with hidden names: the words, never who wrote them.
create or replace function public.hidden_answers(g uuid)
returns table (lesson_id uuid, step_id text, author uuid, handle uuid, group_id uuid, body text, anon boolean, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.lesson_id, a.step_id, a.handle, a.handle, a.group_id, a.body, true, a.created_at, a.updated_at
  from lesson_answers a join lessons l on l.id = a.lesson_id
  where l.group_id = g and is_member(g) and l.status <> 'draft' and a.author <> auth.uid()
    and answer_hidden(a.lesson_id, a.step_id, a.anon);
$$;
revoke all on function public.hidden_answers(uuid) from public, anon;
grant execute on function public.hidden_answers(uuid) to authenticated;
alter table public.lesson_answers enable row level security;
create or replace function public.lesson_answers_fill() returns trigger language plpgsql security definer set search_path = public as $$
begin
  select group_id into new.group_id from lessons where id = new.lesson_id;
  if tg_op = 'UPDATE' then new.created_at := old.created_at; new.author := old.author; new.handle := old.handle; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists lesson_answers_fill on public.lesson_answers;
create trigger lesson_answers_fill before insert or update on public.lesson_answers for each row execute function public.lesson_answers_fill();
drop policy if exists lesson_answers_read on public.lesson_answers;
create policy lesson_answers_read on public.lesson_answers for select to authenticated
  using (author = auth.uid() or exists (select 1 from public.lessons l where l.id = lesson_id and (is_leader(l.group_id)
    or (l.status <> 'draft' and is_member(l.group_id) and not answer_hidden(lesson_id, step_id, anon)))));
drop policy if exists lesson_answers_add on public.lesson_answers;
create policy lesson_answers_add on public.lesson_answers for insert to authenticated
  with check (author = auth.uid() and can_write() and exists (select 1 from public.lessons l where l.id = lesson_id and l.status <> 'draft' and is_member(l.group_id) and lesson_open(l.meta, l.status)));
drop policy if exists lesson_answers_change on public.lesson_answers;
create policy lesson_answers_change on public.lesson_answers for update to authenticated
  using (author = auth.uid()) with check (author = auth.uid() and can_write() and exists (select 1 from public.lessons l where l.id = lesson_id and lesson_open(l.meta, l.status)));
drop policy if exists lesson_answers_remove on public.lesson_answers;
create policy lesson_answers_remove on public.lesson_answers for delete to authenticated
  using (author = auth.uid() or exists (select 1 from public.lessons l where l.id = lesson_id and is_leader(l.group_id)));
revoke all on public.lesson_answers from anon;
grant select, insert, update, delete on public.lesson_answers to authenticated;

alter table public.lessons replica identity full;
alter table public.lesson_answers replica identity full;
do $$
declare t text;
begin
  foreach t in array array['lessons', 'lesson_answers'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;


-- ===================== v8: safety =====================
-- Allow the longer invite codes on existing databases too (create table if not exists doesn't update old rules).
alter table public.groups drop constraint if exists groups_code_check;
alter table public.groups add constraint groups_code_check check (code ~ '^[A-Z]{1,3}-[A-Z2-9]{4,8}$');
-- A leader can give the group a new invite code (the old link stops working).
create or replace function public.new_code(g uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  grp groups; prefix text; alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text; i int;
begin
  select * into grp from groups where id = g;
  if not found or not is_leader(g) then raise exception 'Only a leader can do that'; end if;
  prefix := split_part(grp.code, '-', 1);
  loop
    c := prefix || '-' || random_code(6);
    exit when not exists (select 1 from groups where code = c);
  end loop;
  perform set_config('fs.trusted', '1', true);
  update groups set code = c where id = g;
  perform set_config('fs.trusted', '', true);
  return c;
end $$;
revoke all on function public.new_code(uuid) from public, anon;
grant execute on function public.new_code(uuid) to authenticated;

-- Reports: any member can flag a note, reply or answer; only the group's leaders can read them.
create table if not exists public.reports (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  kind       text not null check (kind in ('note', 'reply', 'answer')),
  target     text not null check (char_length(target) between 1 and 80),
  reporter   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason     text not null check (char_length(btrim(reason)) between 1 and 500),
  created_at timestamptz not null default now(),
  resolved   boolean not null default false,
  unique (reporter, kind, target)
);
alter table public.reports enable row level security;
grant select, insert, update, delete on public.reports to authenticated;
drop policy if exists reports_add on public.reports;
create policy reports_add on public.reports for insert to authenticated
  with check (reporter = auth.uid() and is_member(group_id));
drop policy if exists reports_read on public.reports;
create policy reports_read on public.reports for select to authenticated using (is_leader(group_id));
drop policy if exists reports_resolve on public.reports;
create policy reports_resolve on public.reports for update to authenticated using (is_leader(group_id)) with check (is_leader(group_id));
drop policy if exists reports_delete on public.reports;
create policy reports_delete on public.reports for delete to authenticated using (is_leader(group_id));

-- Private video rooms: a leader may store their own Daily API key for the group.
-- Nobody can read it back from the app; only the daily-token Edge Function (service role) uses it.
create table if not exists public.group_call_keys (
  group_id uuid primary key references public.groups (id) on delete cascade,
  api_key  text not null check (char_length(api_key) between 20 and 200),
  set_by   uuid,
  set_at   timestamptz not null default now()
);
alter table public.group_call_keys enable row level security;   -- no policies on purpose
revoke all on public.group_call_keys from anon, authenticated;
create or replace function public.set_call_key(g uuid, key text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not is_leader(g) then raise exception 'Only a leader can do that'; end if;
  if key is null or btrim(key) = '' then delete from group_call_keys where group_id = g; return false; end if;
  insert into group_call_keys (group_id, api_key, set_by) values (g, btrim(key), auth.uid())
    on conflict (group_id) do update set api_key = excluded.api_key, set_by = excluded.set_by, set_at = now();
  return true;
end $$;
create or replace function public.has_call_key(g uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select is_member(g) and exists (select 1 from group_call_keys where group_id = g);
$$;
revoke all on function public.set_call_key(uuid, text) from public, anon;
revoke all on function public.has_call_key(uuid) from public, anon;
grant execute on function public.set_call_key(uuid, text), public.has_call_key(uuid) to authenticated;

-- Delete my account: removes everything you wrote. Groups you lead go to another member;
-- groups where you're the only member are deleted.
create or replace function public.delete_account_of(me uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
declare r record; heir uuid;
begin
  if me is null then raise exception 'Sign in first'; end if;
  perform set_config('fs.trusted', '1', true);
  for r in select m.group_id from members m where m.user_id = me loop
    if not exists (select 1 from members where group_id = r.group_id and user_id <> me) then
      delete from groups where id = r.group_id;
      continue;
    end if;
    select user_id into heir from members where group_id = r.group_id and user_id <> me
      order by (role = 'leader') desc, joined_at asc limit 1;
    if not exists (select 1 from members where group_id = r.group_id and user_id <> me and role = 'leader') then
      update members set role = 'leader' where group_id = r.group_id and user_id = heir;
    end if;
    update groups set created_by = heir where id = r.group_id and created_by = me;
    update lessons set author = heir where group_id = r.group_id and author = me;
  end loop;
  update groups set created_by = (select user_id from members where group_id = groups.id and user_id <> me limit 1)
    where created_by = me;
  delete from groups where created_by = me;
  delete from reactions where user_id = me;
  delete from replies where author = me;
  delete from notes where author = me;
  delete from lesson_answers where author = me;
  delete from reports where reporter = me;
  update note_history set changed_by = null where changed_by = me;
  update reply_history set changed_by = null where changed_by = me;
  update feedback set user_id = null where user_id = me;
  delete from join_attempts where user_id = me;
  update privacy set parent_ok_by = null where parent_ok_by = me;
  delete from privacy where user_id = me;
  delete from profiles where id = me;
  delete from auth.users where id = me;
  perform set_config('fs.trusted', '', true);
end $$;
revoke all on function public.delete_account_of(uuid) from public, anon, authenticated;
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  perform delete_account_of(auth.uid());
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.reports;
exception when duplicate_object or undefined_object then null; end $$;

-- Keep-awake check for the GitHub scheduled job (.github/workflows/keepalive.yml).
-- Anyone may call it; it reads nothing and returns only the number 1.
create or replace function public.keepalive() returns int
language sql stable security invoker as $$ select 1 $$;
revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;

-- ===================== v9: privacy notice, age and a parent's permission =====================
-- Fellowscript stores what people write about Scripture, which can show their religious beliefs.
-- Under GDPR that is "special category" data, so everyone agrees to the privacy notice (privacy.html)
-- before anything is saved, and a parent or guardian gives permission for anyone under consent_age().

-- Record that the signed-in person agreed to a version of the privacy notice.
-- The first time, they also give the month and year they were born. Only "old enough or not, and until when"
-- is kept, never the birth date, and it can't be changed afterwards.
create or replace function public.give_consent(notice text, birth_year int default null, birth_month int default null) returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); adult_on date; this_year int := extract(year from now())::int;
begin
  if me is null then raise exception 'Sign in first'; end if;
  if not exists (select 1 from profiles where id = me) then raise exception 'Add your name first'; end if;
  if notice is null or notice !~ '^[0-9]{4}-[0-9]{2}(-[0-9]{2})?$' then raise exception 'Unknown privacy notice version'; end if;
  if exists (select 1 from privacy where user_id = me) then
    update privacy set consent_version = notice, consent_at = now() where user_id = me;
  else
    if birth_year is null or birth_month is null or birth_month not between 1 and 12
       or birth_year not between this_year - 120 and this_year then
      raise exception 'Choose the month and year you were born';
    end if;
    -- counted from the end of the birth month, so nobody is counted as older than they are
    adult_on := (make_date(birth_year, birth_month, 1) + make_interval(years => consent_age(), months => 1))::date;
    insert into privacy (user_id, consent_version, minor_until)
      values (me, notice, case when adult_on > current_date then adult_on end);
  end if;
  return my_privacy();
end $$;

create or replace function public.my_privacy() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'consent_version', p.consent_version,
    'consent_at', p.consent_at,
    'minor', coalesce(p.minor_until > current_date, false),
    'parent_ok', p.parent_ok_at is not null,
    'can_write', can_write(),
    'consent_age', consent_age())
  from (select 1) one left join privacy p on p.user_id = auth.uid();
$$;

-- For leaders: young members of the group, and whether a parent has given permission.
create or replace function public.group_minors(g uuid)
returns table (user_id uuid, parent_ok_at timestamptz, parent_ok_note text)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.parent_ok_at, p.parent_ok_note
  from privacy p join members m on m.user_id = p.user_id and m.group_id = g
  where is_leader(g) and p.minor_until > current_date;
$$;

-- A leader records that a parent or guardian gave permission (or took it back).
-- The church keeps the signed form (parent-permission.html); the note says where.
create or replace function public.set_parent_ok(g uuid, member uuid, ok boolean, note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_leader(g) or not can_write() then raise exception 'Only a leader can do that'; end if;
  if not exists (select 1 from members where group_id = g and user_id = member) then raise exception 'That person isn''t in this group'; end if;
  if not is_minor(member) then raise exception 'This person doesn''t need a parent''s permission'; end if;
  if ok then
    if note is null or char_length(btrim(note)) < 3 then
      raise exception 'Say how the parent gave permission, for example "Signed form, kept in the church office"';
    end if;
    update privacy set parent_ok_at = now(), parent_ok_by = auth.uid(), parent_ok_note = left(btrim(note), 200) where user_id = member;
  else
    update privacy set parent_ok_at = null, parent_ok_by = null, parent_ok_note = null where user_id = member;
  end if;
end $$;

-- A parent asks for their child's account to be deleted: a leader of the child's group can do it.
create or replace function public.delete_child_account(g uuid, member uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_leader(g) or not can_write() then raise exception 'Only a leader can do that'; end if;
  if not exists (select 1 from members where group_id = g and user_id = member) then raise exception 'That person isn''t in this group'; end if;
  if not is_minor(member) then raise exception 'Only a young person''s account can be deleted this way. Adults delete their own in Group › Account.'; end if;
  perform delete_account_of(member);
end $$;

revoke all on function public.give_consent(text, int, int), public.my_privacy(), public.group_minors(uuid),
  public.set_parent_ok(uuid, uuid, boolean, text), public.delete_child_account(uuid, uuid) from public, anon;
grant execute on function public.give_consent(text, int, int), public.my_privacy(), public.group_minors(uuid),
  public.set_parent_ok(uuid, uuid, boolean, text), public.delete_child_account(uuid, uuid) to authenticated;
revoke all on function public.can_write(), public.is_minor(uuid), public.answer_hidden(uuid, text, boolean),
  public.client_ip(), public.random_code(int) from public, anon;
grant execute on function public.can_write(), public.is_minor(uuid), public.answer_hidden(uuid, text, boolean) to authenticated;

-- Feedback can be sent without signing in, so limit how much arrives in an hour.
create or replace function public.feedback_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null then
    if (select count(*) from feedback where user_id = new.user_id and created_at > now() - interval '1 hour') >= 10 then
      raise exception 'Thanks! That''s a lot of feedback for one hour. Please try again later.';
    end if;
  elsif (select count(*) from feedback where user_id is null and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Feedback is busy right now. Please try again later.';
  end if;
  return new;
end $$;
drop trigger if exists feedback_limit on public.feedback;
create trigger feedback_limit before insert on public.feedback for each row execute function public.feedback_limit();

-- ───────────────────────── v10: pen ink (v3.5) ─────────────────────────
-- A pen mark drawn on the text. It's saved beside one word (translation, verse, word number) and its points
-- are measured from that word in "em", so it lands in the right place on any screen. Live strokes and mouse
-- pointers aren't stored; they pass between members on the group's private channel (group:...), which the
-- group_presence policies above already cover. Optional: without this part, pen marks stay on each device.
create table if not exists public.ink (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  tr         text not null check (tr in ('BSB', 'KJV')),
  ref        text not null check (ref ~ '^[0-9]{1,2}\.[0-9]{1,3}\.[0-9]{1,3}$'),
  word       int  not null check (word >= 0 and word < 400),
  color      int  not null default 1 check (color between 1 and 5),
  pts        text not null check (char_length(pts) between 3 and 8000 and pts ~ '^[-0-9., ]+$'),
  group_id   uuid references public.groups (id) on delete set null,   -- null = only me
  created_at timestamptz not null default now()
);
create index if not exists ink_user on public.ink (user_id);
create index if not exists ink_group on public.ink (group_id);
alter table public.ink enable row level security;
drop policy if exists ink_read on public.ink;
create policy ink_read on public.ink for select to authenticated
  using (user_id = auth.uid() or (group_id is not null and is_member(group_id)));
drop policy if exists ink_write on public.ink;
create policy ink_write on public.ink for insert to authenticated
  with check (user_id = auth.uid() and can_write() and (group_id is null or is_member(group_id)));
drop policy if exists ink_change on public.ink;
create policy ink_change on public.ink for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and can_write() and (group_id is null or is_member(group_id)));
drop policy if exists ink_remove on public.ink;
create policy ink_remove on public.ink for delete to authenticated using (user_id = auth.uid());
revoke all on public.ink from anon;
grant select, insert, update, delete on public.ink to authenticated;

-- ───────────────────────── v11: Manuscript view for the whole group (v3.5) ─────────────────────────
-- A leader can put everyone in the group in Manuscript view. Leaders can already update their group
-- (groups_rename policy), and members see the change through the realtime groups feed.
alter table public.groups add column if not exists ms_view boolean not null default false;
alter table public.groups add column if not exists ms_set_at timestamptz;

-- ───────────────────────── v12: marking tools (v3.7) ─────────────────────────
-- Circle, Box, Underline, Highlight and Note marks. A shape covers "span" words starting at "word";
-- a note keeps its words in "body". Without this part they're saved on each device only.
alter table public.ink add column if not exists kind text not null default 'pen';
alter table public.ink add column if not exists span int not null default 1;
alter table public.ink add column if not exists body text;
alter table public.ink drop constraint if exists ink_kind_ok;
alter table public.ink add constraint ink_kind_ok check (kind in ('pen', 'c', 'b', 'u', 'h', 'n') and span between 1 and 30 and (body is null or char_length(body) <= 140));

-- ───────────────────────── v13: Circle One Word (fellowscript.org/circle) ─────────────────────────
-- Anyone can circle one word of the week's verse, with no account. Each phone or computer gets one vote
-- per week (it can change it), and each internet connection gets at most 30 votes an hour. Reasons people
-- give are hidden until you approve them: in Supabase, Table Editor › circle_votes, tick "approved".
-- Nobody can read the table directly; the page only gets totals and approved reasons.
create table if not exists public.circle_votes (
  week       date not null,
  device     uuid not null,
  word       int  not null check (word between 0 and 199),
  reason     text check (reason is null or char_length(reason) <= 140),
  approved   boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (week, device)
);
alter table public.circle_votes enable row level security;
revoke all on public.circle_votes from anon, authenticated;
create table if not exists public.circle_limits (ip text not null, hour timestamptz not null, n int not null default 0, primary key (ip, hour));
alter table public.circle_limits enable row level security;
revoke all on public.circle_limits from anon, authenticated;

create or replace function public.circle_results(p_week date) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'total',   (select count(*) from circle_votes where week = p_week),
    'counts',  coalesce((select jsonb_object_agg(word, n) from (select word, count(*) n from circle_votes where week = p_week group by word) x), '{}'::jsonb),
    'reasons', coalesce((select jsonb_agg(jsonb_build_object('w', word, 't', reason)) from (select word, reason from circle_votes where week = p_week and approved and reason is not null order by updated_at desc limit 8) y), '[]'::jsonb));
$$;

create or replace function public.circle_vote(p_week date, p_device uuid, p_word int, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_ip text := ''; k int; r text;
begin
  if p_week is null or p_week < current_date - 8 or p_week > current_date + 1 then raise exception 'That week is closed'; end if;
  if p_device is null or p_word is null or p_word < 0 or p_word > 199 then raise exception 'Pick a word first'; end if;
  r := nullif(btrim(coalesce(p_reason, '')), ''); if r is not null then r := left(r, 140); end if;
  begin v_ip := btrim(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1)); exception when others then v_ip := ''; end;
  if v_ip <> '' then
    insert into circle_limits (ip, hour, n) values (md5(v_ip), date_trunc('hour', now()), 1)
      on conflict (ip, hour) do update set n = circle_limits.n + 1 returning n into k;
    if k > 30 then raise exception 'Too many from this connection. Try again in an hour.'; end if;
  end if;
  insert into circle_votes (week, device, word, reason) values (p_week, p_device, p_word, r)
    on conflict (week, device) do update set word = excluded.word, reason = excluded.reason, updated_at = now(),
      approved = case when circle_votes.reason is not distinct from excluded.reason then circle_votes.approved else false end;
  delete from circle_limits where hour < now() - interval '1 day';
  return circle_results(p_week);
end $$;
revoke all on function public.circle_vote(date, uuid, int, text) from public;
revoke all on function public.circle_results(date) from public;
grant execute on function public.circle_vote(date, uuid, int, text) to anon, authenticated;
grant execute on function public.circle_results(date) to anon, authenticated;
