import { z } from 'zod'
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '#server/utils/auth'
import { parseIncomingSms } from '#server/utils/smsParser'
import type { GatewaySettings, PaymentGateway } from '#shared/types/probaho'

const schema = z.object({
  sender: z.string().min(1),
  message: z.string().min(1),
  gateway: z.object({
    slug: z.string(),
    name: z.string(),
    allowed_senders: z.array(z.string()),
    regex_patterns: z.array(z.object({
      name: z.string(),
      type: z.enum(['send_money', 'payment', 'cash_in']),
      pattern: z.string(),
    })),
  }),
})

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const { sender, message, gateway } = schema.parse(await readBody(event))
  const supabase = await serverSupabaseServiceRole(event)

  const { data: settings } = await supabase
    .from('gateway_settings')
    .select('*')
    .eq('merchant_id', merchantId)
    .single()

  const draftGateway = {
    ...gateway,
    id: 'test',
    merchant_id: merchantId,
    icon_key: null,
    icon_url: null,
    is_enabled: true,
    sort_order: 1,
    fee_percent: 0,
    trx_label: 'TrxID',
    instruction_en: '',
    instruction_bn: '',
    created_at: '',
    updated_at: '',
  } as PaymentGateway

  return parseIncomingSms(sender, message, settings as GatewaySettings, [draftGateway])
})
