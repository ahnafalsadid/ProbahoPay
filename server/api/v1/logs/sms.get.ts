// server/api/v1/logs/sms.get.ts
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const supabase = await serverSupabaseServiceRole(event)
  const { data, error } = await supabase
    .from('sms_logs')
    .select('*')
    .eq('merchant_id', merchantId)
    .order('received_at', { ascending: false })
    .limit(100)

  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return data || []
})
