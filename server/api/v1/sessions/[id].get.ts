import { serverSupabaseServiceRole } from '#supabase/server'
import { assertMerchantActive } from '#server/utils/auth'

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

  if (session.status === 'PENDING' && new Date(session.expires_at).getTime() < Date.now()) {
    await supabase.from('payment_sessions').update({ status: 'EXPIRED' }).eq('id', session.id)
    session.status = 'EXPIRED'
  }

  const { data: settings } = await supabase
    .from('gateway_settings')
    .select(`
      brand_name, brand_tagline, logo_url, support_phone, support_whatsapp,
      maintenance_mode, maintenance_message, redirect_delay_seconds,
      pass_fee_to_customer
    `)
    .eq('merchant_id', session.merchant_id)
    .single()

  const { data: wallets } = await supabase
    .from('wallets')
    .select('id, provider, account_type, label, phone_number, qr_payload')
    .eq('merchant_id', session.merchant_id)
    .eq('is_active', true)
    .order('priority', { ascending: true })

  const activeProviders = new Set((wallets || []).map(w => w.provider))

  const { data: allGateways } = await supabase
    .from('payment_gateways')
    .select('id, slug, name, icon_key, icon_url, fee_percent, trx_label, instruction_en, instruction_bn, sort_order')
    .eq('merchant_id', session.merchant_id)
    .eq('is_enabled', true)
    .order('sort_order', { ascending: true })

  // Only show gateways that have at least 1 active wallet
  const availableGateways = (allGateways || []).filter(g => activeProviders.has(g.slug))

  return {
    session: {
      id: session.id,
      order_id: session.order_id,
      reference_code: session.reference_code,
      base_amount: Number(session.base_amount ?? session.amount),
      fee_amount: Number(session.fee_amount ?? 0),
      amount: Number(session.amount),
      currency: session.currency,
      provider: session.provider,
      locked_provider: Boolean((session.metadata as Record<string, unknown> | null)?.locked_provider),
      status: session.status,
      matched_trx_id: session.matched_trx_id,
      success_url: session.success_url,
      cancel_url: session.cancel_url,
      expires_at: session.expires_at,
      paid_at: session.paid_at,
    },
    settings,
    gateways: availableGateways,
    wallets: wallets || [],
  }
})
