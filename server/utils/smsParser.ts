import type { GatewaySettings, PaymentGateway } from '#shared/types/probaho'

export interface ParsedSmsResult {
  ok: boolean
  spoofBlocked?: boolean
  provider?: string
  gatewayName?: string
  txType?: string
  matchedRule?: string
  amount?: number
  senderPhone?: string
  referenceCode?: string | null
  trxId?: string
  reason?: string
}

export function parseIncomingSms(
  rawSender: string,
  rawMessage: string,
  settings: GatewaySettings,
  gateways: PaymentGateway[],
): ParsedSmsResult {
  const sender = rawSender.trim()
  const message = rawMessage.replace(/\s+/g, ' ').trim()

  // 1. Anti-Spoofing Guard
  if (settings.strict_sender_check && (sender.startsWith('+') || sender.startsWith('00'))) {
    return {
      ok: false,
      spoofBlocked: true,
      reason: `Blocked potential spoofed sender prefix: ${sender}`,
    }
  }

  const enabledGateways = (gateways || []).filter(g => g.is_enabled)
  const lowerSender = sender.toLowerCase()

  // Find all enabled gateways whose allowed_senders include this sender
  const senderMatchedGateways = enabledGateways.filter(g =>
    (g.allowed_senders || []).some(s => s.trim().toLowerCase() === lowerSender),
  )

  if (settings.strict_sender_check && senderMatchedGateways.length === 0) {
    return {
      ok: false,
      spoofBlocked: true,
      reason: `Sender "${sender}" is not in any active gateway's allowed senders list`,
    }
  }

  // If strict check is off and sender didn't match directly, test all enabled gateways
  const candidateGateways = senderMatchedGateways.length > 0 ? senderMatchedGateways : enabledGateways

  for (const gw of candidateGateways) {
    for (const rule of gw.regex_patterns || []) {
      try {
        const regex = new RegExp(rule.pattern, 'i')
        const match = message.match(regex)
        if (!match) continue

        // Prefer Named Groups (?<amount>, ?<trx_id>, ?<sender>, ?<ref>), fallback to positional groups
        const groups = match.groups || {}
        const amountRaw = (groups.amount ?? match[1] ?? '').replace(/,/g, '')
        const amount = Number.parseFloat(amountRaw)
        const trxId = (groups.trx_id ?? match[4] ?? match[2] ?? '').trim().toUpperCase()
        const senderPhone = (groups.sender ?? (groups.trx_id ? undefined : match[2]))?.trim()
        const referenceCode = (groups.ref ?? (groups.trx_id ? undefined : match[3]))?.trim() || null

        if (!Number.isFinite(amount) || amount <= 0 || !trxId) {
          continue
        }

        return {
          ok: true,
          provider: gw.slug,
          gatewayName: gw.name,
          txType: rule.type,
          matchedRule: rule.name,
          amount,
          senderPhone,
          referenceCode,
          trxId,
        }
      }
      catch {
        continue
      }
    }
  }

  return {
    ok: false,
    provider: candidateGateways[0]?.slug,
    reason: `SMS from "${sender}" did not match any configured gateway regex pattern`,
  }
}
