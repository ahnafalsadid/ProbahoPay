<script setup lang="ts">
import type { GatewaySettings } from '#shared/types/probaho'

definePageMeta({ layout: 'dashboard' })

const { data: settingsData, refresh } = await useFetch<GatewaySettings>('/api/v1/settings')

const form = ref<GatewaySettings | null>(null)
const bkashSendersText = ref('')
const nagadSendersText = ref('')
const bkashRegexJson = ref('')
const nagadRegexJson = ref('')

const saving = ref(false)
const toast = ref('')

watchEffect(() => {
  if (!settingsData.value) return
  form.value = structuredClone(settingsData.value)
  bkashSendersText.value = (settingsData.value.bkash_allowed_senders || []).join(', ')
  nagadSendersText.value = (settingsData.value.nagad_allowed_senders || []).join(', ')
  bkashRegexJson.value = JSON.stringify(settingsData.value.bkash_regex_patterns || [], null, 2)
  nagadRegexJson.value = JSON.stringify(settingsData.value.nagad_regex_patterns || [], null, 2)
})

async function saveSettings(extra: Record<string, unknown> = {}) {
  if (!form.value) return
  saving.value = true
  toast.value = ''

  try {
    const parsedBkashRegex = JSON.parse(bkashRegexJson.value)
    const parsedNagadRegex = JSON.parse(nagadRegexJson.value)

    await $fetch('/api/v1/settings', {
      method: 'PUT',
      body: {
        ...form.value,
        bkash_allowed_senders: bkashSendersText.value.split(',').map(s => s.trim()).filter(Boolean),
        nagad_allowed_senders: nagadSendersText.value.split(',').map(s => s.trim()).filter(Boolean),
        bkash_regex_patterns: parsedBkashRegex,
        nagad_regex_patterns: parsedNagadRegex,
        ...extra,
      },
    })
    await refresh()
    toast.value = 'Settings saved to backend immediately ✓'
  }
  catch (err: unknown) {
    toast.value = err instanceof Error ? `Error: ${err.message}` : 'Invalid JSON or save error'
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <form v-if="form" class="space-y-6 text-zinc-900" @submit.prevent="saveSettings()">
    <!-- Sticky/Top Header Card -->
    <div class="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="font-semibold text-xl sm:text-2xl tracking-[-0.02em] text-zinc-950">
          Dynamic Backend Configuration
        </h1>
        <p class="text-xs font-mono text-zinc-500 mt-1">
          Changes apply instantly to checkout, SMS parser, and webhooks without redeploying.
        </p>
      </div>
      <button
        type="submit"
        :disabled="saving"
        class="inline-flex items-center justify-center rounded-lg bg-rose-600 px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-wider text-white shadow-xs hover:bg-rose-700 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
      >
        {{ saving ? 'Saving...' : 'Save All Backend Config' }}
      </button>
    </div>

    <!-- Status Toast -->
    <div
      v-if="toast"
      class="rounded-xl border border-zinc-800 bg-[#0F1117] text-white px-4 py-3 font-mono text-xs font-medium flex items-center gap-2"
    >
      <span class="w-2 h-2 rounded-full bg-emerald-400" />
      <span>{{ toast }}</span>
    </div>

    <!-- 1. Branding & Maintenance -->
    <section class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4">
      <h2 class="font-semibold text-base text-zinc-950 border-b border-zinc-100 pb-3">
        1. Branding & Maintenance
      </h2>
      <div class="grid sm:grid-cols-2 gap-4">
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Gateway Brand Name</label>
          <input
            v-model="form.brand_name"
            type="text"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Logo URL (Optional)</label>
          <input
            v-model="form.logo_url"
            type="text"
            placeholder="https://i.postimg.cc/nLzm883Y/probahopay-1c.png"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
          >
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Support Phone</label>
          <input
            v-model="form.support_phone"
            type="text"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>
        <div class="flex items-center gap-3 pt-5">
          <input id="maint" v-model="form.maintenance_mode" type="checkbox" class="w-4 h-4 rounded accent-rose-600 cursor-pointer">
          <label for="maint" class="font-mono text-xs font-medium text-rose-600 cursor-pointer">
            Enable Maintenance Mode (Pauses New Checkouts)
          </label>
        </div>
      </div>
      <div v-if="form.maintenance_mode" class="space-y-1.5">
        <label class="block text-xs font-medium text-zinc-700">Maintenance Message</label>
        <input
          v-model="form.maintenance_message"
          type="text"
          class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
        >
      </div>
    </section>

    <!-- 2. Checkout & Optional Fee % -->
    <section class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4">
      <h2 class="font-semibold text-base text-zinc-950 border-b border-zinc-100 pb-3">
        2. Checkout, Instructions & Optional Charges
      </h2>
      <div class="grid sm:grid-cols-3 gap-4">
        <label class="flex items-center gap-2.5 font-mono text-xs font-medium text-zinc-700 cursor-pointer">
          <input v-model="form.enable_bkash" type="checkbox" class="w-4 h-4 rounded accent-rose-600"> Enable bKash
        </label>
        <label class="flex items-center gap-2.5 font-mono text-xs font-medium text-zinc-700 cursor-pointer">
          <input v-model="form.enable_nagad" type="checkbox" class="w-4 h-4 rounded accent-rose-600"> Enable Nagad
        </label>
        <label class="flex items-center gap-2.5 font-mono text-xs font-medium text-zinc-700 cursor-pointer">
          <input v-model="form.allow_manual_trx_id" type="checkbox" class="w-4 h-4 rounded accent-rose-600"> Allow Manual TrxID
        </label>
      </div>

      <div class="grid sm:grid-cols-4 gap-4">
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Expiry (Minutes)</label>
          <input v-model.number="form.session_expiry_minutes" type="number" min="1" class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none">
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Redirect Delay (Sec)</label>
          <input v-model.number="form.redirect_delay_seconds" type="number" min="0" class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none">
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">bKash Charge %</label>
          <input v-model.number="form.bkash_fee_percent" type="number" step="0.01" min="0" class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none">
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Nagad Charge %</label>
          <input v-model.number="form.nagad_fee_percent" type="number" step="0.01" min="0" class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none">
        </div>
      </div>

      <label class="flex items-center gap-2.5 font-mono text-xs font-medium text-zinc-700 cursor-pointer pt-1">
        <input v-model="form.pass_fee_to_customer" type="checkbox" class="w-4 h-4 rounded accent-rose-600">
        Add configured charge % on top of order amount (Default OFF = 0 charges)
      </label>

      <div class="grid sm:grid-cols-2 gap-4 pt-2">
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">bKash Instruction (EN)</label>
          <textarea v-model="form.bkash_instruction_en" rows="2" class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none" />
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">bKash Instruction (BN)</label>
          <textarea v-model="form.bkash_instruction_bn" rows="2" class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none" />
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Nagad Instruction (EN)</label>
          <textarea v-model="form.nagad_instruction_en" rows="2" class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none" />
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Nagad Instruction (BN)</label>
          <textarea v-model="form.nagad_instruction_bn" rows="2" class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none" />
        </div>
      </div>
    </section>

    <!-- 3. Dynamic SMS Parser & Anti-Spoof Engine -->
    <section class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4">
      <h2 class="font-semibold text-base text-zinc-950 border-b border-zinc-100 pb-3">
        3. SMS Parser & Anti-Spoofing Rules
      </h2>
      <div class="grid sm:grid-cols-2 gap-4">
        <label class="flex items-center gap-2.5 font-mono text-xs font-medium text-zinc-700 cursor-pointer">
          <input v-model="form.strict_sender_check" type="checkbox" class="w-4 h-4 rounded accent-rose-600">
          Strict Sender Check (Blocks +16247 Spoofed Senders)
        </label>
        <label class="flex items-center gap-2.5 font-mono text-xs font-medium text-zinc-700 cursor-pointer">
          <input v-model="form.auto_match_without_ref" type="checkbox" class="w-4 h-4 rounded accent-rose-600">
          Fallback Match Without Ref (Only if 1 unique pending amount exists)
        </label>
      </div>

      <div class="grid sm:grid-cols-3 gap-4">
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Allowed bKash Senders</label>
          <input v-model="bkashSendersText" type="text" class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none">
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Allowed Nagad Senders</label>
          <input v-model="nagadSendersText" type="text" class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none">
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Amount Tolerance (BDT)</label>
          <input v-model.number="form.amount_tolerance" type="number" step="0.01" min="0" class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none">
        </div>
      </div>

      <div class="grid sm:grid-cols-2 gap-4">
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">bKash Regex Patterns (JSON)</label>
          <textarea v-model="bkashRegexJson" rows="6" class="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 font-mono text-[11px] text-zinc-900 focus:bg-white focus:border-zinc-950 focus:outline-none" />
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Nagad Regex Patterns (JSON)</label>
          <textarea v-model="nagadRegexJson" rows="6" class="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 font-mono text-[11px] text-zinc-900 focus:bg-white focus:border-zinc-950 focus:outline-none" />
        </div>
      </div>

      <button
        type="button"
        class="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50/70 px-3.5 py-2 font-mono text-xs font-medium text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
        @click="saveSettings({ rotate_sms_secret: true })"
      >
        Rotate Global SMS Forwarder Secret
      </button>
    </section>

    <!-- 4. Outgoing Merchant Webhooks -->
    <section class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4">
      <h2 class="font-semibold text-base text-zinc-950 border-b border-zinc-100 pb-3">
        4. Outgoing Merchant Webhooks
      </h2>
      <div class="grid sm:grid-cols-2 gap-4">
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Default Webhook URL</label>
          <input
            v-model="form.default_webhook_url"
            type="url"
            placeholder="https://yourstore.com/api/webhook"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
          >
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Webhook HMAC Secret</label>
          <div class="flex gap-2">
            <input
              readonly
              :value="form.default_webhook_secret"
              class="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 font-mono text-xs text-zinc-700 focus:outline-none"
            >
            <button
              type="button"
              class="rounded-lg bg-zinc-950 px-4 py-2 font-mono text-xs font-medium text-white hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
              @click="saveSettings({ rotate_webhook_secret: true })"
            >
              Rotate
            </button>
          </div>
        </div>
      </div>
    </section>
  </form>
</template>
