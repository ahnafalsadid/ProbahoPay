-- ============================================================================
-- PROBAHO PAY v1.0.1 — COMPLETE SINGLE-FILE SUPABASE SCHEMA
-- Self-Hosted Automated Multi-Gateway SMS Payment Gateway
-- Safe & idempotent for fresh installs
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
-- 2. GATEWAY SETTINGS (Global Backend Configuration)
-- ============================================================================
create table if not exists public.gateway_settings (
  merchant_id uuid primary key references public.merchants(id) on delete cascade,

  -- Branding & Maintenance
  brand_name text not null default 'Probaho Pay',
  brand_tagline text not null default 'Instant MFS & Bank SMS Verification',
  logo_url text,
  support_phone text default '+8801XXXXXXXXX',
  support_whatsapp text,
  maintenance_mode boolean not null default false,
  maintenance_message text not null default 'Gateway is under scheduled maintenance. Please try again shortly.',

  -- Global Checkout & Fee Policy
  session_expiry_minutes integer not null default 15,
  redirect_delay_seconds integer not null default 3,
  allow_manual_trx_id boolean not null default true,
  pass_fee_to_customer boolean not null default false,

  -- Legacy Compatibility Columns (Managed per-gateway in payment_gateways)
  enable_bkash boolean not null default true,
  enable_nagad boolean not null default true,
  bkash_fee_percent numeric(5,2) not null default 0.00,
  nagad_fee_percent numeric(5,2) not null default 0.00,
  bkash_instruction_en text not null default '',
  bkash_instruction_bn text not null default '',
  nagad_instruction_en text not null default '',
  nagad_instruction_bn text not null default '',
  bkash_allowed_senders text[] not null default array['bKash', '16247'],
  nagad_allowed_senders text[] not null default array['NAGAD', '16167'],
  bkash_regex_patterns jsonb not null default '[]'::jsonb,
  nagad_regex_patterns jsonb not null default '[]'::jsonb,

  -- Global SMS Security & Anti-Spoofing
  strict_sender_check boolean not null default true,
  amount_tolerance numeric(10,2) not null default 0.00,
  auto_match_without_ref boolean not null default false,

  -- Secrets & Outgoing Webhook Config
  sms_global_secret text not null default encode(gen_random_bytes(24), 'hex'),
  default_webhook_url text,
  default_webhook_secret text not null default encode(gen_random_bytes(24), 'hex'),
  webhook_enabled boolean not null default true,
  webhook_timeout_ms integer not null default 5000,

  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 3. PAYMENT GATEWAYS (Custom & Built-in Gateways, Icons, Fees, SMS Rules)
-- ============================================================================
create table if not exists public.payment_gateways (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants(id) on delete cascade,
  slug text not null,
  name text not null,
  icon_key text,
  icon_url text,
  is_enabled boolean not null default true,
  sort_order integer not null default 1,
  fee_percent numeric(5,2) not null default 0.00,
  trx_label text not null default 'TrxID',
  instruction_en text not null default '',
  instruction_bn text not null default '',
  allowed_senders text[] not null default array[]::text[],
  regex_patterns jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (merchant_id, slug)
);

-- Helper function to seed default gateways (bKash, Nagad, Rocket, mCash, CellFin)
create or replace function public.seed_default_gateways(p_merchant_id uuid)
returns void
language plpgsql
security definer
as $$
begin
  insert into public.payment_gateways (
    merchant_id, slug, name, icon_key, is_enabled, sort_order, fee_percent,
    trx_label, instruction_en, instruction_bn, allowed_senders, regex_patterns
  )
  values
    (
      p_merchant_id, 'bkash', 'bKash', 'Bkash.png', true, 1, 0.00, 'TrxID',
      'Open bKash App → Send Money → Enter the number and exact amount above. After paying, submit your TrxID below.',
      'বিকাশ অ্যাপ থেকে Send Money অপশনে গিয়ে উপরের নম্বর ও সঠিক টাকা পাঠান। পেমেন্ট শেষে নিচে আপনার TrxID দিয়ে কনফার্ম করুন।',
      array['bKash', '16247'],
      '[
        {"name": "bKash Send Money", "type": "send_money", "pattern": "received Tk\\s*(?<amount>[\\d,]+(?:\\.\\d{1,2})?)\\s+from\\s+(?<sender>01\\d{9}).*?TrxID\\s+(?<trx_id>[A-Z0-9]+)"},
        {"name": "bKash Payment", "type": "payment", "pattern": "received payment of Tk\\s*(?<amount>[\\d,]+(?:\\.\\d{1,2})?)\\s+from\\s+(?<sender>01\\d{9}).*?TrxID\\s+(?<trx_id>[A-Z0-9]+)"}
      ]'::jsonb
    ),
    (
      p_merchant_id, 'nagad', 'Nagad', 'Nagad.png', true, 2, 0.00, 'TxnID',
      'Open Nagad App → Send Money → Enter the number and exact amount above. After paying, submit your TxnID below.',
      'নগদ অ্যাপ থেকে Send Money অপশনে গিয়ে উপরের নম্বর ও সঠিক টাকা পাঠান। পেমেন্ট শেষে নিচে আপনার TxnID দিয়ে কনফার্ম করুন।',
      array['NAGAD', '16167'],
      '[
        {"name": "Nagad Money Received", "type": "send_money", "pattern": "Money Received\\.?\\s*Amount:\\s*Tk\\s*(?<amount>[\\d,]+(?:\\.\\d{1,2})?)\\s*Sender:\\s*(?<sender>01\\d{9}).*?TxnID:\\s*(?<trx_id>[A-Z0-9]+)"},
        {"name": "Nagad Payment Received", "type": "payment", "pattern": "Payment Received\\.?\\s*Amount:\\s*Tk\\s*(?<amount>[\\d,]+(?:\\.\\d{1,2})?)\\s*Sender:\\s*(?<sender>01\\d{9}).*?TxnID:\\s*(?<trx_id>[A-Z0-9]+)"}
      ]'::jsonb
    ),
    (
      p_merchant_id, 'rocket', 'Rocket', 'Rocket.png', true, 3, 0.00, 'TxnId',
      'Open Rocket App → Send Money → Enter the Rocket number and exact amount above. After paying, submit your TxnId below.',
      'রকেট অ্যাপ থেকে Send Money অপশনে গিয়ে উপরের নম্বর ও সঠিক টাকা পাঠান। পেমেন্ট শেষে নিচে আপনার TxnId দিয়ে কনফার্ম করুন।',
      array['16216', 'Rocket', 'DBBL'],
      '[
        {"name": "Rocket Received / Cash In", "type": "send_money", "pattern": "(?:from|by)\\s*(?<sender>[A-Z0-9*]+).*?Tk\\.?\\s*(?<amount>[\\d,]+(?:\\.\\d{1,2})?).*?(?:TxnId|TrxID|Txnid)\\s*:?\\s*(?<trx_id>[A-Z0-9-]+)"},
        {"name": "Rocket Generic", "type": "send_money", "pattern": "Tk\\.?\\s*(?<amount>[\\d,]+(?:\\.\\d{1,2})?).*?(?:TxnId|TrxID|Txnid)\\s*:?\\s*(?<trx_id>[A-Z0-9-]+)"}
      ]'::jsonb
    ),
    (
      p_merchant_id, 'mcash', 'mCash', 'Mcash.png', true, 4, 0.00, 'TrxID',
      'Open mCash App → Send Money → Enter the mCash number and exact amount above. Submit your TrxID below.',
      'এমক্যাশ অ্যাপ থেকে Send Money অপশনে গিয়ে উপরের নম্বর ও সঠিক টাকা পাঠান। পেমেন্ট শেষে আপনার TrxID দিন।',
      array['mCash', 'IBBL', '16259'],
      '[
        {"name": "mCash Received", "type": "send_money", "pattern": "mCash.*?(?:Tk\\.?|BDT)\\s*(?<amount>[\\d,]+(?:\\.\\d{1,2})?).*?(?:TrxID|TxnID|Ref)\\s*:?\\s*(?<trx_id>[A-Z0-9-]+)"}
      ]'::jsonb
    ),
    (
      p_merchant_id, 'cellfin', 'CellFin', 'Cellfin.png', true, 5, 0.00, 'TrxID',
      'Open CellFin App → Fund Transfer → Send exact amount to the account above. Submit your TrxID below.',
      'সেলফিন অ্যাপ থেকে ফান্ড ট্রান্সফার করে উপরের অ্যাকাউন্টে সঠিক টাকা পাঠান। পেমেন্ট শেষে নিচে আপনার TrxID দিন।',
      array['CellFin', 'IBBL', '16259'],
      '[
        {"name": "CellFin Received", "type": "send_money", "pattern": "CellFin.*?(?:Tk\\.?|BDT)\\s*(?<amount>[\\d,]+(?:\\.\\d{1,2})?).*?(?:TrxID|TxnID|Ref\\.?\\s*No\\.?)\\s*:?\\s*(?<trx_id>[A-Z0-9-]+)"}
      ]'::jsonb
    )
  on conflict (merchant_id, slug) do nothing;
end;
$$;

-- Auto-provision merchant, global settings & default gateways on Auth user creation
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

  perform public.seed_default_gateways(new.id);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_operator();

-- Backfill if any Auth users already exist before schema.sql was executed
insert into public.merchants (id, email, business_name)
select id, coalesce(email, ''), 'Probaho Pay'
from auth.users
on conflict (id) do nothing;

insert into public.gateway_settings (merchant_id)
select id from public.merchants
on conflict (merchant_id) do nothing;

do $$
declare
  m record;
begin
  for m in select id from public.merchants loop
    perform public.seed_default_gateways(m.id);
  end loop;
end $$;

-- ============================================================================
-- 4. WALLETS (Dynamic Gateway Receiving Numbers + Device Tokens)
-- ============================================================================
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants(id) on delete cascade,
  provider text not null,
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
-- 5. PAYMENT SESSIONS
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
  provider text,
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
-- 6. SMS LOGS (Audit Trail + TrxID Replay Protection)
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
-- 7. API KEYS & OUTGOING WEBHOOK LOGS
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
-- 8. ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.merchants enable row level security;
alter table public.gateway_settings enable row level security;
alter table public.payment_gateways enable row level security;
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

drop policy if exists "Merchants manage own gateways" on public.payment_gateways;
create policy "Merchants manage own gateways" on public.payment_gateways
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
-- 9. SUPABASE REALTIME PUBLICATIONS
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
