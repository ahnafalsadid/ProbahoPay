import { z } from 'zod'
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '~~/server/utils/auth'
import { dispatchMerchantWebhook } from '~~/server/utils/webhook'
import type { GatewaySettings, PaymentSession } from '~~/shared/types/probaho'

const schema = z.object({
  action: z.enum(['APPROVE', 'CANCEL']),
  trx_id: z.string().optional(),
})

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const id = getRouterParam(event, 'id')
  const { action, trx_id } = schema.parse(await readBody(event))
  const supabase = await serverSupabaseServiceRole(event)

  const { data: existing } = await supabase
    .from('payment_sessions')
    .select('*')
    .eq('id', id)
    .eq('merchant_id', merchantId)
    .maybeSingle()

  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Session not found' })

  const updates =
    action === 'APPROVE'
      ? {
          status: 'COMPLETED',
          paid_at: new Date().toISOString(),
          paid_amount: existing.paid_amount ?? existing.amount,
          matched_trx_id: trx_id?.trim().toUpperCase() || existing.matched_trx_id || `MANUAL-${Date.now()}`,
        }
      : { status: 'CANCELLED' }

  const { data: updated } = await supabase
    .from('payment_sessions')
    .update(updates)
    .eq('id', existing.id)
    .select()
    .single()

  if (action === 'APPROVE' && updated) {
    const { data: settings } = await supabase
      .from('gateway_settings')
      .select('*')
      .eq('merchant_id', merchantId)
      .single()
    if (settings) {
      await dispatchMerchantWebhook(supabase, updated as PaymentSession, settings as GatewaySettings)
    }
  }

  return updated
})
