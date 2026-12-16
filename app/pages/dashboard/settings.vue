<script setup lang="ts">
import type { GatewaySettings } from '#shared/types/probaho'

definePageMeta({ layout: 'dashboard' })

const { data: settingsData, refresh } = await useFetch<GatewaySettings>('/api/v1/settings')

const form = ref<GatewaySettings | null>(null)
const saving = ref(false)
const toast = ref('')

watchEffect(() => {
  if (!settingsData.value) return
  form.value = structuredClone(settingsData.value)
})

async function saveSettings(extra: Record<string, unknown> = {}) {
  if (!form.value) return
  saving.value = true
  toast.value = ''

  try {
    await $fetch('/api/v1/settings', {
      method: 'PUT',
      body: {
        brand_name: form.value.brand_name,
        brand_tagline: form.value.brand_tagline,
        logo_url: form.value.logo_url || null,
        support_phone: form.value.support_phone || null,
        support_whatsapp: form.value.support_whatsapp || null,
        maintenance_mode: form.value.maintenance_mode,
        maintenance_message: form.value.maintenance_message,
        session_expiry_minutes: form.value.session_expiry_minutes,
        redirect_delay_seconds: form.value.redirect_delay_seconds,
        pass_fee_to_customer: form.value.pass_fee_to_customer,
        strict_sender_check: form.value.strict_sender_check,
        amount_tolerance: form.value.amount_tolerance,
        webhook_enabled: form.value.webhook_enabled,
        default_webhook_url: form.value.default_webhook_url || null,
        webhook_timeout_ms: form.value.webhook_timeout_ms,
        ...extra,
      },
    })
    await refresh()
    toast.value = 'Global backend settings saved immediately ✓'
  }
  catch (err: unknown) {
    toast.value =
      (err as { data?: { statusMessage?: string }; message?: string })?.data?.statusMessage
      || (err instanceof Error ? `Error: ${err.message}` : 'Failed to save settings')
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <form v-if="form" class="space-y-6 text-zinc-900" @submit.prevent="saveSettings()">
    <!-- Top Header -->
    <div class="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <div>
        <h1 class="font-semibold text-2xl tracking-[-0.025em] text-zinc-950">Global Backend Settings</h1>
        <p class="text-xs text-zinc-500 mt-1">
          Changes apply live across <code class="font-mono text-zinc-700">/gateways/[id]</code>, <code class="font-mono text-zinc-700">/pay/[id]</code>, SMS security, and webhooks.
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <NuxtLink
          to="/dashboard/gateways"
          class="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-900 font-mono text-xs font-medium uppercase px-3.5 py-2.5 transition-colors"
        >
          Manage Gateways & Regex →
        </NuxtLink>
        <button
          type="submit"
          :disabled="saving"
          class="inline-flex items-center justify-center rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-mono text-xs font-medium uppercase tracking-wider px-4 py-2.5 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {{ saving ? 'Saving...' : 'Save Global Settings' }}
        </button>
      </div>
    </div>

    <div
      v-if="toast"
      class="rounded-xl border border-zinc-800 bg-[#0F1117] text-white px-4 py-3 font-mono text-xs font-medium flex items-center gap-2"
    >
      <span class="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
      <span>{{ toast }}</span>
    </div>

    <!-- Per-Gateway Redirect Notice -->
    <div class="rounded-2xl border border-zinc-800 bg-[#0F1117] text-zinc-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono">
      <span>
        Looking for gateway logos, bKash/Nagad/Rocket/mCash/CellFin instructions, per-gateway fees, allowed SMS senders, or regex compiler rules?
      </span>
      <NuxtLink to="/dashboard/gateways" class="text-rose-400 hover:text-rose-300 font-medium underline shrink-0">
        Open Gateways & Icons →
      </NuxtLink>
    </div>

    <!-- 1. Branding & Maintenance -->
    <section class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <h2 class="font-semibold text-base text-zinc-950 border-b border-zinc-200/80 pb-2.5">
        1. Branding & Maintenance
      </h2>

      <div class="grid sm:grid-cols-2 gap-4">
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Gateway Brand Name</label>
          <input
            v-model="form.brand_name"
            type="text"
            required
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Tagline</label>
          <input
            v-model="form.brand_tagline"
            type="text"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Brand Logo URL (Optional)</label>
          <input
            v-model="form.logo_url"
            type="url"
            placeholder="https://i.postimg.cc/nLzm883Y/probahopay-1c.png"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
          >
        </div>
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Support Phone</label>
          <input
            v-model="form.support_phone"
            type="text"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>
      </div>

      <div class="pt-2 space-y-3">
        <label class="flex items-center gap-3 font-mono text-xs font-medium text-rose-700 cursor-pointer">
          <input v-model="form.maintenance_mode" type="checkbox" class="w-4 h-4 rounded accent-rose-600">
          Enable Maintenance Mode (Pauses All New & Active Checkouts)
        </label>

        <div v-if="form.maintenance_mode" class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Maintenance Message</label>
          <input
            v-model="form.maintenance_message"
            type="text"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>
      </div>
    </section>

    <!-- 2. Global Checkout & Fee Policy -->
    <section class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <h2 class="font-semibold text-base text-zinc-950 border-b border-zinc-200/80 pb-2.5">
        2. Global Checkout & Charge Policy
      </h2>

      <div class="grid sm:grid-cols-2 gap-4">
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Session Expiry (Minutes)</label>
          <input
            v-model.number="form.session_expiry_minutes"
            type="number"
            min="1"
            max="1440"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Success Redirect Delay (Seconds)</label>
          <input
            v-model.number="form.redirect_delay_seconds"
            type="number"
            min="0"
            max="60"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>
      </div>

      <label class="flex items-center gap-3 font-mono text-xs text-zinc-800 cursor-pointer pt-1">
        <input v-model="form.pass_fee_to_customer" type="checkbox" class="w-4 h-4 rounded accent-rose-600">
        Add each gateway's configured charge % on top of order amount (Default OFF = 0 charges)
      </label>
    </section>

    <!-- 3. Global SMS Security & Anti-Spoofing -->
    <section class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <h2 class="font-semibold text-base text-zinc-950 border-b border-zinc-200/80 pb-2.5">
        3. Global SMS Security & Device Secret
      </h2>

      <div class="grid sm:grid-cols-2 gap-4 items-end">
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Amount Tolerance (BDT ৳)</label>
          <input
            v-model.number="form.amount_tolerance"
            type="number"
            step="0.01"
            min="0"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>

        <label class="flex items-center gap-3 font-mono text-xs text-zinc-800 pb-2 cursor-pointer">
          <input v-model="form.strict_sender_check" type="checkbox" class="w-4 h-4 rounded accent-rose-600">
          Strict Sender Whitelist & Anti-Spoof (+16247 / 00 blocker)
        </label>
      </div>

      <div class="space-y-1.5">
        <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Global SMS Forwarder Secret</label>
        <div class="flex flex-col sm:flex-row gap-2">
          <input
            readonly
            :value="form.sms_global_secret"
            class="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 font-mono text-xs text-zinc-800 focus:outline-none"
          >
          <button
            type="button"
            class="rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white px-4 py-2 text-xs font-mono font-medium uppercase transition-colors shrink-0 cursor-pointer"
            @click="saveSettings({ rotate_sms_secret: true })"
          >
            Rotate Global Secret
          </button>
        </div>
      </div>
    </section>

    <!-- 4. Outgoing Merchant Webhooks -->
    <section class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <h2 class="font-semibold text-base text-zinc-950 border-b border-zinc-200/80 pb-2.5">
        4. Outgoing Merchant Webhooks
      </h2>

      <label class="flex items-center gap-3 font-mono text-xs text-zinc-800 cursor-pointer">
        <input v-model="form.webhook_enabled" type="checkbox" class="w-4 h-4 rounded accent-rose-600">
        Enable Outgoing Signed Webhooks (HMAC-SHA256)
      </label>

      <div class="grid sm:grid-cols-3 gap-4">
        <div class="sm:col-span-2 space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Default Webhook URL</label>
          <input
            v-model="form.default_webhook_url"
            type="url"
            placeholder="https://yourstore.com/api/probaho-webhook"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
          >
        </div>
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Timeout (ms)</label>
          <input
            v-model.number="form.webhook_timeout_ms"
            type="number"
            min="1000"
            max="30000"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>
      </div>

      <div class="space-y-1.5">
        <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Webhook HMAC Secret</label>
        <div class="flex flex-col sm:flex-row gap-2">
          <input
            readonly
            :value="form.default_webhook_secret"
            class="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 font-mono text-xs text-zinc-800 focus:outline-none"
          >
          <button
            type="button"
            class="rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white px-4 py-2 text-xs font-mono font-medium uppercase transition-colors shrink-0 cursor-pointer"
            @click="saveSettings({ rotate_webhook_secret: true })"
          >
            Rotate Webhook Secret
          </button>
        </div>
      </div>
    </section>
  </form>
</template>
