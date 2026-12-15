import { createHmac } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { GatewaySettings, PaymentSession } from '~~/shared/types/probaho'

export async function dispatchMerchantWebhook(
  supabase: SupabaseClient,
  session: PaymentSession,
  settings: GatewaySettings,
) {
  if (!settings.webhook_enabled) return

  const targetUrl = session.callback_url || settings.default_webhook_url
  if (!targetUrl) return

  const payload = {
    event: session.status === 'COMPLETED' ? 'payment.completed' : `payment.${session.status.toLowerCase()}`,
    gateway: settings.brand_name,
    timestamp: new Date().toISOString(),
    data: {
      session_id: session.id,
      order_id: session.order_id,
      reference_code: session.reference_code,
      status: session.status,
      provider: session.provider,
      base_amount: session.base_amount ?? session.amount,
      fee_amount: session.fee_amount ?? 0,
      amount: session.amount,
      paid_amount: session.paid_amount,
      currency: session.currency,
      trx_id: session.matched_trx_id,
      sender_phone: session.sender_phone,
      paid_at: session.paid_at,
    },
  }

  const bodyString = JSON.stringify(payload)
  const signature = createHmac('sha256', settings.default_webhook_secret)
    .update(bodyString)
    .digest('hex')

  let status = 0
  let responseBody = ''

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), settings.webhook_timeout_ms || 5000)

    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Probaho-Signature': signature,
        'X-Probaho-Event': payload.event,
      },
      body: bodyString,
      signal: controller.signal,
    })

    clearTimeout(timer)
    status = res.status
    responseBody = (await res.text()).slice(0, 1000)
  }
  catch (err: unknown) {
    responseBody = err instanceof Error ? err.message : 'Webhook delivery failed'
  }

  await supabase.from('webhook_logs').insert({
    merchant_id: session.merchant_id,
    session_id: session.id,
    target_url: targetUrl,
    payload,
    response_status: status,
    response_body: responseBody,
  })
}
