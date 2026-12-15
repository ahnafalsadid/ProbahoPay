import type { GatewaySettings, ProviderType, RegexPatternRule } from '~~/shared/types/probaho'

export interface ParsedSmsResult {
  ok: boolean
  spoofBlocked?: boolean
  provider?: ProviderType
  txType?: string
  amount?: number
  senderPhone?: string
  referenceCode?: string | null
  trxId?: string
  reason?: string
}

function normalizeSender(sender: string): string {
  return sender.trim()
}

export function parseIncomingSms(
  rawSender: string,
  rawMessage: string,
  settings: GatewaySettings,
): ParsedSmsResult {
  const sender = normalizeSender(rawSender)
  const message = rawMessage.replace(/\s+/g, ' ').trim()

  // 1. Anti-Spoofing Guard: block +16247 / 0016247 / international spoofed prefixes
  if (settings.strict_sender_check) {
    if (sender.startsWith('+') || sender.startsWith('00')) {
      return {
        ok: false,
        spoofBlocked: true,
        reason: `Blocked potential spoofed sender prefix: ${sender}`,
      }
    }
  }

  const lowerSender = sender.toLowerCase()
  const bkashSenders = (settings.bkash_allowed_senders || []).map(s => s.trim().toLowerCase())
  const nagadSenders = (settings.nagad_allowed_senders || []).map(s => s.trim().toLowerCase())

  let detectedProvider: ProviderType | null = null
  if (bkashSenders.includes(lowerSender)) detectedProvider = 'bkash'
  else if (nagadSenders.includes(lowerSender)) detectedProvider = 'nagad'

  if (!detectedProvider) {
    if (settings.strict_sender_check) {
      return {
        ok: false,
        spoofBlocked: true,
        reason: `Sender "${sender}" is not in allowed bKash/Nagad sender list`,
      }
    }
    // Heuristic fallback only if strict_sender_check is disabled by admin
    if (/bkash|trxid/i.test(message)) detectedProvider = 'bkash'
    else if (/nagad|txnid/i.test(message)) detectedProvider = 'nagad'
  }

  if (!detectedProvider) {
    return { ok: false, reason: 'Could not identify provider (bKash or Nagad)' }
  }

  const rules: RegexPatternRule[] =
    detectedProvider === 'bkash'
      ? (settings.bkash_regex_patterns || [])
      : (settings.nagad_regex_patterns || [])

  for (const rule of rules) {
    try {
      const regex = new RegExp(rule.pattern, 'i')
      const match = message.match(regex)
      if (!match) continue

      const amountRaw = (match[1] || '').replace(/,/g, '')
      const amount = Number.parseFloat(amountRaw)
      const senderPhone = match[2] || undefined
      const referenceCode = match[3] ? match[3].trim() : null
      const trxId = match[4] ? match[4].trim().toUpperCase() : undefined

      if (!Number.isFinite(amount) || amount <= 0 || !trxId) {
        continue
      }

      return {
        ok: true,
        provider: detectedProvider,
        txType: rule.type,
        amount,
        senderPhone,
        referenceCode,
        trxId,
      }
    }
    catch {
      // Skip malformed admin regex safely without crashing webhook
      continue
    }
  }

  return {
    ok: false,
    provider: detectedProvider,
    reason: `SMS did not match any configured ${detectedProvider} pattern`,
  }
}
