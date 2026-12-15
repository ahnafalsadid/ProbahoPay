import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Session ID required' })

  const supabase = await serverSupabaseServiceRole(event)

  const { data: session, error } = await supabase
    .from('payment_sessions')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error || !session) {
    throw createError({ statusCode: 404, statusMessage: 'Payment session not found' })
  }
  await assertMerchantActive(event, session.merchant_id)

  // Lazy expire check
  if (session.status === 'PENDING' && new Date(session.expires_at).getTime() < Date.now()) {
    await supabase
      .from('payment_sessions')
      .update({ status: 'EXPIRED' })
      .eq('id', session.id)
    session.status = 'EXPIRED'
  }

  // Fetch public-safe settings & active wallets (never expose secrets or device tokens!)
  const { data: settings } = await supabase
    .from('gateway_settings')
    .select(`
      brand_name, brand_tagline, logo_url, support_phone, support_whatsapp,
      maintenance_mode, maintenance_message, redirect_delay_seconds,
      allow_manual_trx_id, enable_bkash, enable_nagad,
      bkash_instruction_en, bkash_instruction_bn,
      nagad_instruction_en, nagad_instruction_bn,
      bkash_fee_percent, nagad_fee_percent, pass_fee_to_customer
    `)
    .eq('merchant_id', session.merchant_id)
    .single()

  const { data: wallets } = await supabase
    .from('wallets')
    .select('id, provider, account_type, label, phone_number, qr_payload')
    .eq('merchant_id', session.merchant_id)
    .eq('is_active', true)
    .order('priority', { ascending: true })

  return {
    session: {
      id: session.id,
      order_id: session.order_id,
      reference_code: session.reference_code,
      base_amount: session.base_amount ?? session.amount,
      fee_amount: session.fee_amount ?? 0,
      amount: session.amount,
      currency: session.currency,
      provider: session.provider,
      status: session.status,
      matched_trx_id: session.matched_trx_id,
      success_url: session.success_url,
      cancel_url: session.cancel_url,
      expires_at: session.expires_at,
      paid_at: session.paid_at,
    },
    settings,
    wallets: wallets || [],
  }
})
