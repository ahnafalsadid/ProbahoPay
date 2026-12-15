import type { SupabaseClient } from '@supabase/supabase-js'
import type { GatewaySettings, PaymentSession } from '~~/shared/types/probaho'
import { parseIncomingSms } from './smsParser'
import { dispatchMerchantWebhook } from './webhook'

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

  // Lazy-expire old pending sessions so no external cronjob is needed
  await expireStaleSessions(supabase, merchantId)

  const parsed = parseIncomingSms(rawSender, rawMessage, settings)

  // 1. Spoof blocked or parse failed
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
      matched: false,
      status: matchStatus,
      reason: parsed.reason || 'Failed to parse SMS',
      smsLog: logRow,
    }
  }

  // 2. Anti-Replay Check: ensure TrxID has never been logged before
  const { data: existingTrx } = await supabase
    .from('sms_logs')
    .select('id')
    .eq('parsed_trx_id', parsed.trxId)
    .maybeSingle()

  if (existingTrx) {
    return {
      matched: false,
      status: 'DUPLICATE',
      reason: `Duplicate TrxID ${parsed.trxId} rejected`,
    }
  }

  // 3. Find matching PENDING session
  let candidateSession: PaymentSession | null = null

  if (parsed.referenceCode) {
    const { data } = await supabase
      .from('payment_sessions')
      .select('*')
      .eq('merchant_id', merchantId)
      .eq('status', 'PENDING')
      .ilike('reference_code', parsed.referenceCode)
      .maybeSingle()

    candidateSession = data as PaymentSession | null
  }
  else if (settings.auto_match_without_ref) {
    // Optional fallback: match ONLY if exactly 1 pending session matches the exact amount
    const { data: candidates } = await supabase
      .from('payment_sessions')
      .select('*')
      .eq('merchant_id', merchantId)
      .eq('status', 'PENDING')
      .eq('amount', parsed.amount)

    if (candidates && candidates.length === 1) {
      candidateSession = candidates[0] as PaymentSession
    }
  }

  // 4. If no active session matched, store as UNMATCHED (available for manual TrxID lookup)
  if (!candidateSession) {
    const { data: unmatchedLog } = await supabase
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

    return {
      matched: false,
      status: 'UNMATCHED',
      reason: 'SMS verified and logged, but no active pending session matched Reference ID',
      smsLog: unmatchedLog,
    }
  }

  // 5. Verify Amount (within configured tolerance)
  const diff = Math.abs(Number(candidateSession.amount) - parsed.amount)
  const tolerance = Number(settings.amount_tolerance || 0)

  if (diff > tolerance) {
    await supabase
      .from('payment_sessions')
      .update({
        status: 'MISMATCH',
        provider: parsed.provider,
        matched_trx_id: parsed.trxId,
        paid_amount: parsed.amount,
        sender_phone: parsed.senderPhone || null,
      })
      .eq('id', candidateSession.id)

    const { data: mismatchLog } = await supabase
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
        match_status: 'MISMATCH',
        session_id: candidateSession.id,
        is_simulated: isSimulated,
      })
      .select()
      .single()

    return {
      matched: false,
      status: 'MISMATCH',
      reason: `Expected Tk ${candidateSession.amount}, received Tk ${parsed.amount}`,
      sessionId: candidateSession.id,
      smsLog: mismatchLog,
    }
  }

  // 6. Complete Payment Session (Triggers Supabase Realtime to Checkout + Dashboard!)
  const nowIso = new Date().toISOString()
  const { data: updatedSession, error: updateErr } = await supabase
    .from('payment_sessions')
    .update({
      status: 'COMPLETED',
      provider: parsed.provider,
      wallet_id: walletId || candidateSession.wallet_id,
      matched_trx_id: parsed.trxId,
      paid_amount: parsed.amount,
      sender_phone: parsed.senderPhone || null,
      paid_at: nowIso,
    })
    .eq('id', candidateSession.id)
    .select()
    .single()

  if (updateErr || !updatedSession) {
    throw createError({ statusCode: 500, statusMessage: updateErr?.message || 'Session update failed' })
  }

  const { data: matchedLog } = await supabase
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
      match_status: 'MATCHED',
      session_id: updatedSession.id,
      is_simulated: isSimulated,
    })
    .select()
    .single()

  // 7. Fire signed webhook to external merchant server
  await dispatchMerchantWebhook(supabase, updatedSession as PaymentSession, settings)

  return {
    matched: true,
    status: 'COMPLETED',
    session: updatedSession,
    smsLog: matchedLog,
  }
}
