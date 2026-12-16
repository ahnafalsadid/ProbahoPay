// server/api/v1/wallets/index.post.ts
import { z } from 'zod'
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '~~/server/utils/auth'

const schema = z.object({
  provider: z.string().trim().min(2).max(40).transform(v => v.toLowerCase()),
  account_type: z.enum(['personal', 'agent', 'merchant']),
  label: z.string().min(1).max(60),
  phone_number: z.string().min(6).max(25),
  qr_payload: z.string().optional().nullable(),
  priority: z.coerce.number().int().min(1).default(1),
})

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const body = schema.parse(await readBody(event))
  const supabase = await serverSupabaseServiceRole(event)

  const { data, error } = await supabase
    .from('wallets')
    .insert({ ...body, merchant_id: merchantId })
    .select()
    .single()

  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return data
})
