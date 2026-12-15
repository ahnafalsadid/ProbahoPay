export type ProviderType = 'bkash' | 'nagad'
export type SessionStatus = 'PENDING' | 'COMPLETED' | 'EXPIRED' | 'MISMATCH' | 'CANCELLED'

export interface RegexPatternRule {
  name: string
  type: 'send_money' | 'payment' | 'cash_in'
  pattern: string
}

export interface GatewaySettings {
  merchant_id: string
  brand_name: string
  brand_tagline: string
  logo_url: string | null
  support_phone: string | null
  support_whatsapp: string | null
  maintenance_mode: boolean
  maintenance_message: string
  session_expiry_minutes: number
  redirect_delay_seconds: number
  allow_manual_trx_id: boolean
  enable_bkash: boolean
  enable_nagad: boolean
  bkash_instruction_en: string
  bkash_instruction_bn: string
  nagad_instruction_en: string
  nagad_instruction_bn: string
  strict_sender_check: boolean
  bkash_allowed_senders: string[]
  nagad_allowed_senders: string[]
  bkash_regex_patterns: RegexPatternRule[]
  nagad_regex_patterns: RegexPatternRule[]
  amount_tolerance: number
  auto_match_without_ref: boolean
  sms_global_secret: string
  default_webhook_url: string | null
  default_webhook_secret: string
  webhook_enabled: boolean
  webhook_timeout_ms: number
  bkash_fee_percent: number
  nagad_fee_percent: number
  pass_fee_to_customer: boolean
}

export interface Wallet {
  id: string
  merchant_id: string
  provider: ProviderType
  account_type: 'personal' | 'agent' | 'merchant'
  label: string
  phone_number: string
  qr_payload: string | null
  device_token: string
  is_active: boolean
  priority: number
  created_at: string
}

export interface PaymentSession {
  id: string
  merchant_id: string
  wallet_id: string | null
  order_id: string
  reference_code: string
  amount: number
  currency: string
  provider: ProviderType | null
  status: SessionStatus
  customer_name: string | null
  customer_phone: string | null
  matched_trx_id: string | null
  paid_amount: number | null
  sender_phone: string | null
  success_url: string | null
  cancel_url: string | null
  callback_url: string | null
  expires_at: string
  paid_at: string | null
  created_at: string
  base_amount: number | null
  fee_amount: number
}
