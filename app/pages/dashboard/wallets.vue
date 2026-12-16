<script setup lang="ts">
import type { GatewaySettings, PaymentGateway, Wallet } from '#shared/types/probaho'

definePageMeta({ layout: 'dashboard' })

const config = useRuntimeConfig()
const { data: gateways } = await useFetch<PaymentGateway[]>('/api/v1/gateways')
const { data: wallets, refresh } = await useFetch<Wallet[]>('/api/v1/wallets')
const { data: settings } = await useFetch<GatewaySettings>('/api/v1/settings')

const allSendersList = computed(() => {
  const set = new Set<string>()
  for (const g of gateways.value || []) {
    if (g.is_enabled) {
      for (const s of g.allowed_senders || []) set.add(s)
    }
  }
  return Array.from(set).join(', ')
})

const form = reactive({
  provider: 'bkash' as string,
  account_type: 'personal' as 'personal' | 'agent' | 'merchant',
  label: '',
  phone_number: '',
  qr_payload: '',
  priority: 1,
})

const saving = ref(false)
const copied = ref<string | null>(null)
const errorMsg = ref('')

const baseWebhookUrl = computed(() => `${config.public.appUrl.replace(/\/$/, '')}/api/v1/webhooks/sms`)

async function addWallet() {
  saving.value = true
  errorMsg.value = ''
  try {
    await $fetch('/api/v1/wallets', {
      method: 'POST',
      body: {
        ...form,
        label: form.label || `${form.provider.toUpperCase()} ${form.account_type}`,
        qr_payload: form.qr_payload || null,
      },
    })
    form.label = ''
    form.phone_number = ''
    form.qr_payload = ''
    await refresh()
  }
  catch (err: unknown) {
    errorMsg.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'Failed to add wallet'
  }
  finally {
    saving.value = false
  }
}

async function toggleWallet(w: Wallet) {
  await $fetch(`/api/v1/wallets/${w.id}`, {
    method: 'PATCH',
    body: { is_active: !w.is_active },
  })
  await refresh()
}

async function deleteWallet(id: string) {
  if (!confirm('Delete this wallet?')) return
  await $fetch(`/api/v1/wallets/${id}`, { method: 'DELETE' })
  await refresh()
}

async function copyText(key: string, val: string) {
  await navigator.clipboard.writeText(val)
  copied.value = key
  setTimeout(() => {
    if (copied.value === key) copied.value = null
  }, 1500)
}
</script>

<template>
  <div class="space-y-6 text-zinc-900">
    <div class="grid lg:grid-cols-12 gap-6">
      <!-- Add Wallet Form -->
      <form
        class="lg:col-span-5 rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]"
        @submit.prevent="addWallet"
      >
        <div>
          <h1 class="font-semibold text-xl tracking-[-0.02em] text-zinc-950">Add Gateway Wallet</h1>
          <p class="text-xs text-zinc-500 mt-1">Configure a receiving wallet and generate its SMS webhook endpoint.</p>
        </div>

        <div
          v-if="errorMsg"
          class="rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs font-medium text-rose-700"
        >
          {{ errorMsg }}
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="block text-xs font-medium text-zinc-700">Provider</label>
            <select
              v-model="form.provider"
              class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-950 focus:border-zinc-950 focus:outline-none"
            >
              <option v-for="gw in gateways || []" :key="gw.id" :value="gw.slug">
                {{ gw.name }} ({{ gw.slug }})
              </option>
            </select>
          </div>
          <div class="space-y-1.5">
            <label class="block text-xs font-medium text-zinc-700">Account Type</label>
            <select
              v-model="form.account_type"
              class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-950 focus:border-zinc-950 focus:outline-none"
            >
              <option value="personal">Personal</option>
              <option value="agent">Agent</option>
              <option value="merchant">Merchant</option>
            </select>
          </div>
        </div>

        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Wallet Phone Number</label>
          <input
            v-model="form.phone_number"
            type="text"
            required
            placeholder="017XXXXXXXX"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
          >
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div class="col-span-2 space-y-1.5">
            <label class="block text-xs font-medium text-zinc-700">Label</label>
            <input
              v-model="form.label"
              type="text"
              placeholder="SIM 1 - Main"
              class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
            >
          </div>
          <div class="space-y-1.5">
            <label class="block text-xs font-medium text-zinc-700">Priority</label>
            <input
              v-model.number="form.priority"
              type="number"
              min="1"
              class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            >
          </div>
        </div>

        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">
            Official QR Raw String (Optional)
          </label>
          <textarea
            v-model="form.qr_payload"
            rows="2"
            placeholder="Leave blank to auto-generate quick-info QR on checkout"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          :disabled="saving"
          class="w-full inline-flex items-center justify-center rounded-lg bg-rose-600 px-4 py-2.5 text-xs font-mono font-medium uppercase tracking-wider text-white hover:bg-rose-700 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {{ saving ? 'Saving...' : 'Save Wallet & Generate Device URL' }}
        </button>
      </form>

      <!-- Android SMS Forwarder Guide -->
      <div class="lg:col-span-7 rounded-2xl border border-zinc-800 bg-[#0F1117] text-zinc-100 p-6 sm:p-7 space-y-5 shadow-lg">
        <div class="flex items-center justify-between gap-2">
          <span class="inline-flex items-center rounded-md bg-rose-500/15 px-2.5 py-1 font-mono text-[11px] font-medium text-rose-400 border border-rose-500/30">
            ANDROID SMS AUTOMATION GUIDE
          </span>
          <span class="font-mono text-[11px] text-zinc-400">NO CUSTOM APK NEEDED</span>
        </div>

        <h2 class="text-xl font-semibold tracking-tight text-white">
          Connect Your Merchant Android Phone in 2 Minutes
        </h2>

        <ol class="space-y-3 text-xs sm:text-sm text-zinc-300 leading-relaxed">
          <li>
            <strong class="text-white">1. Install an SMS Automation App:</strong> Install <strong class="text-white">MacroDroid</strong> (recommended) or <strong class="text-white">SMS Forwarder</strong> from Google Play Store on the phone holding your wallet SIM.
          </li>
          <li>
            <strong class="text-white">2. Set Trigger:</strong> Trigger → <em class="text-zinc-200">SMS Received</em> → From: <code class="text-rose-400 font-mono">{{ allSendersList || 'bKash, 16247, NAGAD, 16167' }}</code>.
          </li>
          <li>
            <strong class="text-white">3. Set Action (HTTP POST Request):</strong>
            <ul class="mt-2 space-y-1 font-mono text-xs bg-[#161922] border border-zinc-800 rounded-xl p-3 text-zinc-300">
              <li>Method: <span class="text-rose-400 font-medium">POST</span></li>
              <li>Content-Type: <span class="text-rose-400 font-medium">application/json</span></li>
              <li>URL: Use the specific wallet's Webhook URL below (or Global URL)</li>
            </ul>
          </li>
          <li>
            <strong class="text-white">4. JSON Body (MacroDroid variables):</strong>
            <pre class="mt-2 bg-[#161922] border border-zinc-800 rounded-xl p-3 font-mono text-xs overflow-x-auto text-emerald-300"><code>{
  "sender": "[sms_number]",
  "message": "[sms_message]"
}</code></pre>
          </li>
        </ol>

        <div v-if="settings" class="border-t border-zinc-800 pt-4">
          <div class="font-mono text-[11px] uppercase text-rose-400 font-medium mb-2">
            Global Master Webhook URL (Works for all SIMs on 1 phone)
          </div>
          <div class="flex flex-col sm:flex-row gap-2">
            <input
              readonly
              :value="`${baseWebhookUrl}?token=${settings.sms_global_secret}`"
              class="flex-1 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 px-3 py-2 font-mono text-xs focus:outline-none"
            >
            <button
              type="button"
              class="inline-flex items-center justify-center rounded-lg bg-rose-600 px-4 py-2 font-mono text-xs font-medium text-white hover:bg-rose-700 transition-colors cursor-pointer shrink-0"
              @click="copyText('global', `${baseWebhookUrl}?token=${settings.sms_global_secret}`)"
            >
              {{ copied === 'global' ? 'COPIED ✓' : 'COPY' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Active Wallets List -->
    <div class="rounded-2xl border border-zinc-200/90 bg-white overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <div class="px-5 py-4 border-b border-zinc-200/80">
        <h2 class="font-semibold text-base text-zinc-950">Configured Wallets ({{ (wallets || []).length }})</h2>
      </div>

      <div class="divide-y divide-zinc-100">
        <div
          v-for="w in wallets || []"
          :key="w.id"
          class="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-zinc-50/60 transition-colors"
        >
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-md bg-rose-50 text-rose-700 border border-rose-200 font-mono text-[11px] font-medium uppercase px-2 py-0.5">
                {{ w.provider }}
              </span>
              <span class="rounded-md bg-zinc-100 text-zinc-700 border border-zinc-200 font-mono text-[11px] font-medium uppercase px-2 py-0.5">
                {{ w.account_type }}
              </span>
              <span class="font-semibold text-sm text-zinc-950">{{ w.label }}</span>
              <span class="font-mono text-xs font-medium text-zinc-600">— {{ w.phone_number }}</span>
            </div>
            <div class="font-mono text-xs text-zinc-500 break-all">
              Device Webhook: {{ baseWebhookUrl }}?token={{ w.device_token }}
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              class="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-mono text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition-colors cursor-pointer"
              @click="copyText(w.id, `${baseWebhookUrl}?token=${w.device_token}`)"
            >
              {{ copied === w.id ? 'COPIED ✓' : 'COPY URL' }}
            </button>
            <button
              type="button"
              class="rounded-lg border px-3 py-1.5 font-mono text-xs font-medium transition-colors cursor-pointer"
              :class="
                w.is_active
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-zinc-100 text-zinc-600 border-zinc-200'
              "
              @click="toggleWallet(w)"
            >
              {{ w.is_active ? 'ACTIVE' : 'PAUSED' }}
            </button>
            <button
              type="button"
              class="rounded-lg bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1.5 font-mono text-xs font-medium hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
              @click="deleteWallet(w.id)"
            >
              DELETE
            </button>
          </div>
        </div>
        <div v-if="(wallets || []).length === 0" class="p-8 text-center text-sm text-zinc-500">
          No wallets configured yet. Add a wallet above to get started.
        </div>
      </div>
    </div>
  </div>
</template>
