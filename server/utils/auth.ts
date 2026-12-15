import { createHash, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import { serverSupabaseServiceRole, serverSupabaseUser } from '#supabase/server'

export async function assertMerchantActive(event: H3Event, merchantId: string) {
  const supabase = await serverSupabaseServiceRole(event)
  const { data: merchant } = await supabase
    .from('merchants')
    .select('id, is_active')
    .eq('id', merchantId)
    .maybeSingle()

  if (!merchant || !merchant.is_active) {
    throw createError({
      statusCode: 403,
      statusMessage: 'MERCHANT_INACTIVE: This merchant account is disabled.',
    })
  }
}

export async function requireMerchantId(event: H3Event): Promise<string> {
  const user = await serverSupabaseUser(event)
  const userId = (user as { id?: string; sub?: string } | null)?.id || user?.sub

  if (!userId) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized operator session' })
  }

  await assertMerchantActive(event, userId)
  return userId
}

export function hashApiSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex')
}

export function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

export async function authenticateSessionCreator(event: H3Event): Promise<string> {
  const authHeader = getHeader(event, 'authorization')
  const apiKeyHeader = getHeader(event, 'x-api-key')
  const rawSecret = apiKeyHeader || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null)

  if (rawSecret) {
    const supabase = await serverSupabaseServiceRole(event)
    const hashed = hashApiSecret(rawSecret)
    const { data: keyRow } = await supabase
      .from('api_keys')
      .select('id, merchant_id, is_active')
      .eq('secret_key_hash', hashed)
      .eq('is_active', true)
      .maybeSingle()

    if (!keyRow) {
      throw createError({ statusCode: 401, statusMessage: 'Invalid or revoked API Secret Key' })
    }

    await assertMerchantActive(event, keyRow.merchant_id)

    await supabase
      .from('api_keys')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', keyRow.id)

    return keyRow.merchant_id
  }

  return await requireMerchantId(event)
}
