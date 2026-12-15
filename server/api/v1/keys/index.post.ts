// server/api/v1/keys/index.post.ts
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { serverSupabaseServiceRole } from '#supabase/server'
import { hashApiSecret, requireMerchantId } from '~~/server/utils/auth'

const schema = z.object({
  label: z.string().min(1).max(60).default('Production Store Key'),
})

export default defineEventHandler(async (event) => {
  const merchantId = await requireMerchantId(event)
  const { label } = schema.parse(await readBody(event))
  const supabase = await serverSupabaseServiceRole(event)

  const plainSecret = 'sk_live_' + randomBytes(24).toString('hex')
  const secretHash = hashApiSecret(plainSecret)
  const secretPrefix = plainSecret.slice(0, 14) + '...'

  const { data, error } = await supabase
    .from('api_keys')
    .insert({
      merchant_id: merchantId,
      label,
      secret_key_hash: secretHash,
      secret_prefix: secretPrefix,
    })
    .select('id, label, public_key, secret_prefix, is_active, created_at')
    .single()

  if (error) throw createError({ statusCode: 500, statusMessage: error.message })

  // Plain secret is returned ONCE on creation
  return { ...data, plain_secret: plainSecret }
})
