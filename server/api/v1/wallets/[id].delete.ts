// server/api/v1/wallets/[id].delete.ts
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const id = getRouterParam(event, 'id')
  const supabase = await serverSupabaseServiceRole(event)

  const { error } = await supabase
    .from('wallets')
    .delete()
    .eq('id', id)
    .eq('merchant_id', merchantId)

  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return { deleted: true }
})
