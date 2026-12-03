-- Update the Christmas Raid boss roster and connect the artwork already stored in the repository.
-- Preserve each boss slot's current/max HP, weakness, and defeat state.
update public.raid_boss_progress
set boss_name = 'Rathalos',
    art_url = '/assets/raid/bosses/MH4U-Rathalos_Render.png'
where boss_index = 1;

update public.raid_boss_progress
set boss_name = 'Sephiroth',
    art_url = '/assets/raid/bosses/1200px-Sephiroth_SSBU.png'
where boss_index = 2;

update public.raid_boss_progress
set boss_name = 'Ganon',
    art_url = '/assets/raid/bosses/Ganon_render_Hyrule_Warriors_Legends.png'
where boss_index = 3;

update public.raid_boss_progress
set boss_name = 'Abyss',
    art_url = '/assets/raid/bosses/Abyss.webp'
where boss_index = 4;
