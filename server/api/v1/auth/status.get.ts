// server/api/v1/auth/status.get.ts
import { serverSupabaseServiceRole, serverSupabaseUser } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event)
  const userId = (user as { id?: string; sub?: string } | null)?.id || user?.sub

  if (!userId) {
    return { authenticated: false, is_active: false }
  }

  const supabase = await serverSupabaseServiceRole(event)
  const { data: merchant } = await supabase
    .from('merchants')
    .select('id, is_active, business_name')
    .eq('id', userId)
    .maybeSingle()

  return {
    authenticated: true,
    merchant_id: userId,
    is_active: Boolean(merchant?.is_active),
    business_name: merchant?.business_name || null,
  }
})
