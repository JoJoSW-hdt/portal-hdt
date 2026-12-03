-- Increase the first boss durability while preserving any damage already dealt.
update public.raid_boss_progress
set hp = hp + (10000 - max_hp),
    max_hp = 10000
where boss_index = 1
  and defeated_at is null
  and max_hp < 10000;
