import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '~~/server/utils/auth'
import { expireStaleSessions } from '~~/server/utils/sessionMatcher'

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const supabase = await serverSupabaseServiceRole(event)

  await expireStaleSessions(supabase, merchantId)

  const query = getQuery(event)
  let req = supabase
    .from('payment_sessions')
    .select('*')
    .eq('merchant_id', merchantId)
    .order('created_at', { ascending: false })
    .limit(100)

  if (query.status && query.status !== 'ALL') {
    req = req.eq('status', String(query.status))
  }

  const { data, error } = await req
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })

  return data || []
})
