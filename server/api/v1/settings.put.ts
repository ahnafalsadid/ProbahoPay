import { randomBytes } from 'node:crypto'
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireMerchantId } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const body = (await readBody(event)) as Record<string, unknown>
  const supabase = await serverSupabaseServiceRole(event)

  // Prevent overwriting merchant_id
  delete body.merchant_id

  if (body.rotate_sms_secret) {
    body.sms_global_secret = randomBytes(24).toString('hex')
    delete body.rotate_sms_secret
  }
  if (body.rotate_webhook_secret) {
    body.default_webhook_secret = randomBytes(24).toString('hex')
    delete body.rotate_webhook_secret
  }

  body.updated_at = new Date().toISOString()

  const { data, error } = await supabase
    .from('gateway_settings')
    .update(body)
    .eq('merchant_id', merchantId)
    .select()
    .single()

  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return data
})
