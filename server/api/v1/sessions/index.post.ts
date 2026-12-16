import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { serverSupabaseServiceRole } from '#supabase/server'
import { authenticateSessionCreator } from '#server/utils/auth'

const createSessionSchema = z.object({
  order_id: z.string().min(1).max(100),
  amount: z.coerce.number().positive(),
  provider: z.string().trim().min(2).max(40).optional().nullable(),
  customer_name: z.string().max(120).optional().nullable(),
  customer_phone: z.string().max(25).optional().nullable(),
  success_url: z.string().url().optional().nullable(),
  cancel_url: z.string().url().optional().nullable(),
  callback_url: z.string().url().optional().nullable(),
  metadata: z.record(z.any()).optional(),
})

function generateRefCode(): string {
  return 'PRB' + randomBytes(3).toString('hex').toUpperCase()
}

export default defineEventHandler(async (event) => {
  const merchantId = await authenticateSessionCreator(event)
  const body = createSessionSchema.parse(await readBody(event))
  const supabase = await serverSupabaseServiceRole(event)

  const { data: settings } = await supabase
    .from('gateway_settings')
    .select('*')
    .eq('merchant_id', merchantId)
    .single()

  if (!settings) {
    throw createError({ statusCode: 500, statusMessage: 'Gateway settings missing' })
  }

  if (settings.maintenance_mode) {
    throw createError({ statusCode: 503, statusMessage: settings.maintenance_message })
  }

  const normalizedProvider = body.provider ? body.provider.toLowerCase() : null
  let feeAmount = 0
  let walletId: string | null = null

  if (normalizedProvider) {
    const { data: gw } = await supabase
      .from('payment_gateways')
      .select('slug, fee_percent, is_enabled')
      .eq('merchant_id', merchantId)
      .eq('slug', normalizedProvider)
      .eq('is_enabled', true)
      .maybeSingle()

    if (!gw) {
      throw createError({ statusCode: 400, statusMessage: `Gateway "${normalizedProvider}" is not enabled` })
    }

    if (settings.pass_fee_to_customer) {
      feeAmount = Math.round((body.amount * (Number(gw.fee_percent || 0) / 100)) * 100) / 100
    }

    const { data: wallet } = await supabase
      .from('wallets')
      .select('id')
      .eq('merchant_id', merchantId)
      .eq('provider', normalizedProvider)
      .eq('is_active', true)
      .order('priority', { ascending: true })
      .limit(1)
      .maybeSingle()
    walletId = wallet?.id || null
  }

  const totalAmount = Math.round((body.amount + feeAmount) * 100) / 100
  const expiryMins = Number(settings.session_expiry_minutes || 15)
  const expiresAt = new Date(Date.now() + expiryMins * 60 * 1000).toISOString()

  const { data: session, error } = await supabase
    .from('payment_sessions')
    .insert({
      merchant_id: merchantId,
      wallet_id: walletId,
      order_id: body.order_id,
      reference_code: generateRefCode(),
      base_amount: body.amount,
      fee_amount: feeAmount,
      amount: totalAmount,
      provider: normalizedProvider,
      customer_name: body.customer_name || null,
      customer_phone: body.customer_phone || null,
      success_url: body.success_url || null,
      cancel_url: body.cancel_url || null,
      callback_url: body.callback_url || null,
      metadata: {
        ...(body.metadata || {}),
        locked_provider: Boolean(normalizedProvider),
      },
      expires_at: expiresAt,
    })
    .select()
    .single()

  if (error || !session) {
    throw createError({ statusCode: 500, statusMessage: error?.message || 'Failed to create session' })
  }

  const config = useRuntimeConfig()
  const baseUrl = config.public.appUrl.replace(/\/$/, '')
  const checkoutUrl = normalizedProvider
    ? `${baseUrl}/pay/${session.id}`
    : `${baseUrl}/gateways/${session.id}`

  return {
    session,
    checkout_url: checkoutUrl,
  }
})
