-- ============================================================================
-- PROBAHO PAY v1.0.1 MIGRATION (Safe upgrade for existing v1.0.0 databases)
-- Adds dynamic payment_gateways table + removes hardcoded bkash/nagad checks
-- ============================================================================

-- 1. Drop fixed provider CHECK constraints on wallets & payment_sessions
do $$
declare
  c_name text;
begin
  for c_name in
    select conname from pg_constraint
    where conrelid = 'public.wallets'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%provider%'
  loop
    execute format('alter table public.wallets drop constraint %I', c_name);
  end loop;

  for c_name in
    select conname from pg_constraint
    where conrelid = 'public.payment_sessions'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%provider%'
  loop
    execute format('alter table public.payment_sessions drop constraint %I', c_name);
  end loop;
end $$;

-- 2. Create dynamic payment_gateways table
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

alter table public.payment_gateways enable row level security;

drop policy if exists "Merchants manage own gateways" on public.payment_gateways;
create policy "Merchants manage own gateways" on public.payment_gateways
  for all using (auth.uid() = merchant_id);

-- 3. Helper function to seed default gateways (bKash, Nagad, Rocket, mCash, Cellfin)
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

-- 4. Update operator trigger so future users also get all 5 default gateways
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

-- 5. Seed default gateways for all existing merchants
do $$
declare
  m record;
begin
  for m in select id from public.merchants loop
    perform public.seed_default_gateways(m.id);
  end loop;
end $$;
