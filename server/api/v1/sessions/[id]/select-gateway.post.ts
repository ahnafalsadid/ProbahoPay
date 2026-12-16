import { z } from 'zod'
import { serverSupabaseServiceRole } from '#supabase/server'
import { assertMerchantActive } from '#server/utils/auth'

const schema = z.object({
  gateway_slug: z.string().trim().min(2).max(40),
})

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  const { gateway_slug } = schema.parse(await readBody(event))
  const slug = gateway_slug.toLowerCase()
  const supabase = await serverSupabaseServiceRole(event)

  const { data: session } = await supabase
    .from('payment_sessions')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (!session) throw createError({ statusCode: 404, statusMessage: 'Session not found' })
  await assertMerchantActive(event, session.merchant_id)

  if (session.status !== 'PENDING') {
    throw createError({ statusCode: 400, statusMessage: `Session is already ${session.status}` })
  }

  const isLocked = Boolean((session.metadata as Record<string, unknown> | null)?.locked_provider)
  if (isLocked && session.provider && session.provider !== slug) {
    throw createError({ statusCode: 400, statusMessage: 'Gateway is locked for this invoice' })
  }

  const { data: gw } = await supabase
    .from('payment_gateways')
    .select('slug, fee_percent, is_enabled')
    .eq('merchant_id', session.merchant_id)
    .eq('slug', slug)
    .eq('is_enabled', true)
    .maybeSingle()

  if (!gw) {
    throw createError({ statusCode: 400, statusMessage: 'Selected gateway is not available' })
  }

  const { data: wallet } = await supabase
    .from('wallets')
    .select('id')
    .eq('merchant_id', session.merchant_id)
    .eq('provider', slug)
    .eq('is_active', true)
    .order('priority', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (!wallet) {
    throw createError({ statusCode: 400, statusMessage: 'No active wallet for selected gateway' })
  }

  const { data: settings } = await supabase
    .from('gateway_settings')
    .select('pass_fee_to_customer')
    .eq('merchant_id', session.merchant_id)
    .single()

  const baseAmount = Number(session.base_amount ?? session.amount)
  const feeAmount = settings?.pass_fee_to_customer
    ? Math.round((baseAmount * (Number(gw.fee_percent || 0) / 100)) * 100) / 100
    : 0
  const totalAmount = Math.round((baseAmount + feeAmount) * 100) / 100

  const { data: updated, error } = await supabase
    .from('payment_sessions')
    .update({
      provider: slug,
      wallet_id: wallet.id,
      base_amount: baseAmount,
      fee_amount: feeAmount,
      amount: totalAmount,
    })
    .eq('id', session.id)
    .select()
    .single()

  if (error || !updated) {
    throw createError({ statusCode: 500, statusMessage: error?.message || 'Failed to select gateway' })
  }

  return { ok: true, session: updated }
})
