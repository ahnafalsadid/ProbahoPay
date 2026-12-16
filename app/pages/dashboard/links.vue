<script setup lang="ts">
import QRCode from 'qrcode'
import type { PaymentGateway, PaymentSession } from '#shared/types/probaho'

definePageMeta({ layout: 'dashboard' })

const { data: gateways } = await useFetch<PaymentGateway[]>('/api/v1/gateways')

const form = reactive({
  order_id: `INV-${Math.floor(100000 + Math.random() * 900000)}`,
  amount: 500,
  provider: '',
  customer_name: '',
  customer_phone: '',
  success_url: '',
})

const loading = ref(false)
const errorMsg = ref('')
const created = ref<{ session: PaymentSession; checkout_url: string } | null>(null)
const qrUrl = ref('')
const copied = ref(false)

const enabledGateways = computed(() =>
  (gateways.value || []).filter(g => g.is_enabled),
)

async function createLink() {
  loading.value = true
  errorMsg.value = ''

  try {
    const res = await $fetch<{ session: PaymentSession; checkout_url: string }>('/api/v1/sessions', {
      method: 'POST',
      body: {
        order_id: form.order_id.trim(),
        amount: form.amount,
        provider: form.provider || null,
        customer_name: form.customer_name.trim() || null,
        customer_phone: form.customer_phone.trim() || null,
        success_url: form.success_url.trim() || null,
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
  catch (err: unknown) {
    errorMsg.value =
      (err as { data?: { statusMessage?: string }; message?: string })?.data?.statusMessage
      || (err instanceof Error ? err.message : 'Failed to generate link')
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

const liveCheckoutRoute = computed(() => {
  if (!created.value) return '/'
  return created.value.session.provider
    ? `/pay/${created.value.session.id}`
    : `/gateways/${created.value.session.id}`
})
</script>

<template>
  <div class="grid lg:grid-cols-12 gap-6 text-zinc-900">
    <form
      class="lg:col-span-6 rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]"
      @submit.prevent="createLink"
    >
      <div>
        <h1 class="font-semibold text-2xl tracking-[-0.025em] text-zinc-950">Create Instant Payment Link</h1>
        <p class="text-xs sm:text-sm text-zinc-500 mt-1">
          Generate a live checkout URL & QR code for WhatsApp, Facebook, or manual invoicing.
        </p>
      </div>

      <div
        v-if="errorMsg"
        class="rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs font-medium text-rose-700"
      >
        {{ errorMsg }}
      </div>

      <div class="grid sm:grid-cols-2 gap-4">
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Order / Invoice ID</label>
          <input
            v-model="form.order_id"
            type="text"
            required
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Amount (BDT ৳)</label>
          <input
            v-model.number="form.amount"
            type="number"
            min="1"
            step="0.01"
            required
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>
      </div>

      <div class="space-y-1.5">
        <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Gateway Selection Mode</label>
        <select
          v-model="form.provider"
          class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-950 focus:border-zinc-950 focus:outline-none"
        >
          <option value="">Customer Chooses on /gateways/[id]</option>
          <option v-for="gw in enabledGateways" :key="gw.id" :value="gw.slug">
            {{ gw.name }} Only (Direct to /pay/[id])
          </option>
        </select>
      </div>

      <div class="grid sm:grid-cols-2 gap-4">
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Customer Name (Optional)</label>
          <input
            v-model="form.customer_name"
            type="text"
            placeholder="Rahim Uddin"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
          >
        </div>
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Customer Phone (Optional)</label>
          <input
            v-model="form.customer_phone"
            type="text"
            placeholder="017XXXXXXXX"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
          >
        </div>
      </div>

      <div class="space-y-1.5">
        <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Success Redirect URL (Optional)</label>
        <input
          v-model="form.success_url"
          type="url"
          placeholder="https://yourstore.com/success"
          class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
        >
      </div>

      <button
        type="submit"
        :disabled="loading"
        class="w-full rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-mono text-xs font-medium uppercase tracking-wider py-2.5 px-4 transition-colors disabled:opacity-50 cursor-pointer"
      >
        {{ loading ? 'Creating Session...' : 'Generate Checkout Link' }}
      </button>
    </form>

    <div class="lg:col-span-6 rounded-2xl border border-zinc-200/90 bg-white p-6 flex flex-col justify-center shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <div v-if="!created" class="text-center font-mono text-xs text-zinc-500 py-12">
        Fill the form to generate a live checkout link and scannable QR code.
      </div>

      <div v-else class="space-y-5 text-center">
        <span class="inline-flex items-center rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-mono text-[11px] font-medium px-3 py-1">
          SESSION READY • {{ created.session.provider ? created.session.provider.toUpperCase() : 'GATEWAY SELECTOR' }}
        </span>

        <div class="flex justify-center">
          <img
            v-if="qrUrl"
            :src="qrUrl"
            alt="Checkout Link QR"
            class="rounded-xl border border-zinc-200 p-2.5 bg-white"
          >
        </div>

        <div class="rounded-xl bg-zinc-50 border border-zinc-200/90 p-3 font-mono text-xs text-zinc-900 break-all">
          {{ created.checkout_url }}
        </div>

        <div class="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            class="rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-mono font-medium uppercase px-4 py-2 transition-colors cursor-pointer"
            @click="copyLink"
          >
            {{ copied ? 'COPIED ✓' : 'COPY LINK' }}
          </button>
          <NuxtLink
            :to="liveCheckoutRoute"
            target="_blank"
            class="rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-mono font-medium uppercase px-4 py-2 transition-colors"
          >
            Open Live Checkout →
          </NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>
