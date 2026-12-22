-- Staged only. The Pages verifier is the sole writer. Never backfill from
-- profiles.nostr_pubkey or any user-editable profile verification flag.
create table public.nip05_claims (
  proof_id text primary key check (proof_id ~ '^[0-9a-f]{64}$'),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (name ~ '^[a-z0-9_.-]{1,63}$' and name not in ('_', 'katoa', '__proto__', 'constructor')),
  pubkey text not null check (pubkey ~ '^[0-9a-f]{64}$' and pubkey <> '8d4ae39ad6906e272e778772253b59b9ae8712871043807f4655960fec0e4420'),
  verified_at timestamptz not null default now(),
  revoked_at timestamptz
);
alter table public.nip05_claims enable row level security;
revoke all on public.nip05_claims from public, anon, authenticated;
create unique index nip05_active_name on public.nip05_claims(name) where revoked_at is null;
create unique index nip05_active_owner on public.nip05_claims(owner_id) where revoked_at is null;

-- Keep spent proof IDs after renames; changing back must not revive an old key.
create function public.revoke_renamed_nip05() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.nip05_claims set revoked_at = now() where owner_id = old.id and revoked_at is null;
  return new;
end;
$$;
revoke all on function public.revoke_renamed_nip05() from public, anon, authenticated;
create trigger nip05_rename after update of username on public.profiles
for each row when (old.username is distinct from new.username) execute function public.revoke_renamed_nip05();

-- First claim only. Rotation requires explicit operator revocation.
create function public.claim_nip05(p_owner uuid, p_name text, p_pubkey text, p_event text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.profiles where id = p_owner and username = p_name for update;
  if not found then return false; end if;
  insert into public.nip05_claims (proof_id, owner_id, name, pubkey)
  values (p_event, p_owner, p_name, p_pubkey) on conflict do nothing;
  return found;
end;
$$;
create function public.resolve_nip05(p_name text) returns text
language sql stable security definer set search_path = '' as $$
  select c.pubkey from public.nip05_claims c
  join public.profiles p on p.id = c.owner_id and p.username = c.name
  where c.name = p_name and c.revoked_at is null and c.verified_at is not null;
$$;
revoke all on function public.claim_nip05(uuid,text,text,text), public.resolve_nip05(text) from public, anon, authenticated;
grant execute on function public.claim_nip05(uuid,text,text,text), public.resolve_nip05(text) to service_role;
