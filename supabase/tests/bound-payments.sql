-- Disposable local DB after migrations. Requires two test profiles. Never calls a provider.
begin;
select set_config('test.creator',(select id::text from profiles order by id limit 1),true);
select set_config('test.fan',(select id::text from profiles order by id offset 1 limit 1),true);
select set_config('request.jwt.claim.sub',current_setting('test.creator'),true);
set local role authenticated;
insert into creator_destinations(creator_id,rail,destination,enabled) values(auth.uid(),'btcpay','fixture',true);
do $$ begin
  begin
    update creator_destinations set verified=true;
    raise exception 'self verification allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform settle_bound_payment('{}');
    raise exception 'browser settlement allowed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.fan'),true);
do $$ begin
  update creator_destinations set enabled=false where destination='fixture';
  if found then raise exception 'another profile controlled destination'; end if;
end $$;
reset role;
update creator_destinations set verified=true where destination='fixture';
insert into creator_destinations(creator_id,rail,destination,enabled,verified)
select current_setting('test.creator')::uuid,'onchain','bc1'||repeat(x,39),true,true from unnest(array['a','c']) x;
insert into posts(creator_id,caption,visibility,price_sats,media_path)
select current_setting('test.creator')::uuid,'fixture-'||x,'ppv',12345,current_setting('test.creator')||'/'||gen_random_uuid()||'.jpg'
from unnest(array['btcpay','onchain']) x;
set local role service_role;
do $$
declare
  c uuid := current_setting('test.creator')::uuid;
  f uuid := current_setting('test.fan')::uuid;
  product uuid;
  method text;
  category text;
  dest text;
  expected bigint;
  proof jsonb;
  initial_term timestamptz;
begin
  begin
    insert into bound_payments(rail,reference,creator_id,destination,fan_id,kind,tier_id,expires_at)
    values('btcpay','wrong-tier',c,'fixture',f,'subscription','unknown',now()+interval '1 day');
    raise exception 'accepted unknown tier';
  exception when raise_exception then if sqlerrm <> 'product unavailable' then raise; end if; end;
  begin
    insert into bound_payments(rail,reference,creator_id,destination,fan_id,kind,tier_id,expires_at)
    values('btcpay','wrong-owner',f,'fixture',c,'subscription','supporter',now()+interval '1 day');
    raise exception 'accepted another creator destination';
  exception when raise_exception then if sqlerrm <> 'destination unavailable' then raise; end if; end;
  foreach method in array array['btcpay','onchain'] loop
    foreach category in array array['subscription','ppv'] loop
      product := (select id from posts where caption='fixture-'||method and category='ppv');
      dest := case when method='btcpay' then 'fixture' else 'bc1'||repeat(case when category='subscription' then 'a' else 'c' end,39) end;
      expected := case when category='subscription' then 21000 else 12345 end;
      if quote_access(c,f,method,dest,case when category='subscription' then 'supporter' end,product) is distinct from expected
        then raise exception 'invalid quote'; end if;
      insert into bound_payments(rail,reference,creator_id,destination,fan_id,kind,tier_id,post_id,expires_at)
      values(method,category,c,dest,f,category,case when category='subscription' then 'supporter' end,product,now()+interval '1 day');
      proof := jsonb_build_object('rail',method,'reference',category,'destination',dest,'sats',expected);
      if method='onchain' then
        proof := proof||jsonb_build_object('txid',repeat(right(dest,1),64),'seen_at',now(),'confirmations',1);
        if settle_bound_payment(proof)<>'rejected' then raise exception 'accepted one confirmation'; end if;
        proof := proof||jsonb_build_object('confirmations',2);
      end if;
      if settle_bound_payment(proof||' {"sats":1}'::jsonb)<>'rejected' then raise exception 'accepted wrong amount'; end if;
      if settle_bound_payment(proof||' {"destination":"other"}'::jsonb)<>'rejected' then raise exception 'accepted wrong payee'; end if;
      if settle_bound_payment(proof)<>'settled' then raise exception 'did not settle % %',method,category; end if;
      if settle_bound_payment(proof)<>'duplicate' then raise exception 'duplicate'; end if;
      if category='ppv' then
        if not exists(select from post_unlocks where user_id=f and post_key=product::text and status='active' and price_sats=expected)
          then raise exception 'missing unlock'; end if;
      else
        if not exists(select from subscriptions where subscriber_id=f and creator_id=c and status='active' and price_sats=expected
          and active_until=coalesce(initial_term,now())+interval '30 days') then raise exception 'wrong term'; end if;
        initial_term := now()+interval '30 days';
      end if;
    end loop;
  end loop;
end $$;
reset role;
update subscriptions set status='cancelled' where subscriber_id=current_setting('test.fan')::uuid;
do $$ begin
  if settle_bound_payment('{"rail":"btcpay","reference":"subscription","destination":"fixture","sats":21000}') <> 'duplicate'
     or exists(select from subscriptions where subscriber_id=current_setting('test.fan')::uuid and status='active') then
    raise exception 'old invoice reactivated cancelled subscription';
  end if;
end $$;
rollback;
