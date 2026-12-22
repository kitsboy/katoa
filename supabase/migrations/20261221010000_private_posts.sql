-- Captions are public previews. Originals are private, never public bucket URLs.
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  caption text not null check (length(trim(caption)) between 1 and 2200),
  visibility text not null check (visibility in ('public','subscribers','ppv')),
  price_sats bigint not null default 0,
  media_path text not null unique,
  created_at timestamptz not null default now(),
  is_video boolean generated always as (right(media_path,4)='.mp4') stored,
  check (case when visibility='ppv' then price_sats between 1 and 2100000000000000 else price_sats=0 end),
  check (split_part(media_path,'/',1)=creator_id::text and media_path ~ '^[a-f0-9-]+/[a-f0-9-]{36}[.](jpe?g|png|webp|mp4)$')
);
create index posts_by_creator on public.posts(creator_id,created_at desc,id desc);
alter table public.posts enable row level security;
revoke all on public.posts from public,anon,authenticated;
grant select(id,creator_id,caption,visibility,price_sats,created_at,is_video) on public.posts to anon,authenticated;
grant insert(creator_id,caption,visibility,price_sats,media_path) on public.posts to authenticated;
grant all on public.posts to service_role;
create policy previews on public.posts for select to anon,authenticated using (true);
create policy publish on public.posts for insert to authenticated with check (creator_id=auth.uid());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('post-media','post-media',false,26214400,array['image/jpeg','image/png','image/webp','video/mp4']);
create policy upload_original on storage.objects for insert to authenticated with check (
  bucket_id='post-media' and split_part(name,'/',1)=auth.uid()::text
  and name ~ '^[a-f0-9-]+/[a-f0-9-]{36}[.](jpe?g|png|webp|mp4)$'
);
-- Both retrieval paths consult the same clock and the same settled records.
create function public.can_open_post(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select from public.posts p where p.id=p_id and (
    p.visibility='public' or p.creator_id=auth.uid() or
    (p.visibility='subscribers' and exists(select from public.subscriptions s where s.creator_id=p.creator_id and s.subscriber_id=auth.uid() and s.status='active' and s.active_until>now())) or
    (p.visibility='ppv' and exists(select from public.post_unlocks u where u.user_id=auth.uid() and u.post_key=p.id::text and u.status='active' and u.price_sats=p.price_sats))
  ));
$$;
create function public.can_read_original(object_name text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select from public.posts p where p.media_path=object_name and public.can_open_post(p.id));
$$;
-- Allow the uploader to clean up rejected inserts, but never a published original.
create function public.unpublished_upload(object_name text) returns boolean language sql stable security definer set search_path='' as $$
  select split_part(object_name,'/',1)=auth.uid()::text and not exists(select from public.posts p where p.media_path=object_name);
$$;
revoke execute on function public.unpublished_upload(text) from public;
grant execute on function public.unpublished_upload(text) to authenticated,anon;
create policy cleanup_unpublished on storage.objects for delete to authenticated using (bucket_id='post-media' and public.unpublished_upload(name));
create policy protect_published on storage.objects as restrictive for delete to authenticated using (bucket_id<>'post-media' or public.unpublished_upload(name));
create policy read_original on storage.objects for select to anon,authenticated using (bucket_id='post-media' and (public.can_read_original(name) or public.unpublished_upload(name)));
create policy private_originals on storage.objects as restrictive for select to anon,authenticated using (bucket_id<>'post-media' or public.can_read_original(name) or public.unpublished_upload(name));
create function public.published_feed(p_creator uuid,p_before timestamptz default null,p_before_id uuid default null)
returns setof public.posts language sql stable security definer set search_path='' as $$
  select p.id,p.creator_id,p.caption,p.visibility,p.price_sats,
    case when public.can_open_post(p.id) then p.media_path end,p.created_at,p.is_video
  from public.posts p where p.creator_id=p_creator and (p_before is null or (p.created_at,p.id)<(p_before,p_before_id))
  order by p.created_at desc,p.id desc limit 24;
$$;
revoke execute on function public.published_feed(uuid,timestamptz,uuid), public.can_open_post(uuid),public.can_read_original(text) from public;
grant execute on function public.published_feed(uuid,timestamptz,uuid), public.can_open_post(uuid),public.can_read_original(text) to anon,authenticated,service_role;
-- Reports are visible only to moderation staff; never return reporter identities.
create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (creator_id<>reporter_id)
);
create unique index reports_once on public.content_reports(reporter_id,creator_id,coalesce(post_id,creator_id));
alter table public.content_reports enable row level security;
revoke all on public.content_reports from public,anon,authenticated;
grant insert(creator_id,post_id) on public.content_reports to authenticated;
grant all on public.content_reports to service_role;
create policy report_own on public.content_reports for insert to authenticated with check (
  reporter_id=auth.uid() and (post_id is null or exists(select from public.posts p where p.id=content_reports.post_id and p.creator_id=content_reports.creator_id))
);
