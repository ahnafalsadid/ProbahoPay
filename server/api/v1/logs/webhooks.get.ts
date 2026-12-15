// server/api/v1/logs/webhooks.get.ts
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const supabase = await serverSupabaseServiceRole(event)
  const { data, error } = await supabase
    .from('webhook_logs')
    .select('*')
    .eq('merchant_id', merchantId)
    .order('delivered_at', { ascending: false })
    .limit(50)

  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return data || []
})
