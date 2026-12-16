import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '#server/utils/auth'

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const id = getRouterParam(event, 'id')
  const body = (await readBody(event)) as Record<string, unknown>
  const supabase = await serverSupabaseServiceRole(event)

  delete body.id
  delete body.merchant_id
  delete body.created_at
  if (typeof body.slug === 'string') {
    body.slug = body.slug.trim().toLowerCase()
  }
  body.updated_at = new Date().toISOString()

  const { data, error } = await supabase
    .from('payment_gateways')
    .update(body)
    .eq('id', id)
    .eq('merchant_id', merchantId)
    .select()
    .single()

  if (error) throw createError({ statusCode: 400, statusMessage: error.message })
  return data
})
