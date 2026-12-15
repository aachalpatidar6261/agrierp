-- ============================================================================
-- Kisan Khata (FarmLedger) — Zero-Knowledge Encrypted Hybrid Cloud Schema
-- Target: Supabase (PostgreSQL 15+)
--
-- PRIVACY GUARANTEE:
--   All farmer income, expenses, crop quantities, mandi rates, buyer names,
--   and Godam balances are encrypted client-side (AES-256-GCM + PBKDF2-SHA256)
--   BEFORE leaving the user's mobile device.
--   Postgres / Supabase admins CANNOT read any financial or farm data.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Encrypted Farm Vaults (One zero-knowledge snapshot envelope per device/user)
create table if not exists public.kisan_encrypted_vaults (
  id uuid primary key default gen_random_uuid(),
  device_id text not null unique,
  owner_uid uuid references auth.users(id) on delete cascade,
  schema_version integer not null default 2,

  -- Client-side KDF & Cipher Metadata (no secret keys ever stored)
  kdf_algo text not null default 'PBKDF2-SHA256',
  kdf_iterations integer not null default 210000,
  salt_b64 text not null,
  cipher_algo text not null default 'AES-256-GCM',
  iv_b64 text not null,

  -- Opaque Base64 AES-GCM ciphertext + integrity hash
  ciphertext_b64 text not null,
  payload_sha256 text not null,

  client_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Encrypted Individual Records (Normalized row-level E2EE pump table)
--    Each crop, store item, or transaction is pumped as its own encrypted blob.
create table if not exists public.kisan_encrypted_records (
  id uuid primary key default gen_random_uuid(),
  vault_id uuid not null references public.kisan_encrypted_vaults(id) on delete cascade,
  device_id text not null,
  record_id text not null,
  record_kind text not null check (record_kind in ('meta', 'crop', 'store_item', 'transaction')),
  iv_b64 text not null,
  ciphertext_b64 text not null,
  deleted boolean not null default false,
  client_updated_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (device_id, record_id)
);

create index if not exists idx_kisan_records_device
  on public.kisan_encrypted_records (device_id, record_kind);

-- 3. Automatic updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_kisan_vaults_updated_at on public.kisan_encrypted_vaults;
create trigger trg_kisan_vaults_updated_at
  before update on public.kisan_encrypted_vaults
  for each row execute function public.set_updated_at();

drop trigger if exists trg_kisan_records_updated_at on public.kisan_encrypted_records;
create trigger trg_kisan_records_updated_at
  before update on public.kisan_encrypted_records
  for each row execute function public.set_updated_at();

-- 4. Row Level Security (RLS)
alter table public.kisan_encrypted_vaults enable row level security;
alter table public.kisan_encrypted_records enable row level security;

-- Authenticated user policies (recommended when Supabase Auth is enabled)
drop policy if exists "Users manage own encrypted vaults" on public.kisan_encrypted_vaults;
create policy "Users manage own encrypted vaults"
  on public.kisan_encrypted_vaults
  for all
  to authenticated
  using (owner_uid = auth.uid())
  with check (owner_uid = auth.uid());

drop policy if exists "Users manage own encrypted records" on public.kisan_encrypted_records;
create policy "Users manage own encrypted records"
  on public.kisan_encrypted_records
  for all
  to authenticated
  using (
    exists (
      select 1 from public.kisan_encrypted_vaults v
      where v.id = kisan_encrypted_records.vault_id
        and v.owner_uid = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.kisan_encrypted_vaults v
      where v.id = kisan_encrypted_records.vault_id
        and v.owner_uid = auth.uid()
    )
  );

-- 5. Atomic Transactional Pump RPC (Pumps vault + encrypted rows in one call)
--    Works for both authenticated users and optional device-key backups.
create or replace function public.pump_encrypted_backup(
  p_device_id text,
  p_schema_version integer,
  p_kdf_algo text,
  p_kdf_iterations integer,
  p_salt_b64 text,
  p_cipher_algo text,
  p_iv_b64 text,
  p_ciphertext_b64 text,
  p_payload_sha256 text,
  p_records jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_vault_id uuid;
  v_uid uuid := auth.uid();
  v_rec jsonb;
  v_upserted integer := 0;
begin
  if p_device_id is null or length(trim(p_device_id)) < 8 then
    raise exception 'Invalid device_id';
  end if;

  insert into public.kisan_encrypted_vaults (
    device_id,
    owner_uid,
    schema_version,
    kdf_algo,
    kdf_iterations,
    salt_b64,
    cipher_algo,
    iv_b64,
    ciphertext_b64,
    payload_sha256,
    client_updated_at
  )
  values (
    p_device_id,
    v_uid,
    p_schema_version,
    p_kdf_algo,
    p_kdf_iterations,
    p_salt_b64,
    p_cipher_algo,
    p_iv_b64,
    p_ciphertext_b64,
    p_payload_sha256,
    now()
  )
  on conflict (device_id) do update set
    owner_uid = coalesce(public.kisan_encrypted_vaults.owner_uid, excluded.owner_uid),
    schema_version = excluded.schema_version,
    kdf_algo = excluded.kdf_algo,
    kdf_iterations = excluded.kdf_iterations,
    salt_b64 = excluded.salt_b64,
    cipher_algo = excluded.cipher_algo,
    iv_b64 = excluded.iv_b64,
    ciphertext_b64 = excluded.ciphertext_b64,
    payload_sha256 = excluded.payload_sha256,
    client_updated_at = now()
  returning id into v_vault_id;

  -- Replace / upsert encrypted records for this device
  delete from public.kisan_encrypted_records where device_id = p_device_id;

  for v_rec in select * from jsonb_array_elements(coalesce(p_records, '[]'::jsonb))
  loop
    insert into public.kisan_encrypted_records (
      vault_id,
      device_id,
      record_id,
      record_kind,
      iv_b64,
      ciphertext_b64,
      deleted,
      client_updated_at
    )
    values (
      v_vault_id,
      p_device_id,
      v_rec->>'record_id',
      v_rec->>'record_kind',
      v_rec->>'iv_b64',
      v_rec->>'ciphertext_b64',
      coalesce((v_rec->>'deleted')::boolean, false),
      now()
    );
    v_upserted := v_upserted + 1;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'vault_id', v_vault_id,
    'records_pumped', v_upserted,
    'synced_at', now()
  );
end;
$$;

-- 6. Zero-Knowledge Vault Fetch RPC (Returns encrypted envelope for local decryption)
create or replace function public.fetch_encrypted_vault(p_device_id text)
returns setof public.kisan_encrypted_vaults
language sql
security definer
set search_path = public
as $$
  select *
  from public.kisan_encrypted_vaults
  where device_id = p_device_id
    and (owner_uid is null or owner_uid = auth.uid())
  limit 1;
$$;

grant execute on function public.pump_encrypted_backup(
  text, integer, text, integer, text, text, text, text, text, jsonb
) to anon, authenticated;

grant execute on function public.fetch_encrypted_vault(text) to anon, authenticated;
