<script setup lang="ts">
import QRCode from 'qrcode'
import type { PaymentSession } from '#shared/types/probaho'

definePageMeta({ layout: 'dashboard' })

const form = reactive({
  order_id: `INV-${Math.floor(100000 + Math.random() * 900000)}`,
  amount: 500,
  provider: '' as '' | 'bkash' | 'nagad',
  customer_name: '',
  success_url: '',
})

const loading = ref(false)
const created = ref<{ session: PaymentSession; checkout_url: string } | null>(null)
const qrUrl = ref('')
const copied = ref(false)

async function createLink() {
  loading.value = true
  try {
    const res = await $fetch<{ session: PaymentSession; checkout_url: string }>('/api/v1/sessions', {
      method: 'POST',
      body: {
        order_id: form.order_id,
        amount: form.amount,
        provider: form.provider || null,
        customer_name: form.customer_name || null,
        success_url: form.success_url || null,
      },
    })
    created.value = res
    qrUrl.value = await QRCode.toDataURL(res.checkout_url, {
      width: 220,
      margin: 1,
      color: { dark: '#09090B', light: '#FFFFFF' },
    })
    form.order_id = `INV-${Math.floor(100000 + Math.random() * 900000)}`
  }
  finally {
    loading.value = false
  }
}

async function copyLink() {
  if (!created.value) return
  await navigator.clipboard.writeText(created.value.checkout_url)
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}
</script>

<template>
  <div class="grid lg:grid-cols-12 gap-6 text-zinc-900">
    <!-- Form Card -->
    <form
      class="lg:col-span-6 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:p-7 space-y-5 shadow-[0_8px_30px_rgb(0,0,0,0.03)]"
      @submit.prevent="createLink"
    >
      <div>
        <h1 class="font-semibold text-xl sm:text-2xl tracking-[-0.02em] text-zinc-950">
          Create Instant Payment Link
        </h1>
        <p class="text-sm text-zinc-500 mt-1">
          Generate a real-time checkout URL & QR code for WhatsApp, Facebook, or manual invoicing.
        </p>
      </div>

      <div class="grid sm:grid-cols-2 gap-4">
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Order / Invoice ID</label>
          <input
            v-model="form.order_id"
            type="text"
            required
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/10"
          >
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Amount (BDT ৳)</label>
          <input
            v-model.number="form.amount"
            type="number"
            min="1"
            step="0.01"
            required
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/10"
          >
        </div>
      </div>

      <div class="grid sm:grid-cols-2 gap-4">
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Lock Provider (Optional)</label>
          <select
            v-model="form.provider"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm font-medium text-zinc-950 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/10"
          >
            <option value="">Customer Chooses (bKash or Nagad)</option>
            <option value="bkash">bKash Only</option>
            <option value="nagad">Nagad Only</option>
          </select>
        </div>
        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-zinc-700">Customer Name (Optional)</label>
          <input
            v-model="form.customer_name"
            type="text"
            placeholder="Rahim Uddin"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/10"
          >
        </div>
      </div>

      <div class="space-y-1.5">
        <label class="block text-xs font-medium text-zinc-700">Success Redirect URL (Optional)</label>
        <input
          v-model="form.success_url"
          type="url"
          placeholder="https://yourstore.com/success"
          class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 font-mono text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/10"
        >
      </div>

      <button
        type="submit"
        :disabled="loading"
        class="w-full inline-flex items-center justify-center rounded-lg bg-rose-600 px-5 py-3 text-sm font-medium text-white shadow-xs hover:bg-rose-700 transition-all active:scale-[0.99] disabled:opacity-50 cursor-pointer"
      >
        {{ loading ? 'Creating Session...' : 'Generate Checkout Link' }}
      </button>
    </form>

    <!-- QR Preview Card -->
    <div class="lg:col-span-6 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:p-7 flex flex-col justify-center shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <div v-if="!created" class="text-center py-14 px-4 space-y-2">
        <div class="w-10 h-10 rounded-xl border border-zinc-200 bg-zinc-50 mx-auto flex items-center justify-center text-zinc-400 font-mono text-xs">
          QR
        </div>
        <p class="text-sm font-medium text-zinc-700">No link generated yet</p>
        <p class="text-xs text-zinc-500 max-w-xs mx-auto">
          Fill out the form to generate a live checkout URL and scannable QR code.
        </p>
      </div>

      <div v-else class="space-y-5 text-center">
        <span class="inline-flex items-center rounded-full bg-rose-50 px-3 py-1 font-mono text-xs font-medium text-rose-700 border border-rose-200">
          SESSION READY • REF {{ created.session.reference_code }}
        </span>

        <div class="flex justify-center">
          <img
            v-if="qrUrl"
            :src="qrUrl"
            alt="Checkout Link QR"
            class="rounded-xl border border-zinc-200 p-3 bg-white shadow-2xs"
          >
        </div>

        <div class="rounded-xl bg-zinc-50 border border-zinc-200 p-3 font-mono text-xs text-zinc-700 break-all">
          {{ created.checkout_url }}
        </div>

        <div class="flex flex-wrap justify-center gap-3 pt-1">
          <button
            type="button"
            class="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-xs font-mono font-medium text-zinc-800 hover:bg-zinc-50 transition-colors cursor-pointer"
            @click="copyLink"
          >
            {{ copied ? 'COPIED ✓' : 'COPY LINK' }}
          </button>
          <NuxtLink
            :to="`/pay/${created.session.id}`"
            target="_blank"
            class="inline-flex items-center justify-center rounded-lg bg-zinc-950 px-4 py-2.5 text-xs font-mono font-medium text-white hover:bg-zinc-800 transition-colors"
          >
            Open Live Checkout →
          </NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>
