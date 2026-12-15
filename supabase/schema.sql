-- ============================================================================
-- PROBAHO PAY — COMPLETE SINGLE-FILE SUPABASE SCHEMA
-- Self-Hosted Automated bKash & Nagad SMS Payment Gateway
-- Safe to run on a fresh Supabase project (idempotent policies & publications)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. MERCHANTS / OPERATORS (Linked to Supabase Auth; No public signup)
-- ============================================================================
create table if not exists public.merchants (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  business_name text not null default 'Probaho Pay Merchant',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 2. GATEWAY SETTINGS (Dynamic Backend Config Editable from Merchant Panel)
-- ============================================================================
create table if not exists public.gateway_settings (
  merchant_id uuid primary key references public.merchants(id) on delete cascade,

  -- Branding & Maintenance
  brand_name text not null default 'Probaho Pay',
  brand_tagline text not null default 'Instant bKash & Nagad Payment Verification',
  logo_url text,
  support_phone text default '+8801XXXXXXXXX',
  support_whatsapp text,
  maintenance_mode boolean not null default false,
  maintenance_message text not null default 'Gateway is under scheduled maintenance. Please try again shortly.',

  -- Checkout Behavior & Optional Charges (Default 0%)
  session_expiry_minutes integer not null default 15,
  redirect_delay_seconds integer not null default 3,
  allow_manual_trx_id boolean not null default true,
  enable_bkash boolean not null default true,
  enable_nagad boolean not null default true,
  bkash_fee_percent numeric(5,2) not null default 0.00,
  nagad_fee_percent numeric(5,2) not null default 0.00,
  pass_fee_to_customer boolean not null default false,

  -- Checkout Instructions (English & Bangla)
  bkash_instruction_en text not null default 'Open bKash App → Send Money → Enter the number and exact amount above. After paying, submit your TrxID below.',
  bkash_instruction_bn text not null default 'বিকাশ অ্যাপ থেকে Send Money অপশনে গিয়ে উপরের নম্বর ও সঠিক টাকা পাঠান। পেমেন্ট শেষে নিচে আপনার TrxID দিয়ে কনফার্ম করুন।',
  nagad_instruction_en text not null default 'Open Nagad App → Send Money → Enter the number and exact amount above. After paying, submit your TxnID below.',
  nagad_instruction_bn text not null default 'নগদ অ্যাপ থেকে Send Money অপশনে গিয়ে উপরের নম্বর ও সঠিক টাকা পাঠান। পেমেন্ট শেষে নিচে আপনার TxnID দিয়ে কনফার্ম করুন।',

  -- Dynamic SMS Parser & Anti-Spoofing Rules
  strict_sender_check boolean not null default true,
  bkash_allowed_senders text[] not null default array['bKash', '16247'],
  nagad_allowed_senders text[] not null default array['NAGAD', '16167'],
  bkash_regex_patterns jsonb not null default '[
    {
      "name": "bKash Send Money",
      "type": "send_money",
      "pattern": "received Tk\\s*([\\d,]+(?:\\.\\d{1,2})?)\\s+from\\s+(01\\d{9}).*?(?:Ref\\s+([A-Za-z0-9_-]+))?.*?TrxID\\s+([A-Z0-9]+)"
    },
    {
      "name": "bKash Payment",
      "type": "payment",
      "pattern": "received payment of Tk\\s*([\\d,]+(?:\\.\\d{1,2})?)\\s+from\\s+(01\\d{9}).*?(?:Ref(?:erence)?\\s*:?\\s*([A-Za-z0-9_-]+))?.*?TrxID\\s+([A-Z0-9]+)"
    }
  ]'::jsonb,
  nagad_regex_patterns jsonb not null default '[
    {
      "name": "Nagad Money Received",
      "type": "send_money",
      "pattern": "Money Received\\.?\\s*Amount:\\s*Tk\\s*([\\d,]+(?:\\.\\d{1,2})?)\\s*Sender:\\s*(01\\d{9}).*?(?:Ref:\\s*([A-Za-z0-9_-]+))?.*?TxnID:\\s*([A-Z0-9]+)"
    },
    {
      "name": "Nagad Payment Received",
      "type": "payment",
      "pattern": "Payment Received\\.?\\s*Amount:\\s*Tk\\s*([\\d,]+(?:\\.\\d{1,2})?)\\s*Sender:\\s*(01\\d{9}).*?(?:Ref:\\s*([A-Za-z0-9_-]+))?.*?TxnID:\\s*([A-Z0-9]+)"
    }
  ]'::jsonb,
  amount_tolerance numeric(10,2) not null default 0.00,
  auto_match_without_ref boolean not null default false,

  -- Security & Outgoing Webhook Config
  sms_global_secret text not null default encode(gen_random_bytes(24), 'hex'),
  default_webhook_url text,
  default_webhook_secret text not null default encode(gen_random_bytes(24), 'hex'),
  webhook_enabled boolean not null default true,
  webhook_timeout_ms integer not null default 5000,

  updated_at timestamptz not null default now()
);

-- Auto-provision merchant & gateway_settings when an operator is created in Supabase Auth
create or replace function public.handle_new_operator()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.merchants (id, email, business_name)
  values (new.id, coalesce(new.email, ''), 'Probaho Pay')
  on conflict (id) do nothing;

  insert into public.gateway_settings (merchant_id)
  values (new.id)
  on conflict (merchant_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_operator();

-- Backfill if any Supabase Auth users already exist before running schema.sql
insert into public.merchants (id, email, business_name)
select id, coalesce(email, ''), 'Probaho Pay'
from auth.users
on conflict (id) do nothing;

insert into public.gateway_settings (merchant_id)
select id from public.merchants
on conflict (merchant_id) do nothing;

-- ============================================================================
-- 3. WALLETS (bKash & Nagad Receiving Numbers + Device Tokens)
-- ============================================================================
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants(id) on delete cascade,
  provider text not null check (provider in ('bkash', 'nagad')),
  account_type text not null check (account_type in ('personal', 'agent', 'merchant')),
  label text not null default 'Primary Wallet',
  phone_number text not null,
  qr_payload text,
  device_token text not null unique default encode(gen_random_bytes(20), 'hex'),
  is_active boolean not null default true,
  priority integer not null default 1,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 4. PAYMENT SESSIONS
-- ============================================================================
create table if not exists public.payment_sessions (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants(id) on delete cascade,
  wallet_id uuid references public.wallets(id) on delete set null,
  order_id text not null,
  reference_code text not null unique,
  base_amount numeric(12,2),
  fee_amount numeric(12,2) not null default 0.00,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'BDT',
  provider text check (provider in ('bkash', 'nagad')),
  status text not null default 'PENDING' check (
    status in ('PENDING', 'COMPLETED', 'EXPIRED', 'MISMATCH', 'CANCELLED')
  ),
  customer_name text,
  customer_phone text,
  matched_trx_id text unique,
  paid_amount numeric(12,2),
  sender_phone text,
  success_url text,
  cancel_url text,
  callback_url text,
  metadata jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_sessions_merchant_status on public.payment_sessions(merchant_id, status);
create index if not exists idx_sessions_ref on public.payment_sessions(reference_code);

-- ============================================================================
-- 5. SMS LOGS (Audit Trail + TrxID Replay Protection)
-- ============================================================================
create table if not exists public.sms_logs (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants(id) on delete cascade,
  wallet_id uuid references public.wallets(id) on delete set null,
  raw_sender text not null,
  raw_message text not null,
  parsed_provider text,
  parsed_amount numeric(12,2),
  parsed_trx_id text unique,
  parsed_reference text,
  parsed_sender_phone text,
  match_status text not null default 'UNMATCHED' check (
    match_status in ('MATCHED', 'UNMATCHED', 'SPOOF_BLOCKED', 'DUPLICATE', 'PARSE_FAILED', 'MISMATCH')
  ),
  session_id uuid references public.payment_sessions(id) on delete set null,
  is_simulated boolean not null default false,
  received_at timestamptz not null default now()
);

-- ============================================================================
-- 6. API KEYS & OUTGOING WEBHOOK LOGS
-- ============================================================================
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants(id) on delete cascade,
  label text not null default 'Default Live Key',
  public_key text not null unique default ('pk_live_' || encode(gen_random_bytes(16), 'hex')),
  secret_key_hash text not null,
  secret_prefix text not null,
  is_active boolean not null default true,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.webhook_logs (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants(id) on delete cascade,
  session_id uuid references public.payment_sessions(id) on delete set null,
  target_url text not null,
  payload jsonb not null,
  response_status integer,
  response_body text,
  delivered_at timestamptz not null default now()
);

-- ============================================================================
-- 7. ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.merchants enable row level security;
alter table public.gateway_settings enable row level security;
alter table public.wallets enable row level security;
alter table public.payment_sessions enable row level security;
alter table public.sms_logs enable row level security;
alter table public.api_keys enable row level security;
alter table public.webhook_logs enable row level security;

drop policy if exists "Merchants read own profile" on public.merchants;
create policy "Merchants read own profile" on public.merchants
  for select using (auth.uid() = id);

drop policy if exists "Merchants update own profile" on public.merchants;
create policy "Merchants update own profile" on public.merchants
  for update using (auth.uid() = id);

drop policy if exists "Merchants manage own settings" on public.gateway_settings;
create policy "Merchants manage own settings" on public.gateway_settings
  for all using (auth.uid() = merchant_id);

drop policy if exists "Merchants manage own wallets" on public.wallets;
create policy "Merchants manage own wallets" on public.wallets
  for all using (auth.uid() = merchant_id);

drop policy if exists "Merchants manage own sessions" on public.payment_sessions;
create policy "Merchants manage own sessions" on public.payment_sessions
  for all using (auth.uid() = merchant_id);

drop policy if exists "Merchants read own sms logs" on public.sms_logs;
create policy "Merchants read own sms logs" on public.sms_logs
  for all using (auth.uid() = merchant_id);

drop policy if exists "Merchants manage own api keys" on public.api_keys;
create policy "Merchants manage own api keys" on public.api_keys
  for all using (auth.uid() = merchant_id);

drop policy if exists "Merchants read own webhook logs" on public.webhook_logs;
create policy "Merchants read own webhook logs" on public.webhook_logs
  for select using (auth.uid() = merchant_id);

drop policy if exists "Public can view active session status by id" on public.payment_sessions;
create policy "Public can view active session status by id" on public.payment_sessions
  for select to anon using (true);

-- ============================================================================
-- 8. SUPABASE REALTIME PUBLICATIONS
-- ============================================================================
do $$
begin
  alter publication supabase_realtime add table public.payment_sessions;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.merchants;
exception when duplicate_object then null;
end $$;
