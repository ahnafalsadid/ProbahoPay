import { z } from 'zod'
import { serverSupabaseServiceRole } from '#supabase/server'
import { dispatchMerchantWebhook } from '~~/server/utils/webhook'
import type { GatewaySettings, PaymentSession } from '~~/shared/types/probaho'

const schema = z.object({
  trx_id: z.string().trim().min(4, 'Enter a valid Transaction ID').max(40),
  provider: z.string().trim().min(2).max(40).transform(v => v.toLowerCase()),
})

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  const { trx_id, provider } = schema.parse(await readBody(event))
  const normalizedTrx = trx_id.toUpperCase()
  const supabase = await serverSupabaseServiceRole(event)

  const { data: session } = await supabase
    .from('payment_sessions')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (!session || session.status !== 'PENDING') {
    throw createError({ statusCode: 400, statusMessage: 'Session is not active or already processed' })
  }
  await assertMerchantActive(event, session.merchant_id)
  const { data: settings } = await supabase
    .from('gateway_settings')
    .select('*')
    .eq('merchant_id', session.merchant_id)
    .single()

  if (!settings?.allow_manual_trx_id) {
    throw createError({ statusCode: 403, statusMessage: 'Manual TrxID verification is disabled by merchant' })
  }

  // Look up UNMATCHED SMS log with this exact TrxID
  const { data: smsLog } = await supabase
    .from('sms_logs')
    .select('*')
    .eq('merchant_id', session.merchant_id)
    .eq('parsed_trx_id', normalizedTrx)
    .eq('parsed_provider', provider)
    .eq('match_status', 'UNMATCHED')
    .maybeSingle()

  if (!smsLog) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Transaction ID not received in SMS yet. Please wait 10-20 seconds and retry.',
    })
  }

  const diff = Math.abs(Number(session.amount) - Number(smsLog.parsed_amount || 0))
  if (diff > Number(settings.amount_tolerance || 0)) {
    throw createError({
      statusCode: 400,
      statusMessage: `Amount mismatch: SMS received Tk ${smsLog.parsed_amount}, session requires Tk ${session.amount}.`,
    })
  }

  const nowIso = new Date().toISOString()
  const { data: updatedSession } = await supabase
    .from('payment_sessions')
    .update({
      status: 'COMPLETED',
      provider,
      wallet_id: smsLog.wallet_id,
      matched_trx_id: normalizedTrx,
      paid_amount: smsLog.parsed_amount,
      sender_phone: smsLog.parsed_sender_phone,
      paid_at: nowIso,
    })
    .eq('id', session.id)
    .select()
    .single()

  await supabase
    .from('sms_logs')
    .update({ match_status: 'MATCHED', session_id: session.id })
    .eq('id', smsLog.id)

  if (updatedSession) {
    await dispatchMerchantWebhook(supabase, updatedSession as PaymentSession, settings as GatewaySettings)
  }

  return { ok: true, session: updatedSession }
})
