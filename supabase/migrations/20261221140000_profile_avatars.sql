-- Profile pictures (ADR 0007): initials by default, an emoji, or (adults only) a small photo.
--
-- Photos live in the private "avatars" storage bucket, one folder per person (<user id>/...).
-- Signed-in members can see them; only the person can add, replace or remove their own; children
-- can't upload at all (no photos of minors). Visitors who aren't signed in see nothing.

alter table hub.profiles
  add column avatar_emoji text
    check (avatar_emoji is null or char_length(avatar_emoji) between 1 and 16),
  add column avatar_path text,
  add constraint profiles_avatar_path_own_folder
    check (avatar_path is null or avatar_path like id::text || '/%'),
  add constraint profiles_no_child_photos
    check (avatar_path is null or kind = 'member');

comment on column hub.profiles.avatar_emoji is 'Optional emoji shown instead of initials.';
comment on column hub.profiles.avatar_path is
  'Optional photo in the private avatars bucket, inside the person''s own folder. Adults only.';

grant update (avatar_emoji, avatar_path) on hub.profiles to authenticated;

-- The bucket: private, small images only (the app shrinks photos to about 20 KB first).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 262144, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- True when the signed-in person is an adult member (children may not upload photos).
create function hub_internal.is_adult_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from hub.profiles where id = (select auth.uid()) and kind = 'member'
  );
$$;
revoke all on function hub_internal.is_adult_member() from public, anon;
grant execute on function hub_internal.is_adult_member() to authenticated, service_role;

create policy "Members see profile photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars');

create policy "Adults add photos to their own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select hub_internal.is_adult_member())
  );

create policy "Adults replace photos in their own folder" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select hub_internal.is_adult_member())
  );

create policy "People remove photos from their own folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
