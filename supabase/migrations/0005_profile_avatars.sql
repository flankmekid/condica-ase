-- 0005_profile_avatars.sql
-- Adds profile picture (avatar_path) support on profiles + Supabase Storage 'avatars' bucket.

alter table public.profiles
  add column if not exists avatar_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = true,
      file_size_limit = 524288,
      allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'];

drop policy if exists avatars_select on storage.objects;
create policy avatars_select on storage.objects for select to authenticated, anon
  using (bucket_id = 'avatars');

drop policy if exists avatars_insert on storage.objects;
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists avatars_update on storage.objects;
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Return avatar_path in group member & join request listings
drop function if exists public.list_group_members(uuid);
create function public.list_group_members(p_group_id uuid)
returns table (
  user_id uuid,
  display_name text,
  email text,
  avatar_path text,
  role text,
  is_admin boolean,
  joined_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_group_member(p_group_id) then
    raise exception 'Access denied.';
  end if;
  return query
  select
    gm.user_id,
    p.display_name,
    coalesce(u.email, '')::text as email,
    p.avatar_path,
    gm.role,
    p.is_admin,
    gm.joined_at
  from public.group_memberships gm
  join public.profiles p on p.id = gm.user_id
  left join auth.users u on u.id = gm.user_id
  where gm.group_id = p_group_id
  order by
    case gm.role
      when 'sef_de_serie' then 0
      when 'sef_de_grupa' then 1
      when 'editor' then 2
      else 3
    end,
    lower(p.display_name);
end;
$$;

drop function if exists public.list_group_join_requests(uuid);
create function public.list_group_join_requests(p_group_id uuid)
returns table (
  id uuid,
  group_id uuid,
  user_id uuid,
  display_name text,
  email text,
  avatar_path text,
  note text,
  status text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_group(p_group_id) then
    raise exception 'Access denied.';
  end if;
  return query
  select
    gjr.id,
    gjr.group_id,
    gjr.user_id,
    p.display_name,
    coalesce(u.email, '')::text as email,
    p.avatar_path,
    gjr.note,
    gjr.status,
    gjr.created_at
  from public.group_join_requests gjr
  join public.profiles p on p.id = gjr.user_id
  left join auth.users u on u.id = gjr.user_id
  where gjr.group_id = p_group_id
    and gjr.status = 'pending'
  order by gjr.created_at asc;
end;
$$;

grant execute on function
  public.list_group_members(uuid),
  public.list_group_join_requests(uuid)
to authenticated;
