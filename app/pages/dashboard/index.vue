<script setup lang="ts">
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { GatewaySettings, PaymentSession, Wallet } from '#shared/types/probaho'

definePageMeta({ layout: 'dashboard' })

const supabase = useSupabaseClient()

const { data: sessions, refresh: refreshSessions } = await useFetch<PaymentSession[]>('/api/v1/sessions')
const { data: wallets } = await useFetch<Wallet[]>('/api/v1/wallets')
const { data: settings } = await useFetch<GatewaySettings>('/api/v1/settings')

const stats = computed(() => {
  const list = sessions.value || []
  const completed = list.filter(s => s.status === 'COMPLETED')
  const pending = list.filter(s => s.status === 'PENDING')
  const totalVolume = completed.reduce((sum, s) => sum + Number(s.paid_amount ?? s.amount), 0)

  const todayStr = new Date().toISOString().slice(0, 10)
  const todayVolume = completed
    .filter(s => (s.paid_at || s.created_at).startsWith(todayStr))
    .reduce((sum, s) => sum + Number(s.paid_amount ?? s.amount), 0)

  const bkashCount = completed.filter(s => s.provider === 'bkash').length
  const nagadCount = completed.filter(s => s.provider === 'nagad').length

  return {
    totalVolume,
    todayVolume,
    completedCount: completed.length,
    pendingCount: pending.length,
    bkashCount,
    nagadCount,
  }
})

let channel: RealtimeChannel | null = null

onMounted(() => {
  channel = supabase
    .channel('merchant-dashboard-live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'payment_sessions' },
      () => {
        refreshSessions()
      },
    )
    .subscribe()
})

onUnmounted(() => {
  if (channel) supabase.removeChannel(channel)
})
</script>

<template>
  <div class="space-y-6 text-zinc-900">
    <!-- Status Banner -->
    <div class="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <div class="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-mono font-medium text-zinc-700">
          <span class="relative flex h-2 w-2">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
            <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
          </span>
          REALTIME STREAM CONNECTED
        </div>
        <h1 class="text-2xl font-semibold tracking-[-0.02em] text-zinc-950 mt-2">
          {{ settings?.brand_name || 'Probaho Pay' }} Overview
        </h1>
      </div>

      <div class="flex items-center gap-2 font-mono text-xs">
        <span
          class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium border"
          :class="
            settings?.maintenance_mode
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : 'bg-zinc-950 text-white border-zinc-950'
          "
        >
          <span
            class="w-1.5 h-1.5 rounded-full"
            :class="settings?.maintenance_mode ? 'bg-rose-600' : 'bg-emerald-400'"
          />
          {{ settings?.maintenance_mode ? 'MAINTENANCE MODE ON' : 'GATEWAY ONLINE' }}
        </span>
      </div>
    </div>

    <!-- KPI Grid -->
    <div class="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div class="rounded-2xl border border-zinc-800 bg-zinc-950 text-white p-5 shadow-xs">
        <div class="font-mono text-[11px] uppercase tracking-wider text-rose-400 font-medium">Total Revenue</div>
        <div class="text-2xl sm:text-3xl font-semibold font-mono tracking-tight mt-2 tabular-nums">
          ৳{{ stats.totalVolume.toLocaleString('en-BD', { minimumFractionDigits: 2 }) }}
        </div>
        <div class="font-mono text-xs text-zinc-400 mt-1.5">{{ stats.completedCount }} completed payments</div>
      </div>

      <div class="rounded-2xl border border-zinc-200/90 bg-white p-5">
        <div class="font-mono text-[11px] uppercase tracking-wider text-zinc-500 font-medium">Today's Volume</div>
        <div class="text-2xl sm:text-3xl font-semibold font-mono text-zinc-950 tracking-tight mt-2 tabular-nums">
          ৳{{ stats.todayVolume.toLocaleString('en-BD', { minimumFractionDigits: 2 }) }}
        </div>
        <div class="font-mono text-xs text-zinc-500 mt-1.5">Updated via Realtime</div>
      </div>

      <div class="rounded-2xl border border-zinc-200/90 bg-white p-5">
        <div class="font-mono text-[11px] uppercase tracking-wider text-zinc-500 font-medium">Active Pending</div>
        <div class="text-2xl sm:text-3xl font-semibold font-mono text-rose-600 tracking-tight mt-2 tabular-nums">
          {{ stats.pendingCount }}
        </div>
        <div class="font-mono text-xs text-zinc-500 mt-1.5">Awaiting customer SMS</div>
      </div>

      <div class="rounded-2xl border border-zinc-200/90 bg-white p-5">
        <div class="font-mono text-[11px] uppercase tracking-wider text-zinc-500 font-medium">Provider Split</div>
        <div class="text-lg sm:text-xl font-semibold font-mono text-zinc-950 mt-2.5 tabular-nums">
          bKash: {{ stats.bkashCount }} / Nagad: {{ stats.nagadCount }}
        </div>
        <div class="font-mono text-xs text-zinc-500 mt-1.5">
          {{ (wallets || []).filter(w => w.is_active).length }} active wallets
        </div>
      </div>
    </div>

    <!-- Quick Setup Alert if no wallets -->
    <div
      v-if="(wallets || []).length === 0"
      class="rounded-2xl border border-rose-200 bg-rose-50/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div>
        <h2 class="font-semibold text-base text-rose-950">Action Required: Add Your First bKash or Nagad Wallet</h2>
        <p class="text-sm text-rose-800/80 mt-0.5">
          Customers need at least one active receiving number before checkout sessions can be paid.
        </p>
      </div>
      <NuxtLink
        to="/dashboard/wallets"
        class="inline-flex items-center justify-center rounded-lg bg-zinc-950 px-4 py-2 text-xs font-mono font-medium text-white hover:bg-zinc-800 transition-colors shrink-0"
      >
        Add Wallet Now →
      </NuxtLink>
    </div>

    <!-- Recent Live Sessions -->
    <div class="rounded-2xl border border-zinc-200/90 bg-white overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <div class="px-5 py-4 border-b border-zinc-200/80 flex items-center justify-between">
        <h2 class="font-semibold text-base text-zinc-950">Live Transaction Feed</h2>
        <NuxtLink to="/dashboard/transactions" class="font-mono text-xs font-medium text-rose-600 hover:text-rose-700 transition-colors">
          VIEW ALL →
        </NuxtLink>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-xs font-mono">
          <thead>
            <tr class="bg-zinc-50 border-b border-zinc-200/80 text-zinc-500 uppercase text-[11px]">
              <th class="py-3 px-4 font-medium">Order / Ref</th>
              <th class="py-3 px-4 font-medium">Provider</th>
              <th class="py-3 px-4 font-medium">Amount</th>
              <th class="py-3 px-4 font-medium">TrxID</th>
              <th class="py-3 px-4 font-medium">Status</th>
              <th class="py-3 px-4 font-medium text-right">Checkout</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-100">
            <tr
              v-for="s in (sessions || []).slice(0, 10)"
              :key="s.id"
              class="hover:bg-zinc-50/80 transition-colors"
            >
              <td class="py-3.5 px-4">
                <div class="font-semibold text-zinc-900">{{ s.order_id }}</div>
                <div class="text-rose-600 font-medium mt-0.5">{{ s.reference_code }}</div>
              </td>
              <td class="py-3.5 px-4 uppercase font-medium text-zinc-700">{{ s.provider || 'ANY' }}</td>
              <td class="py-3.5 px-4 font-semibold text-zinc-900 tabular-nums">৳{{ Number(s.amount).toFixed(2) }}</td>
              <td class="py-3.5 px-4 text-zinc-600">{{ s.matched_trx_id || '—' }}</td>
              <td class="py-3.5 px-4">
                <span
                  class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border"
                  :class="
                    s.status === 'COMPLETED'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : s.status === 'PENDING'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                  "
                >
                  {{ s.status }}
                </span>
              </td>
              <td class="py-3.5 px-4 text-right">
                <NuxtLink :to="`/pay/${s.id}`" target="_blank" class="font-medium text-zinc-900 underline underline-offset-4 hover:text-rose-600 transition-colors">
                  Open
                </NuxtLink>
              </td>
            </tr>
            <tr v-if="(sessions || []).length === 0">
              <td colspan="6" class="p-8 text-center text-zinc-500 font-sans text-sm">
                No payment sessions yet. Create a Payment Link or test in SMS Simulator.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
