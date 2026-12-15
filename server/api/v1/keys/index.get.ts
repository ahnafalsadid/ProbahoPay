// server/api/v1/keys/index.get.ts
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const supabase = await serverSupabaseServiceRole(event)
  const { data, error } = await supabase
    .from('api_keys')
    .select('id, label, public_key, secret_prefix, is_active, last_used_at, created_at')
    .eq('merchant_id', merchantId)
    .order('created_at', { ascending: false })

  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return data || []
})
