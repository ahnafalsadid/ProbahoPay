import { serverSupabaseServiceRole } from '#supabase/server'
import { safeCompare } from '~~/server/utils/auth'
import { processSmsEvent } from '~~/server/utils/sessionMatcher'
import type { GatewaySettings } from '~~/shared/types/probaho'

export default defineEventHandler(async (event) => {
  const body = (await readBody(event).catch(() => ({}))) as Record<string, unknown>
  const query = getQuery(event)

  const authHeader = getHeader(event, 'authorization')
  const token =
    String(
      query.token
      || getHeader(event, 'x-device-token')
      || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '')
      || body.token
      || body.secret
      || '',
    ).trim()

  if (!token) {
    throw createError({ statusCode: 401, statusMessage: 'Missing device or gateway secret token' })
  }

  const rawSender = String(body.sender || body.from || body.address || '').trim()
  const rawMessage = String(body.message || body.body || body.text || body.content || '').trim()

  if (!rawSender || !rawMessage) {
    throw createError({ statusCode: 400, statusMessage: 'Missing sender or message body' })
  }

  const supabase = await serverSupabaseServiceRole(event)

  // 1. Try matching wallet-specific device_token first
  let merchantId: string | null = null
  let walletId: string | null = null

  const { data: wallet } = await supabase
    .from('wallets')
    .select('id, merchant_id, is_active')
    .eq('device_token', token)
    .maybeSingle()

  if (wallet) {
    merchantId = wallet.merchant_id
    walletId = wallet.id
  }
  else {
    // 2. Fallback: match global sms_global_secret from gateway_settings
    const { data: settingsList } = await supabase
      .from('gateway_settings')
      .select('merchant_id, sms_global_secret')

    const matchedSettings = (settingsList || []).find(s => safeCompare(s.sms_global_secret, token))
    if (matchedSettings) {
      merchantId = matchedSettings.merchant_id
    }
  }

  if (!merchantId) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid device or gateway token' })
  }

  const { data: settings, error: settingsErr } = await supabase
    .from('gateway_settings')
    .select('*')
    .eq('merchant_id', merchantId)
    .single()

  if (settingsErr || !settings) {
    throw createError({ statusCode: 500, statusMessage: 'Gateway settings not initialized' })
  }

  await assertMerchantActive(event, merchantId)

  return await processSmsEvent({
    supabase,
    merchantId,
    walletId,
    settings: settings as GatewaySettings,
    rawSender,
    rawMessage,
    isSimulated: false,
  })
})
