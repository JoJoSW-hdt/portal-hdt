-- Community activity EXP rewards, enforced by PostgreSQL (not the client).
-- One post = +2 EXP to its author; one heart per distinct member/post = +2 EXP
-- to the post author. Comments and self-hearts never award EXP.

alter table public.member_exp_transactions
  drop constraint if exists member_exp_transactions_source_type_check;

alter table public.member_exp_transactions
  add constraint member_exp_transactions_source_type_check
  check (source_type in (
    'manual', 'badge', 'adjustment', 'daily_pass', 'raid',
    'community_post', 'community_post_heart'
  ));

-- The ledger's idempotency key survives deletion/re-addition of a reaction.
create unique index if not exists member_exp_community_activity_once
  on public.member_exp_transactions(member_id, source_type, source_key)
  where source_type in ('community_post', 'community_post_heart')
    and source_key is not null;

-- Keep trigger functions outside exposed schemas. SECURITY DEFINER is needed
-- only for the internal ledger write; callers cannot invoke these functions.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.award_community_post_exp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.profiles p
    where p.id = new.author_id
      and p.status = 'approved'
  ) then
    insert into public.member_exp_transactions
      (member_id, amount, source_type, source_key, reason, created_by)
    values
      (new.author_id, 2, 'community_post', 'post:' || new.id::text,
       'EXP por compartilhar uma publicação na comunidade', null)
    on conflict (member_id, source_type, source_key)
      where source_type in ('community_post', 'community_post_heart')
        and source_key is not null
      do nothing;
  end if;

  return new;
end;
$$;

create or replace function private.award_community_heart_exp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post_author uuid;
begin
  -- The community currently supports only the heart reaction.
  if new.reaction <> 'heart' then
    return new;
  end if;

  select cp.author_id
    into v_post_author
  from public.community_posts cp
  where cp.id = new.post_id;

  -- Never reward a self-reaction, missing post, or unapproved recipient.
  if v_post_author is null
     or v_post_author = new.member_id
     or not exists (
       select 1 from public.profiles p
       where p.id = v_post_author and p.status = 'approved'
     ) then
    return new;
  end if;

  insert into public.member_exp_transactions
    (member_id, amount, source_type, source_key, reason, created_by)
  values
    (v_post_author, 2, 'community_post_heart',
     'heart:' || new.post_id::text || ':' || new.member_id::text,
     'EXP por receber um coração em uma publicação', null)
  on conflict (member_id, source_type, source_key)
    where source_type in ('community_post', 'community_post_heart')
      and source_key is not null
    do nothing;

  return new;
end;
$$;

revoke all on function private.award_community_post_exp() from public, anon, authenticated;
revoke all on function private.award_community_heart_exp() from public, anon, authenticated;

drop trigger if exists community_post_award_exp on public.community_posts;
create trigger community_post_award_exp
after insert on public.community_posts
for each row execute function private.award_community_post_exp();

drop trigger if exists community_post_heart_award_exp on public.community_post_reactions;
create trigger community_post_heart_award_exp
after insert on public.community_post_reactions
for each row execute function private.award_community_heart_exp();
