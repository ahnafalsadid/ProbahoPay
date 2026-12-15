// server/api/v1/wallets/[id].patch.ts
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const id = getRouterParam(event, 'id')
  const body = (await readBody(event)) as Record<string, unknown>
  const supabase = await serverSupabaseServiceRole(event)

  delete body.id
  delete body.merchant_id

  const { data, error } = await supabase
    .from('wallets')
    .update(body)
    .eq('id', id)
    .eq('merchant_id', merchantId)
    .select()
    .single()

  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return data
})
