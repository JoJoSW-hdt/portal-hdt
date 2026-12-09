-- Keep existing public member-card featured badge data readable anonymously.
grant select (featured_badge_ids) on table public.profiles to anon;
