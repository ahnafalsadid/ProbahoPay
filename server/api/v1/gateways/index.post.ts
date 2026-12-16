import { z } from 'zod'
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '#server/utils/auth'

const regexRuleSchema = z.object({
  name: z.string().min(1),
  type: z.enum(['send_money', 'payment', 'cash_in']).default('send_money'),
  pattern: z.string().min(1),
})

const schema = z.object({
  slug: z.string().trim().min(2).max(40).regex(/^[a-z0-9_-]+$/i, 'Slug must be alphanumeric'),
  name: z.string().trim().min(1).max(60),
  icon_key: z.string().optional().nullable(),
  icon_url: z.string().url().optional().nullable().or(z.literal('')),
  is_enabled: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(1).default(10),
  fee_percent: z.coerce.number().min(0).max(50).default(0),
  trx_label: z.string().trim().min(2).max(30).default('TrxID'),
  instruction_en: z.string().default(''),
  instruction_bn: z.string().default(''),
  allowed_senders: z.array(z.string()).default([]),
  regex_patterns: z.array(regexRuleSchema).default([]),
})

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const body = schema.parse(await readBody(event))
  const supabase = await serverSupabaseServiceRole(event)

  const { data, error } = await supabase
    .from('payment_gateways')
    .insert({
      ...body,
      slug: body.slug.toLowerCase(),
      icon_url: body.icon_url || null,
      merchant_id: merchantId,
    })
    .select()
    .single()

  if (error) throw createError({ statusCode: 400, statusMessage: error.message })
  return data
})
