<script setup lang="ts">
import QRCode from 'qrcode'
import type { ProviderType, SessionStatus } from '#shared/types/probaho'

interface PublicCheckoutResponse {
  session: {
    id: string
    order_id: string
    reference_code: string
    base_amount: number
    fee_amount: number
    amount: number
    currency: string
    provider: ProviderType | null
    status: SessionStatus
    matched_trx_id: string | null
    success_url: string | null
    cancel_url: string | null
    expires_at: string
    paid_at: string | null
  }
  settings: {
    brand_name: string
    brand_tagline: string
    logo_url: string | null
    support_phone: string | null
    support_whatsapp: string | null
    maintenance_mode: boolean
    maintenance_message: string
    redirect_delay_seconds: number
    enable_bkash: boolean
    enable_nagad: boolean
    bkash_instruction_en: string
    bkash_instruction_bn: string
    nagad_instruction_en: string
    nagad_instruction_bn: string
  } | null
  wallets: Array<{
    id: string
    provider: ProviderType
    account_type: 'personal' | 'agent' | 'merchant'
    label: string
    phone_number: string
    qr_payload: string | null
  }>
}

const DEFAULT_LOGO_URL = 'https://i.postimg.cc/nLzm883Y/probahopay-1c.png'

const route = useRoute()
const sessionId = computed(() => String(route.params.id))

const { data, pending, error, refresh } = await useFetch<PublicCheckoutResponse>(
  () => `/api/v1/sessions/${sessionId.value}`,
)

const selectedProvider = ref<ProviderType>('bkash')
const lang = ref<'en' | 'bn'>('en')
const showQr = ref(false)
const qrDataUrl = ref('')
const copiedKey = ref<string | null>(null)
const nowTick = ref(Date.now())
const redirectCountdown = ref<number | null>(null)

// TrxID verification state
const trxId = ref('')
const verifying = ref(false)
const verifyError = ref('')

watchEffect(() => {
  if (!data.value) return
  const { session, settings } = data.value
  if (session.provider) {
    selectedProvider.value = session.provider
  }
  else if (settings && !settings.enable_bkash && settings.enable_nagad) {
    selectedProvider.value = 'nagad'
  }
})

const activeWallet = computed(() => {
  if (!data.value) return null
  return data.value.wallets.find(w => w.provider === selectedProvider.value) || null
})

watch(
  [activeWallet, () => data.value?.session],
  async ([wallet, session]) => {
    if (!wallet || !session) {
      qrDataUrl.value = ''
      return
    }
    const payload =
      wallet.qr_payload?.trim()
      || `${selectedProvider.value.toUpperCase()} | ${wallet.phone_number} | Amount: ${session.amount} BDT`

    qrDataUrl.value = await QRCode.toDataURL(payload, {
      width: 220,
      margin: 1,
      color: { dark: '#09090B', light: '#FFFFFF' },
    })
  },
  { immediate: true },
)

const remainingSeconds = computed(() => {
  const exp = data.value?.session?.expires_at
  if (!exp) return 0
  return Math.max(0, Math.floor((new Date(exp).getTime() - nowTick.value) / 1000))
})

const formattedCountdown = computed(() => {
  const mins = Math.floor(remainingSeconds.value / 60)
  const secs = remainingSeconds.value % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
})

let tickTimer: ReturnType<typeof setInterval> | null = null

function startSuccessRedirect() {
  const s = data.value?.session
  const delay = data.value?.settings?.redirect_delay_seconds ?? 3
  if (!s?.success_url || redirectCountdown.value !== null) return

  redirectCountdown.value = delay
  const timer = setInterval(() => {
    if (redirectCountdown.value === null) {
      clearInterval(timer)
      return
    }
    if (redirectCountdown.value <= 1) {
      clearInterval(timer)
      window.location.href = s.success_url!
    }
    else {
      redirectCountdown.value -= 1
    }
  }, 1000)
}

onMounted(() => {
  tickTimer = setInterval(() => {
    nowTick.value = Date.now()
    if (remainingSeconds.value === 0 && data.value?.session.status === 'PENDING') {
      refresh()
    }
  }, 1000)

  if (data.value?.session?.status === 'COMPLETED') {
    startSuccessRedirect()
  }
})

onUnmounted(() => {
  if (tickTimer) clearInterval(tickTimer)
})

async function copyText(key: string, value: string) {
  await navigator.clipboard.writeText(value)
  copiedKey.value = key
  setTimeout(() => {
    if (copiedKey.value === key) copiedKey.value = null
  }, 1600)
}

async function verifyTransaction() {
  if (!trxId.value.trim()) return
  verifying.value = true
  verifyError.value = ''

  try {
    await $fetch(`/api/v1/sessions/${sessionId.value}/verify-manual`, {
      method: 'POST',
      body: {
        trx_id: trxId.value.trim(),
        provider: selectedProvider.value,
      },
    })
    await refresh()
    startSuccessRedirect()
  }
  catch (err: unknown) {
    verifyError.value =
      (err as { data?: { statusMessage?: string } })?.data?.statusMessage
      || 'Could not verify Transaction ID. Please check and retry.'
  }
  finally {
    verifying.value = false
  }
}
</script>

<template>
  <div class="relative min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col items-center justify-center px-4 py-8 antialiased selection:bg-rose-600 selection:text-white">
    <!-- Subtle architectural grid background -->
    <div
      class="fixed inset-0 bg-[linear-gradient(to_right,#e4e4e7_1px,transparent_1px),linear-gradient(to_bottom,#e4e4e7_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-40 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_65%,transparent_100%)] pointer-events-none"
    />

    <!-- Loading State -->
    <div
      v-if="pending"
      class="relative z-10 w-full max-w-[440px] rounded-2xl border border-zinc-200/90 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-10 text-center space-y-3"
    >
      <div class="w-8 h-8 mx-auto rounded-full border-2 border-zinc-200 border-t-rose-600 animate-spin" />
      <p class="text-xs font-mono uppercase tracking-wider text-zinc-500">Loading Checkout...</p>
    </div>

    <!-- Error / Suspended / Not Found -->
    <div
      v-else-if="error || !data"
      class="relative z-10 w-full max-w-[440px] rounded-2xl border border-zinc-200/90 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8 text-center space-y-4"
    >
      <div class="w-12 h-12 mx-auto rounded-full bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center font-semibold text-xl">
        !
      </div>
      <h1 class="text-xl font-semibold tracking-tight text-zinc-950">
        {{ error?.statusCode === 403 ? 'Payment Service Unavailable' : 'Checkout Session Not Found' }}
      </h1>
      <p class="text-sm text-zinc-500 leading-relaxed">
        {{
          error?.statusCode === 403
            ? 'This merchant payment gateway is currently disabled or suspended.'
            : 'This payment link is invalid, expired, or has been removed.'
        }}
      </p>
    </div>

    <!-- Maintenance Mode -->
    <div
      v-else-if="data.settings?.maintenance_mode"
      class="relative z-10 w-full max-w-[440px] rounded-2xl border border-zinc-200/90 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8 text-center space-y-3"
    >
      <span class="inline-flex items-center rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-mono font-medium px-3 py-1">
        MAINTENANCE
      </span>
      <h1 class="text-xl font-semibold tracking-tight text-zinc-950">{{ data.settings.brand_name }}</h1>
      <p class="text-sm text-zinc-500 leading-relaxed">{{ data.settings.maintenance_message }}</p>
    </div>

    <!-- Main Modern Checkout Card -->
    <div
      v-else
      class="relative z-10 w-full max-w-[440px] rounded-2xl border border-zinc-200/90 bg-white shadow-[0_12px_40px_rgb(0,0,0,0.05)] overflow-hidden"
    >
      <!-- Top Merchant Header -->
      <div class="bg-[#0F1117] text-white px-6 py-5 border-b border-zinc-800/90 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <img
            :src="data.settings?.logo_url || DEFAULT_LOGO_URL"
            :alt="data.settings?.brand_name || 'Probaho Pay'"
            class="h-8 w-auto max-w-[110px] rounded-lg object-contain bg-white p-1 shrink-0"
          >
          <div class="min-w-0">
            <h1 class="font-semibold text-[15px] tracking-tight text-white truncate">
              {{ data.settings?.brand_name || 'Probaho Pay' }}
            </h1>
            <p class="font-mono text-[11px] text-zinc-400 truncate mt-0.5">
              Order #{{ data.session.order_id }}
            </p>
          </div>
        </div>

        <div
          v-if="data.session.status === 'PENDING'"
          class="flex items-center gap-1.5 bg-rose-500/15 text-rose-300 border border-rose-500/30 px-3 py-1.5 rounded-full font-mono text-xs font-medium shrink-0 tabular-nums"
        >
          <svg class="w-3.5 h-3.5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="9" />
            <path stroke-linecap="round" d="M12 7v5l3 2" />
          </svg>
          <span>{{ formattedCountdown }}</span>
        </div>
        <span
          v-else
          class="bg-zinc-800 text-zinc-200 border border-zinc-700 px-3 py-1 rounded-full font-mono text-[11px] font-medium uppercase shrink-0"
        >
          {{ data.session.status }}
        </span>
      </div>

      <!-- Amount Summary Strip -->
      <div class="px-6 py-5 border-b border-zinc-200/80 flex items-center justify-between gap-4 bg-white">
        <div>
          <p class="text-xs font-medium text-zinc-500">Total Payable Amount</p>
          <div class="flex items-baseline gap-1.5 mt-1">
            <span class="text-3xl font-semibold tracking-[-0.03em] text-zinc-950 tabular-nums">
              ৳{{ Number(data.session.amount).toLocaleString('en-BD', { minimumFractionDigits: 2 }) }}
            </span>
            <span class="text-xs font-mono font-medium text-zinc-500">BDT</span>
          </div>
          <p v-if="data.session.fee_amount > 0" class="text-[11px] font-mono text-zinc-500 mt-1">
            Base ৳{{ data.session.base_amount }} + Charge ৳{{ data.session.fee_amount }}
          </p>
        </div>

        <button
          v-if="data.session.status === 'PENDING'"
          type="button"
          class="px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 hover:border-zinc-300 text-xs font-medium text-zinc-700 transition-colors cursor-pointer shrink-0"
          @click="copyText('amount', String(data.session.amount))"
        >
          {{ copiedKey === 'amount' ? 'Copied ✓' : 'Copy ৳' }}
        </button>
      </div>

      <!-- STATE: COMPLETED RECEIPT -->
      <div v-if="data.session.status === 'COMPLETED'" class="p-6 sm:p-7 space-y-6">
        <div class="text-center space-y-2">
          <div class="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
            <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 class="text-lg font-semibold tracking-tight text-zinc-950 pt-1">Payment Verified</h2>
          <p class="text-xs text-zinc-500">Your transaction has been confirmed successfully.</p>
        </div>

        <div class="bg-zinc-50 rounded-xl p-4 space-y-2.5 text-xs border border-zinc-200/80">
          <div class="flex justify-between">
            <span class="text-zinc-500">Order ID</span>
            <span class="font-mono font-medium text-zinc-900">{{ data.session.order_id }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-zinc-500">Method</span>
            <span class="font-medium uppercase text-zinc-900">{{ data.session.provider || selectedProvider }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-zinc-500">Transaction ID</span>
            <span class="font-mono font-semibold text-rose-600">{{ data.session.matched_trx_id }}</span>
          </div>
          <div class="flex justify-between border-t border-zinc-200/80 pt-2.5">
            <span class="text-zinc-500">Amount Paid</span>
            <span class="font-mono font-semibold text-zinc-950 tabular-nums">৳{{ Number(data.session.amount).toFixed(2) }}</span>
          </div>
        </div>

        <div v-if="data.session.success_url" class="space-y-2.5 text-center">
          <p v-if="redirectCountdown !== null" class="text-xs font-mono text-zinc-500">
            Redirecting back in {{ redirectCountdown }}s...
          </p>
          <a
            :href="data.session.success_url"
            class="block w-full py-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-sm font-medium transition-colors"
          >
            Continue to Merchant →
          </a>
        </div>
      </div>

      <!-- STATE: EXPIRED / CANCELLED / MISMATCH -->
      <div v-else-if="data.session.status !== 'PENDING'" class="p-7 text-center space-y-4">
        <div class="w-12 h-12 mx-auto rounded-full bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center font-semibold text-lg">
          ✕
        </div>
        <div class="space-y-1">
          <h2 class="text-lg font-semibold tracking-tight text-zinc-950">Payment Window {{ data.session.status }}</h2>
          <p class="text-xs text-zinc-500 leading-relaxed">
            This checkout session is no longer active. Please return to the merchant to start a new payment.
          </p>
        </div>
        <a
          v-if="data.session.cancel_url"
          :href="data.session.cancel_url"
          class="inline-block w-full py-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-sm font-medium transition-colors"
        >
          Return to Store
        </a>
      </div>

      <!-- STATE: ACTIVE PENDING CHECKOUT -->
      <div v-else class="p-6 space-y-5">
        <!-- Segmented Provider Switcher -->
        <div v-if="!data.session.provider" class="space-y-2">
          <span class="text-xs font-medium text-zinc-600">Select Payment Method</span>
          <div class="grid grid-cols-2 gap-1.5 p-1 bg-zinc-100 rounded-xl border border-zinc-200/80">
            <button
              v-if="data.settings?.enable_bkash !== false"
              type="button"
              class="py-2 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer"
              :class="
                selectedProvider === 'bkash'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-zinc-600 hover:bg-white hover:text-zinc-950'
              "
              @click="selectedProvider = 'bkash'; verifyError = ''"
            >
              bKash
            </button>
            <button
              v-if="data.settings?.enable_nagad !== false"
              type="button"
              class="py-2 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer"
              :class="
                selectedProvider === 'nagad'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-zinc-600 hover:bg-white hover:text-zinc-950'
              "
              @click="selectedProvider = 'nagad'; verifyError = ''"
            >
              Nagad
            </button>
          </div>
        </div>

        <!-- No Wallet Configured -->
        <div
          v-if="!activeWallet"
          class="rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-center text-xs font-medium text-rose-700"
        >
          No active {{ selectedProvider.toUpperCase() }} wallet configured yet.
        </div>

        <template v-else>
          <!-- Step 1: Wallet Number & QR -->
          <div class="rounded-xl border border-zinc-200/90 bg-zinc-50/80 p-4 space-y-3">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="w-5 h-5 rounded-full bg-zinc-950 text-white text-[11px] font-mono font-medium flex items-center justify-center">
                  1
                </span>
                <span class="text-xs font-semibold text-zinc-900">
                  Send to {{ selectedProvider }} ({{ activeWallet.account_type }})
                </span>
              </div>

              <button
                type="button"
                class="text-xs font-medium text-rose-600 hover:text-rose-700 transition-colors cursor-pointer"
                @click="showQr = !showQr"
              >
                {{ showQr ? 'Hide QR' : 'Show QR' }}
              </button>
            </div>

            <!-- Copyable Number Box -->
            <div class="flex items-center justify-between gap-2 bg-white border border-zinc-200 rounded-xl px-3.5 py-2.5">
              <span class="font-mono font-semibold text-base sm:text-lg tracking-wider text-zinc-950">
                {{ activeWallet.phone_number }}
              </span>
              <button
                type="button"
                class="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium transition-colors cursor-pointer"
                @click="copyText('phone', activeWallet.phone_number)"
              >
                {{ copiedKey === 'phone' ? 'Copied ✓' : 'Copy' }}
              </button>
            </div>

            <!-- Expandable QR Code -->
            <div v-if="showQr && qrDataUrl" class="bg-white border border-zinc-200/80 rounded-xl p-4 flex flex-col items-center gap-2">
              <img :src="qrDataUrl" alt="Payment QR" class="w-40 h-40 object-contain">
              <span class="text-[11px] font-mono text-zinc-500">
                Scan with {{ selectedProvider.toUpperCase() }} App
              </span>
            </div>

            <!-- Compact EN / BN Instruction Switcher -->
            <div class="pt-1 space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-medium text-zinc-500">Instructions</span>
                <div class="flex border border-zinc-200 rounded-lg overflow-hidden bg-white p-0.5 text-[10px] font-mono font-medium">
                  <button
                    type="button"
                    class="px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                    :class="lang === 'en' ? 'bg-zinc-950 text-white' : 'text-zinc-600 hover:text-zinc-950'"
                    @click="lang = 'en'"
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    class="px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                    :class="lang === 'bn' ? 'bg-zinc-950 text-white' : 'text-zinc-600 hover:text-zinc-950'"
                    @click="lang = 'bn'"
                  >
                    বাংলা
                  </button>
                </div>
              </div>
              <p class="text-xs text-zinc-600 leading-relaxed">
                <template v-if="lang === 'en'">
                  {{
                    selectedProvider === 'bkash'
                      ? data.settings?.bkash_instruction_en
                      : data.settings?.nagad_instruction_en
                  }}
                </template>
                <template v-else>
                  {{
                    selectedProvider === 'bkash'
                      ? data.settings?.bkash_instruction_bn
                      : data.settings?.nagad_instruction_bn
                  }}
                </template>
              </p>
            </div>
          </div>

          <!-- Step 2: Submit Transaction ID (Primary Confirmation) -->
          <form class="space-y-3" @submit.prevent="verifyTransaction">
            <div class="flex items-center gap-2">
              <span class="w-5 h-5 rounded-full bg-rose-600 text-white text-[11px] font-mono font-medium flex items-center justify-center">
                2
              </span>
              <label for="trxInput" class="text-xs font-semibold text-zinc-900">
                Enter {{ selectedProvider === 'bkash' ? 'bKash TrxID' : 'Nagad TxnID' }} to Confirm
              </label>
            </div>

            <input
              id="trxInput"
              v-model="trxId"
              type="text"
              required
              autocomplete="off"
              placeholder="e.g. DDJ2C1PAD6"
              class="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 font-mono text-sm font-semibold uppercase tracking-widest text-zinc-950 placeholder:font-normal placeholder:tracking-normal placeholder:text-zinc-400 transition-colors focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/10"
            >

            <div
              v-if="verifyError"
              class="rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs font-medium text-rose-700"
            >
              {{ verifyError }}
            </div>

            <button
              type="submit"
              :disabled="verifying || !trxId.trim()"
              class="w-full py-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-medium text-sm tracking-wide shadow-xs transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <span
                v-if="verifying"
                class="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin"
              />
              <span>{{ verifying ? 'Verifying Payment...' : 'Verify & Confirm Payment' }}</span>
            </button>
          </form>
        </template>
      </div>

      <!-- Subtle Footer -->
      <div class="px-6 py-3.5 bg-zinc-50 border-t border-zinc-200/80 flex items-center justify-between text-[11px] text-zinc-500">
        <span class="flex items-center gap-1.5 font-medium text-zinc-600">
          <svg class="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 3l7 4v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V7l7-4z" />
          </svg>
          Secured by Probaho Pay
        </span>
        <span v-if="data.settings?.support_phone" class="font-mono">
          {{ data.settings.support_phone }}
        </span>
      </div>
    </div>
  </div>
</template>
