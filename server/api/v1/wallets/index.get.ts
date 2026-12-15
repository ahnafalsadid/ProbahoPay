// server/api/v1/wallets/index.get.ts
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const supabase = await serverSupabaseServiceRole(event)
  const { data, error } = await supabase
    .from('wallets')
    .select('*')
    .eq('merchant_id', merchantId)
    .order('priority', { ascending: true })

  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return data || []
})
