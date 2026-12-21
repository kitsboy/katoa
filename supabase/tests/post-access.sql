-- Disposable local database only. Two existing test profiles are required.
begin;
select set_config('test.creator',(select id::text from profiles order by id limit 1),true);
select set_config('test.fan',(select id::text from profiles order by id offset 1 limit 1),true);
do $$ begin if current_setting('test.fan') = '' then raise exception 'Need two test profiles'; end if; end $$;
insert into posts(creator_id,caption,visibility,price_sats,media_path)
select current_setting('test.creator')::uuid, 'Test', v, case when v='ppv' then 150 else 0 end, current_setting('test.creator')||'/'||gen_random_uuid()||'.jpg'
from unnest(array['public','subscribers','ppv']) v;
insert into storage.objects(bucket_id,name) select 'post-media',media_path from posts where caption='Test';
create function pg_temp.check_count(n integer) returns void language plpgsql as $$ begin
if (select count(*) from published_feed(current_setting('test.creator')::uuid) where media_path is not null) <> n or (select count(*) from storage.objects where bucket_id='post-media') <> n then raise exception 'Expected % accessible posts and files',n; end if; end $$;
set local role anon;
select pg_temp.check_count(1);
reset role;
select set_config('request.jwt.claim.sub',current_setting('test.fan'),true);
set local role authenticated;
select pg_temp.check_count(1);
reset role;
insert into subscriptions(subscriber_id,creator_id,tier_id,price_sats,status,active_until) values (current_setting('test.fan')::uuid,current_setting('test.creator')::uuid,'monthly',200,'active',now()+interval '30 days');
set local role authenticated;
select pg_temp.check_count(2);
reset role;
insert into post_unlocks(user_id,post_key,price_sats,status) select current_setting('test.fan')::uuid,id::text,150,'active' from posts where visibility='ppv' and caption='Test';
set local role authenticated;
select pg_temp.check_count(3);
reset role;
update subscriptions set active_until=now() where subscriber_id=current_setting('test.fan')::uuid;
set local role authenticated;
select pg_temp.check_count(2);
reset role;
update post_unlocks set status='refunded' where user_id=current_setting('test.fan')::uuid;
set local role authenticated;
select pg_temp.check_count(1);
select set_config('request.jwt.claim.sub',current_setting('test.creator'),true);
select pg_temp.check_count(3);
insert into storage.objects(bucket_id,name) values ('post-media',auth.uid()::text||'/'||gen_random_uuid()||'.jpg');
do $$ declare removed integer; begin
  delete from storage.objects where bucket_id='post-media';
  get diagnostics removed = row_count;
  if removed <> 1 then raise exception 'Only the unused upload may be removed'; end if;
end $$;
select pg_temp.check_count(3);
-- Publish as the signed-in owner. All inserts share the transaction timestamp.
insert into storage.objects(bucket_id,name)
select 'post-media',auth.uid()::text||'/'||gen_random_uuid()||'.jpg' from generate_series(1,24);
insert into posts(creator_id,caption,visibility,media_path)
select auth.uid(),'Boundary','public',name from storage.objects o
where bucket_id='post-media' and public.unpublished_upload(o.name);
do $$ declare edge record; n integer; begin
  select * into edge from public.published_feed(auth.uid()) offset 23 limit 1;
  select count(*) into n from public.published_feed(auth.uid(),edge.created_at,edge.id);
  if n <> 3 then raise exception 'Lost equal-timestamp rows, second page: %',n; end if;
end $$;
rollback;
