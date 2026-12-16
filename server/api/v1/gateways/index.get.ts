import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '#server/utils/auth'

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const supabase = await serverSupabaseServiceRole(event)

  const { data, error } = await supabase
    .from('payment_gateways')
    .select('*')
    .eq('merchant_id', merchantId)
    .order('sort_order', { ascending: true })

  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return data || []
})
