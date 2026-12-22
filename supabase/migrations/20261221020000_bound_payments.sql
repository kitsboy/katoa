-- Staged only. No provider credentials, invoice creation or wallet operations.
-- A creator can propose and pause a destination; a trusted provisioner must
-- independently establish ownership (and address freshness) before approval.
create table public.creator_destinations (
  creator_id uuid not null references public.profiles(id),
  rail text not null check (rail in ('btcpay','onchain')),
  destination text not null check (destination ~ '^[A-Za-z0-9_-]{1,128}$'),
  enabled boolean not null default false,
  verified boolean not null default false,
  primary key (creator_id,rail,destination),
  check (rail <> 'onchain' or destination ~ '^bc1[ac-hj-np-z02-9]{39,59}$')
);
create unique index one_verified_owner on public.creator_destinations(rail,destination) where verified;
alter table public.creator_destinations enable row level security;
revoke all on public.creator_destinations from public,anon,authenticated,service_role;
grant select,insert(creator_id,rail,destination,enabled),update(enabled) on public.creator_destinations to authenticated;
grant select,insert,update(verified) on public.creator_destinations to service_role;
create policy manage_destinations on public.creator_destinations for all to authenticated
  using (creator_id = (select auth.uid())) with check (creator_id = (select auth.uid()));

-- Only a trusted issuer can bind a verified provider invoice or a fresh address
-- to an authenticated fan. Old browser-created pending rows are NOT intents.
create table public.bound_payments (
  rail text not null,
  reference text not null check (reference ~ '^[A-Za-z0-9_-]{1,128}$'),
  creator_id uuid not null,
  destination text not null,
  fan_id uuid not null references public.profiles(id),
  kind text not null check (kind in ('subscription','ppv','gift','tip','zap')),
  tier_id text,
  post_id uuid references public.posts(id),
  transaction_id uuid unique references public.transactions(id),
  price_sats bigint not null check (price_sats between 1 and 2100000000000000),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  settled_at timestamptz,
  txid text unique check (txid ~ '^[0-9a-f]{64}$'),
  confirmations integer,
  primary key (rail,reference),
  foreign key (creator_id,rail,destination) references public.creator_destinations,
  check (fan_id <> creator_id and expires_at > created_at and isfinite(expires_at)),
  check ((kind='subscription') = (tier_id is not null)),
  check ((kind='ppv') = (post_id is not null)),
  check ((kind in ('gift','tip','zap')) = (transaction_id is not null)),
  check (rail <> 'onchain' or price_sats >= 1000)
);
create unique index never_reuse_receive_address on public.bound_payments(destination) where rail='onchain';
alter table public.bound_payments enable row level security;
revoke all on public.bound_payments from public,anon,authenticated,service_role;
grant select,insert(rail,reference,creator_id,destination,fan_id,kind,tier_id,post_id,transaction_id,expires_at)
  on public.bound_payments to service_role;
revoke insert,update,delete on public.subscriptions,public.post_unlocks,public.payment_events from public,anon,authenticated;
-- A simple filtered view can still be automatically updatable as its owner.
revoke insert,update,delete on public.post_unlocks_for_user from public,anon,authenticated;
-- Do not allow a pending browser record to reserve a settlement proof.
create policy pending_without_proof on public.transactions as restrictive for insert to authenticated
  with check (status='pending' and txid is null and confirmed_at is null and external_id is null);

create function public.bound_price(p public.bound_payments) returns bigint
language plpgsql set search_path='' as $$
declare price bigint;
begin
  perform 1 from public.creator_destinations d where d.creator_id=p.creator_id and d.rail=p.rail
    and d.destination=p.destination and d.enabled and d.verified for share;
  if not found then raise exception 'destination unavailable'; end if;
  if p.kind='subscription' then
    price := case p.tier_id when 'supporter' then 21000 when 'patron' then 42000 when 'champion' then 105000 end;
  elsif p.kind='ppv' then
    select price_sats into price from public.posts where id=p.post_id and creator_id=p.creator_id and visibility='ppv' for share;
  else
    select t.amount_sats into price from public.transactions t join public.wishlists w on w.id=t.wishlist_id
      where t.id=p.transaction_id and w.creator_id=p.creator_id and t.status='pending' and t.txid is null
      and (t.item_id is null or exists(select from public.wishlist_items i where i.id=t.item_id and i.wishlist_id=w.id))
      for update of t,w;
  end if;
  if price is null or price <= 0 then raise exception 'product unavailable'; end if;
  return price;
end $$;
revoke all on function public.bound_price(public.bound_payments) from public,anon,authenticated;

-- A trusted adapter can quote before requesting an invoice. No amount,
-- destination override or beneficiary metadata is accepted from the buyer.
create function public.quote_access(p_creator uuid,p_fan uuid,p_rail text,p_destination text,
  p_tier text default null,p_post uuid default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare p public.bound_payments;
begin
  if p_fan is null or p_creator is null or p_fan=p_creator or (p_tier is null)=(p_post is null)
    or not exists(select from public.profiles where id=p_fan) then raise exception 'invalid order'; end if;
  p.creator_id:=p_creator; p.rail:=p_rail; p.destination:=p_destination;
  p.kind:=case when p_post is null then 'subscription' else 'ppv' end;
  p.tier_id:=p_tier; p.post_id:=p_post;
  p.price_sats:=public.bound_price(p);
  if p_rail='onchain' and (p.price_sats<1000 or exists(select from public.bound_payments where rail='onchain' and destination=p_destination)) then
    raise exception 'unsupported on-chain order';
  end if;
  return p.price_sats;
end $$;
revoke all on function public.quote_access(uuid,uuid,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.quote_access(uuid,uuid,text,text,text,uuid) to service_role;

create function public.price_bound_payment() returns trigger language plpgsql security definer set search_path='' as $$
begin
  new.price_sats := public.bound_price(new);
  return new;
end $$;
revoke all on function public.price_bound_payment() from public,anon,authenticated;
create trigger set_server_price before insert on public.bound_payments for each row execute function public.price_bound_payment();

-- All evidence, entitlement and gift writes commit or roll back together.
-- The retained intent is the replay ledger even after renewal or cancellation.
create function public.settle_bound_payment(proof jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare
  p public.bound_payments;
  hash text := proof->>'txid';
  receipt text;
  seen timestamptz;
  depth integer;
  gift public.transactions;
begin
  select * into p from public.bound_payments where rail=proof->>'rail' and reference=proof->>'reference' for update;
  if not found or p.destination is distinct from proof->>'destination'
    or p.price_sats::text is distinct from proof->>'sats' then return 'rejected'; end if;
  if p.settled_at is not null then
    return case when hash is not distinct from p.txid then 'duplicate' else 'rejected' end;
  end if;
  if p.expires_at <= now() or public.bound_price(p) <> p.price_sats then return 'rejected'; end if;
  if p.rail='onchain' then
    seen := (proof->>'seen_at')::timestamptz;
    depth := (proof->>'confirmations')::integer;
    if hash is null or depth is null or depth < 2 or seen is null or seen < p.created_at
       or seen > now() or seen >= p.expires_at then return 'rejected'; end if;
  end if;
  receipt := case when p.rail='onchain' then 'onchain:'||hash else p.reference end;
  if exists(select from public.transactions where txid=hash or (provider='btcpay' and external_id=receipt))
    or exists(select from public.subscriptions where invoice_id=receipt)
    or exists(select from public.post_unlocks where invoice_id=receipt) then return 'rejected'; end if;

  update public.bound_payments set settled_at=now(), txid=hash, confirmations=depth
    where rail=p.rail and reference=p.reference;
  if p.kind='subscription' then
    insert into public.subscriptions as s(subscriber_id,creator_id,tier_id,price_sats,status,invoice_id,active_until)
    values (p.fan_id,p.creator_id,p.tier_id,p.price_sats,'active',receipt,now()+interval '30 days')
    on conflict (subscriber_id,creator_id) do update set tier_id=excluded.tier_id,price_sats=excluded.price_sats,
      status='active',invoice_id=receipt,updated_at=now(),
      active_until=greatest(now(),case when s.status='active' then s.active_until end)+interval '30 days';
  elsif p.kind='ppv' then
    insert into public.post_unlocks(user_id,post_key,price_sats,status,invoice_id)
    values (p.fan_id,p.post_id::text,p.price_sats,'active',receipt)
    on conflict (user_id,post_key) do update set status='active',price_sats=excluded.price_sats,
      invoice_id=receipt,expires_at=null,updated_at=now();
  else
    update public.transactions set status='confirmed',confirmed_at=now(),txid=hash,provider=p.rail,external_id=receipt
      where id=p.transaction_id and status='pending' returning * into strict gift;
    insert into public.payment_events(id,transaction_id,provider,event_type,state,amount_sats,external_id,confirmations)
      values (p.rail||':'||p.reference,gift.id,p.rail,'settlement','settled',p.price_sats,receipt,depth);
    perform public.recompute_funding_totals(gift.wishlist_id,gift.item_id);
  end if;
  return 'settled';
end $$;
revoke all on function public.settle_bound_payment(jsonb) from public,anon,authenticated;
grant execute on function public.settle_bound_payment(jsonb) to service_role;
