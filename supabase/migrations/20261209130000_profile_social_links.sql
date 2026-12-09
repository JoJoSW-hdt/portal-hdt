-- Optional social links for public member profiles.
alter table public.profiles
  add column if not exists social_links jsonb not null default '{}'::jsonb;

revoke select on table public.profiles from anon;
grant select (
  id, username, display_name, avatar_url, role, status, created_at,
  discord_handle, tagline, community_rank_id, featured_badge_ids, social_links
) on table public.profiles to anon;

create or replace function public.update_my_public_profile(
  p_discord_handle text,
  p_tagline text,
  p_avatar_url text,
  p_social_links jsonb
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_avatar_prefix text;
  v_social_key text;
  v_social_url text;
  v_clean_social_links jsonb := '{}'::jsonb;
begin
  if auth.uid() is null then
    raise exception 'Faça login para editar o perfil.';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'approved'
  ) then
    raise exception 'Somente membros aprovados podem editar o perfil.';
  end if;

  if char_length(coalesce(p_discord_handle, '')) > 40 then
    raise exception 'Nick do Discord muito longo.';
  end if;
  if char_length(coalesce(p_tagline, '')) > 120 then
    raise exception 'Frase de efeito muito longa.';
  end if;

  if p_avatar_url is not null and p_avatar_url <> '' then
    v_avatar_prefix := 'https://vbgghmyboyxtmpxnvmvw.supabase.co/storage/v1/object/public/portal-assets/avatars/' || auth.uid()::text || '/';
    if left(p_avatar_url, char_length(v_avatar_prefix)) <> v_avatar_prefix
      or char_length(p_avatar_url) <= char_length(v_avatar_prefix)
      or position('?' in p_avatar_url) > 0
      or position('#' in p_avatar_url) > 0 then
      raise exception 'A foto de perfil deve ser enviada para a pasta de avatares da sua própria conta.';
    end if;
  end if;

  if p_social_links is not null and jsonb_typeof(p_social_links) <> 'object' then
    raise exception 'As redes sociais precisam ser informadas em formato válido.';
  end if;

  for v_social_key, v_social_url in
    select key, value from jsonb_each_text(coalesce(p_social_links, '{}'::jsonb))
  loop
    if v_social_key not in ('youtube','instagram','twitch','facebook','x','website') then
      raise exception 'Rede social não permitida.';
    end if;
    v_social_url := trim(v_social_url);
    if char_length(v_social_url) > 300 then
      raise exception 'O link de uma rede social ultrapassa 300 caracteres.';
    end if;
    if v_social_url <> '' then
      if left(lower(v_social_url), 8) <> 'https://' then
        raise exception 'Informe links seguros iniciados por https://.';
      end if;
      v_clean_social_links := v_clean_social_links || jsonb_build_object(v_social_key, v_social_url);
    end if;
  end loop;

  update public.profiles
  set discord_handle = trim(coalesce(p_discord_handle, '')),
      tagline = trim(coalesce(p_tagline, '')),
      avatar_url = nullif(p_avatar_url, ''),
      social_links = v_clean_social_links,
      updated_at = now()
  where id = auth.uid();

  if not found then
    raise exception 'Perfil não encontrado.';
  end if;
end;
$function$;

revoke all on function public.update_my_public_profile(text,text,text,jsonb) from public, anon;
grant execute on function public.update_my_public_profile(text,text,text,jsonb) to authenticated;
