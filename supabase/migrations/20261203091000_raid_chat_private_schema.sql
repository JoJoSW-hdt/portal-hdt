create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_raid_chat_participant()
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

revoke all on function private.is_raid_chat_participant() from public, anon;
grant execute on function private.is_raid_chat_participant() to authenticated;

drop policy if exists "Raid participants can read chat" on public.raid_chat_messages;
create policy "Raid participants can read chat"
  on public.raid_chat_messages
  for select
  to authenticated
  using ((select private.is_raid_chat_participant()));

drop policy if exists "Raid participants can send chat messages" on public.raid_chat_messages;
create policy "Raid participants can send chat messages"
  on public.raid_chat_messages
  for insert
  to authenticated
  with check (
    sender_id = (select auth.uid())
    and (select private.is_raid_chat_participant())
    and char_length(trim(content)) between 1 and 1000
  );

drop function if exists public.is_raid_chat_participant();