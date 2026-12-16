import type { SupabaseClient } from '@supabase/supabase-js'
import type { GatewaySettings, PaymentGateway } from '#shared/types/probaho'
import { parseIncomingSms } from './smsParser'

export async function expireStaleSessions(supabase: SupabaseClient, merchantId: string) {
  await supabase
    .from('payment_sessions')
    .update({ status: 'EXPIRED' })
    .eq('merchant_id', merchantId)
    .eq('status', 'PENDING')
    .lt('expires_at', new Date().toISOString())
}

export async function processSmsEvent(params: {
  supabase: SupabaseClient
  merchantId: string
  walletId: string | null
  settings: GatewaySettings
  rawSender: string
  rawMessage: string
  isSimulated?: boolean
}) {
  const { supabase, merchantId, walletId, settings, rawSender, rawMessage, isSimulated = false } = params

  await expireStaleSessions(supabase, merchantId)

  const { data: gateways } = await supabase
    .from('payment_gateways')
    .select('*')
    .eq('merchant_id', merchantId)
    .eq('is_enabled', true)
    .order('sort_order', { ascending: true })

  const parsed = parseIncomingSms(rawSender, rawMessage, settings, (gateways || []) as PaymentGateway[])

  if (!parsed.ok || !parsed.trxId || !parsed.amount || !parsed.provider) {
    const matchStatus = parsed.spoofBlocked ? 'SPOOF_BLOCKED' : 'PARSE_FAILED'
    const { data: logRow } = await supabase
      .from('sms_logs')
      .insert({
        merchant_id: merchantId,
        wallet_id: walletId,
        raw_sender: rawSender,
        raw_message: rawMessage,
        parsed_provider: parsed.provider || null,
        match_status: matchStatus,
        is_simulated: isSimulated,
      })
      .select()
      .single()

    return {
      stored: false,
      status: matchStatus,
      reason: parsed.reason || 'Failed to parse SMS',
      smsLog: logRow,
    }
  }

  const { data: existingTrx } = await supabase
    .from('sms_logs')
    .select('id')
    .eq('parsed_trx_id', parsed.trxId)
    .maybeSingle()

  if (existingTrx) {
    return {
      stored: false,
      status: 'DUPLICATE',
      reason: `Duplicate TrxID ${parsed.trxId} rejected`,
    }
  }

  const { data: smsLog, error } = await supabase
    .from('sms_logs')
    .insert({
      merchant_id: merchantId,
      wallet_id: walletId,
      raw_sender: rawSender,
      raw_message: rawMessage,
      parsed_provider: parsed.provider,
      parsed_amount: parsed.amount,
      parsed_trx_id: parsed.trxId,
      parsed_reference: parsed.referenceCode || null,
      parsed_sender_phone: parsed.senderPhone || null,
      match_status: 'UNMATCHED',
      is_simulated: isSimulated,
    })
    .select()
    .single()

  if (error) {
    throw createError({ statusCode: 500, statusMessage: error.message })
  }

  return {
    stored: true,
    status: 'READY_FOR_TRX_VERIFICATION',
    trx_id: parsed.trxId,
    provider: parsed.provider,
    gateway_name: parsed.gatewayName,
    amount: parsed.amount,
    smsLog,
  }
}
