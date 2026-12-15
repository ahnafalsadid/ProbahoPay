import { z } from 'zod'
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '~~/server/utils/auth'
import { processSmsEvent } from '~~/server/utils/sessionMatcher'
import type { GatewaySettings } from '~~/shared/types/probaho'

const schema = z.object({
  sender: z.string().min(1),
  message: z.string().min(5),
  wallet_id: z.string().uuid().optional().nullable(),
})

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const payload = schema.parse(await readBody(event))
  const supabase = await serverSupabaseServiceRole(event)

  const { data: settings } = await supabase
    .from('gateway_settings')
    .select('*')
    .eq('merchant_id', merchantId)
    .single()

  if (!settings) {
    throw createError({ statusCode: 404, statusMessage: 'Gateway settings not found' })
  }

  return await processSmsEvent({
    supabase,
    merchantId,
    walletId: payload.wallet_id || null,
    settings: settings as GatewaySettings,
    rawSender: payload.sender,
    rawMessage: payload.message,
    isSimulated: true,
  })
})
