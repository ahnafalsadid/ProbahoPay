<script setup lang="ts">
interface GatewayOption {
  id: string
  slug: string
  name: string
  icon_key: string | null
  icon_url: string | null
  fee_percent: number
  trx_label: string
}

interface CheckoutPayload {
  session: {
    id: string
    order_id: string
    base_amount: number
    fee_amount: number
    amount: number
    currency: string
    provider: string | null
    locked_provider: boolean
    status: string
    expires_at: string
  }
  settings: {
    brand_name: string
    logo_url: string | null
    support_phone: string | null
    maintenance_mode: boolean
    maintenance_message: string
    pass_fee_to_customer: boolean
  } | null
  gateways: GatewayOption[]
}

const DEFAULT_LOGO_URL = 'https://i.postimg.cc/nLzm883Y/probahopay-1c.png'

const route = useRoute()
const sessionId = computed(() => String(route.params.id))
const { resolveGatewayIcon } = useGatewayIcons()

const { data, pending, error } = await useFetch<CheckoutPayload>(
  () => `/api/v1/sessions/${sessionId.value}`,
)

const selectingSlug = ref<string | null>(null)
const selectError = ref('')
const nowTick = ref(Date.now())

watchEffect(() => {
  if (!data.value) return
  const s = data.value.session
  if (s.status !== 'PENDING' || (s.locked_provider && s.provider)) {
    navigateTo(`/pay/${s.id}`, { replace: true })
  }
})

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
onMounted(() => {
  tickTimer = setInterval(() => {
    nowTick.value = Date.now()
  }, 1000)
})
onUnmounted(() => {
  if (tickTimer) clearInterval(tickTimer)
})

async function chooseGateway(gw: GatewayOption) {
  selectingSlug.value = gw.slug
  selectError.value = ''

  try {
    await $fetch(`/api/v1/sessions/${sessionId.value}/select-gateway`, {
      method: 'POST',
      body: { gateway_slug: gw.slug },
    })
    await navigateTo(`/pay/${sessionId.value}`)
  }
  catch (err: unknown) {
    selectError.value =
      (err as { data?: { statusMessage?: string } })?.data?.statusMessage
      || 'Could not select gateway. Please try again.'
    selectingSlug.value = null
  }
}
</script>

<template>
  <div class="relative min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col items-center justify-center px-4 py-8 antialiased selection:bg-rose-600 selection:text-white">
    <!-- Subtle architectural grid background -->
    <div
      class="fixed inset-0 bg-[linear-gradient(to_right,#e4e4e7_1px,transparent_1px),linear-gradient(to_bottom,#e4e4e7_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-40 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_65%,transparent_100%)] pointer-events-none"
    />

    <!-- Loading -->
    <div
      v-if="pending"
      class="relative z-10 w-full max-w-[460px] rounded-2xl border border-zinc-200/90 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-10 text-center space-y-3"
    >
      <div class="w-8 h-8 mx-auto rounded-full border-2 border-zinc-200 border-t-rose-600 animate-spin" />
      <p class="text-xs font-mono uppercase tracking-wider text-zinc-500">Loading Payment Gateways...</p>
    </div>

    <!-- Error / Suspended -->
    <div
      v-else-if="error || !data"
      class="relative z-10 w-full max-w-[460px] rounded-2xl border border-zinc-200/90 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8 text-center space-y-4"
    >
      <div class="w-12 h-12 mx-auto rounded-full bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center font-semibold text-xl">
        !
      </div>
      <h1 class="text-xl font-semibold tracking-tight text-zinc-950">
        {{ error?.statusCode === 403 ? 'Payment Service Unavailable' : 'Session Not Found' }}
      </h1>
      <p class="text-sm text-zinc-500 leading-relaxed">
        {{
          error?.statusCode === 403
            ? 'This merchant payment gateway is currently disabled or suspended.'
            : 'This checkout link is invalid or has expired.'
        }}
      </p>
    </div>

    <!-- Maintenance Mode -->
    <div
      v-else-if="data.settings?.maintenance_mode"
      class="relative z-10 w-full max-w-[460px] rounded-2xl border border-zinc-200/90 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8 text-center space-y-3"
    >
      <span class="inline-flex items-center rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-mono font-medium px-3 py-1">
        MAINTENANCE
      </span>
      <h1 class="text-xl font-semibold tracking-tight text-zinc-950">{{ data.settings.brand_name }}</h1>
      <p class="text-sm text-zinc-500 leading-relaxed">{{ data.settings.maintenance_message }}</p>
    </div>

    <!-- Main Gateway Selector Card -->
    <div
      v-else
      class="relative z-10 w-full max-w-[460px] rounded-2xl border border-zinc-200/90 bg-white shadow-[0_12px_40px_rgb(0,0,0,0.05)] overflow-hidden"
    >
      <!-- Header -->
      <div class="bg-[#0F1117] text-white px-6 py-5 border-b border-zinc-800/90 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <img
            :src="data.settings?.logo_url || DEFAULT_LOGO_URL"
            :alt="data.settings?.brand_name || 'Probaho Pay'"
            class="h-8 w-auto max-w-[110px] rounded-lg object-contain bg-white p-1 shrink-0"
          >
          <div class="min-w-0">
            <h1 class="font-semibold text-[15px] tracking-tight text-white truncate">{{ data.settings?.brand_name || 'Probaho Pay' }}</h1>
            <p class="font-mono text-[11px] text-zinc-400 truncate mt-0.5">Order #{{ data.session.order_id }}</p>
          </div>
        </div>

        <div class="flex items-center gap-1.5 bg-rose-500/15 text-rose-300 border border-rose-500/30 px-3 py-1.5 rounded-full font-mono text-xs font-medium shrink-0 tabular-nums">
          <span>{{ formattedCountdown }}</span>
        </div>
      </div>

      <!-- Amount Strip -->
      <div class="px-6 py-5 border-b border-zinc-200/80 flex items-center justify-between bg-white">
        <div>
          <p class="text-xs font-medium text-zinc-500">Order Amount</p>
          <div class="flex items-baseline gap-1.5 mt-1">
            <span class="text-3xl font-semibold tracking-[-0.03em] text-zinc-950 tabular-nums">
              ৳{{ Number(data.session.base_amount).toLocaleString('en-BD', { minimumFractionDigits: 2 }) }}
            </span>
            <span class="text-xs font-mono font-medium text-zinc-500">BDT</span>
          </div>
        </div>
        <span class="text-[11px] font-mono font-medium uppercase px-2.5 py-1 rounded-lg bg-zinc-50 text-zinc-600 border border-zinc-200/80">
          Step 1 of 2
        </span>
      </div>

      <!-- Gateway Logo Grid -->
      <div class="p-6 space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="text-xs font-mono font-medium uppercase tracking-wider text-zinc-500">
            Choose a Payment Method
          </h2>
          <span class="text-[11px] font-mono text-zinc-500">{{ data.gateways.length }} available</span>
        </div>

        <div
          v-if="selectError"
          class="rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs font-medium text-rose-700"
        >
          {{ selectError }}
        </div>

        <div
          v-if="data.gateways.length === 0"
          class="rounded-xl border border-rose-200 bg-rose-50/80 p-6 text-center text-xs font-medium text-rose-700"
        >
          No active payment gateways or receiving wallets are configured right now.
        </div>

        <div v-else class="grid grid-cols-2 gap-3">
          <button
            v-for="gw in data.gateways"
            :key="gw.id"
            type="button"
            :disabled="selectingSlug !== null"
            class="group relative rounded-xl border border-zinc-200 hover:border-rose-500 bg-white hover:bg-zinc-50/80 p-4 flex flex-col items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50"
            @click="chooseGateway(gw)"
          >
            <div class="h-12 w-full flex items-center justify-center">
              <img
                v-if="resolveGatewayIcon(gw.icon_key, gw.icon_url)"
                :src="resolveGatewayIcon(gw.icon_key, gw.icon_url)!"
                :alt="gw.name"
                class="max-h-12 max-w-[110px] object-contain transition-transform group-hover:scale-105"
              >
              <div
                v-else
                class="w-12 h-12 rounded-xl bg-zinc-950 text-white font-mono font-semibold text-lg flex items-center justify-center"
              >
                {{ gw.name.slice(0, 2).toUpperCase() }}
              </div>
            </div>

            <div class="text-center">
              <div class="text-sm font-semibold text-zinc-950">{{ gw.name }}</div>
              <div
                v-if="data.settings?.pass_fee_to_customer && Number(gw.fee_percent) > 0"
                class="text-[10px] font-mono font-medium text-rose-600 mt-0.5 tabular-nums"
              >
                +{{ Number(gw.fee_percent) }}% charge
              </div>
            </div>

            <div
              v-if="selectingSlug === gw.slug"
              class="absolute inset-0 rounded-xl bg-white/90 backdrop-blur-[1px] flex items-center justify-center"
            >
              <div class="w-5 h-5 rounded-full border-2 border-zinc-200 border-t-rose-600 animate-spin" />
            </div>
          </button>
        </div>
      </div>

      <!-- Footer -->
      <div class="px-6 py-3.5 bg-zinc-50 border-t border-zinc-200/80 flex items-center justify-between text-[11px] text-zinc-500">
        <span class="flex items-center gap-1.5 font-medium text-zinc-600">
          <svg class="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 3l7 4v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V7l7-4z" />
          </svg>
          Secured by {{ data.settings?.brand_name || 'Probaho Pay' }}
        </span>
        <span v-if="data.settings?.support_phone" class="font-mono">{{ data.settings.support_phone }}</span>
      </div>
    </div>
  </div>
</template>
