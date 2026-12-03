create table if not exists public.raid_chat_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists raid_chat_messages_created_at_idx
  on public.raid_chat_messages(created_at desc);
create index if not exists raid_chat_messages_sender_idx
  on public.raid_chat_messages(sender_id);

alter table public.raid_chat_messages enable row level security;
revoke all on public.raid_chat_messages from anon, authenticated;
grant select, insert on public.raid_chat_messages to authenticated;

create or replace function public.is_raid_chat_participant()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.raid_registrations r
      join public.profiles p on p.id = r.user_id
      where r.user_id = auth.uid()
        and p.status = 'approved'
    );
$$;

revoke all on function public.is_raid_chat_participant() from public, anon;
grant execute on function public.is_raid_chat_participant() to authenticated;

drop policy if exists "Raid participants can read chat" on public.raid_chat_messages;
create policy "Raid participants can read chat"
  on public.raid_chat_messages
  for select
  to authenticated
  using ((select public.is_raid_chat_participant()));

drop policy if exists "Raid participants can send chat messages" on public.raid_chat_messages;
create policy "Raid participants can send chat messages"
  on public.raid_chat_messages
  for insert
  to authenticated
  with check (
    sender_id = (select auth.uid())
    and (select public.is_raid_chat_participant())
    and char_length(trim(content)) between 1 and 1000
  );
