<script setup lang="ts">
import type { PaymentSession } from '#shared/types/probaho'

definePageMeta({ layout: 'dashboard' })

interface SmsLog {
  id: string
  raw_sender: string
  raw_message: string
  parsed_provider: string | null
  parsed_amount: number | null
  parsed_trx_id: string | null
  parsed_reference: string | null
  match_status: string
  is_simulated: boolean
  received_at: string
}

const activeTab = ref<'sessions' | 'sms'>('sessions')
const statusFilter = ref('ALL')

const { data: sessions, refresh: refreshSessions } = await useFetch<PaymentSession[]>(
  () => `/api/v1/sessions?status=${statusFilter.value}`,
)
const { data: smsLogs, refresh: refreshSms } = await useFetch<SmsLog[]>('/api/v1/logs/sms')

async function overrideSession(id: string, action: 'APPROVE' | 'CANCEL') {
  if (!confirm(`Confirm ${action} for this session?`)) return
  await $fetch(`/api/v1/sessions/${id}/override`, {
    method: 'POST',
    body: { action },
  })
  await refreshSessions()
}
</script>

<template>
  <div class="space-y-5 text-zinc-900">
    <!-- Top Controls -->
    <div class="rounded-2xl border border-zinc-200/90 bg-white p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4">
      <div class="inline-flex rounded-xl bg-zinc-100 p-1 border border-zinc-200/80">
        <button
          type="button"
          class="px-3.5 py-1.5 rounded-lg font-mono text-xs font-medium transition-all cursor-pointer"
          :class="activeTab === 'sessions' ? 'bg-zinc-950 text-white shadow-2xs' : 'text-zinc-600 hover:text-zinc-950'"
          @click="activeTab = 'sessions'"
        >
          Payment Sessions
        </button>
        <button
          type="button"
          class="px-3.5 py-1.5 rounded-lg font-mono text-xs font-medium transition-all cursor-pointer"
          :class="activeTab === 'sms' ? 'bg-zinc-950 text-white shadow-2xs' : 'text-zinc-600 hover:text-zinc-950'"
          @click="activeTab = 'sms'"
        >
          SMS Audit Logs
        </button>
      </div>

      <div v-if="activeTab === 'sessions'" class="flex flex-wrap gap-1.5">
        <button
          v-for="st in ['ALL', 'PENDING', 'COMPLETED', 'MISMATCH', 'EXPIRED', 'CANCELLED']"
          :key="st"
          type="button"
          class="px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-medium transition-colors cursor-pointer"
          :class="
            statusFilter === st
              ? 'bg-rose-600 text-white border-rose-600'
              : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-950'
          "
          @click="statusFilter = st"
        >
          {{ st }}
        </button>
      </div>

      <button
        v-else
        type="button"
        class="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-mono font-medium text-zinc-800 hover:bg-zinc-50 transition-colors cursor-pointer"
        @click="refreshSms()"
      >
        Refresh SMS Logs
      </button>
    </div>

    <!-- Sessions Table -->
    <div v-if="activeTab === 'sessions'" class="rounded-2xl border border-zinc-200/90 bg-white overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-xs font-mono">
          <thead>
            <tr class="bg-zinc-50 border-b border-zinc-200/80 text-zinc-500 uppercase text-[11px]">
              <th class="py-3 px-4 font-medium">Order / Ref</th>
              <th class="py-3 px-4 font-medium">Amount</th>
              <th class="py-3 px-4 font-medium">Provider</th>
              <th class="py-3 px-4 font-medium">TrxID & Sender</th>
              <th class="py-3 px-4 font-medium">Status</th>
              <th class="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-100">
            <tr v-for="s in sessions || []" :key="s.id" class="hover:bg-zinc-50/80 transition-colors">
              <td class="py-3.5 px-4">
                <div class="font-semibold text-zinc-900">{{ s.order_id }}</div>
                <div class="text-rose-600 font-medium mt-0.5">{{ s.reference_code }}</div>
              </td>
              <td class="py-3.5 px-4">
                <div class="font-semibold text-zinc-900 tabular-nums">৳{{ Number(s.amount).toFixed(2) }}</div>
                <div v-if="s.fee_amount > 0" class="text-[11px] text-zinc-500 mt-0.5">Fee: ৳{{ s.fee_amount }}</div>
              </td>
              <td class="py-3.5 px-4 uppercase font-medium text-zinc-700">{{ s.provider || 'ANY' }}</td>
              <td class="py-3.5 px-4">
                <div class="font-medium text-zinc-900">{{ s.matched_trx_id || '—' }}</div>
                <div v-if="s.sender_phone" class="text-[11px] text-zinc-500 mt-0.5">{{ s.sender_phone }}</div>
              </td>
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
                <div class="inline-flex flex-wrap items-center justify-end gap-2">
                  <NuxtLink :to="`/pay/${s.id}`" target="_blank" class="font-medium text-zinc-700 underline underline-offset-4 hover:text-zinc-950">
                    Checkout
                  </NuxtLink>
                  <button
                    v-if="s.status === 'PENDING' || s.status === 'MISMATCH'"
                    type="button"
                    class="rounded-md bg-zinc-950 text-white px-2.5 py-1 text-[11px] font-medium hover:bg-emerald-700 transition-colors cursor-pointer"
                    @click="overrideSession(s.id, 'APPROVE')"
                  >
                    Approve
                  </button>
                  <button
                    v-if="s.status === 'PENDING'"
                    type="button"
                    class="rounded-md bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 text-[11px] font-medium hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
                    @click="overrideSession(s.id, 'CANCEL')"
                  >
                    Cancel
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="(sessions || []).length === 0">
              <td colspan="6" class="p-8 text-center text-zinc-500 font-sans text-sm">
                No payment sessions found for the selected filter.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- SMS Logs Table -->
    <div v-else class="rounded-2xl border border-zinc-200/90 bg-white overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-xs font-mono">
          <thead>
            <tr class="bg-zinc-50 border-b border-zinc-200/80 text-zinc-500 uppercase text-[11px]">
              <th class="py-3 px-4 font-medium">Sender</th>
              <th class="py-3 px-4 font-medium">Parsed Info</th>
              <th class="py-3 px-4 font-medium">Raw Message</th>
              <th class="py-3 px-4 font-medium">Match Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-100">
            <tr v-for="log in smsLogs || []" :key="log.id" class="hover:bg-zinc-50/80 transition-colors">
              <td class="py-3.5 px-4 font-semibold text-zinc-900">
                {{ log.raw_sender }}
                <div v-if="log.is_simulated" class="text-[10px] text-rose-600 font-medium mt-0.5">[SIMULATED]</div>
              </td>
              <td class="py-3.5 px-4 text-zinc-700">
                <div>{{ log.parsed_provider?.toUpperCase() || '—' }} • ৳{{ log.parsed_amount ?? '—' }}</div>
                <div class="font-semibold text-zinc-900 mt-0.5">TrxID: {{ log.parsed_trx_id || '—' }}</div>
                <div class="text-zinc-500 mt-0.5">Ref: {{ log.parsed_reference || '—' }}</div>
              </td>
              <td class="py-3.5 px-4 max-w-md whitespace-normal text-zinc-600 leading-relaxed">{{ log.raw_message }}</td>
              <td class="py-3.5 px-4">
                <span
                  class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border"
                  :class="
                    log.match_status === 'MATCHED'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : log.match_status === 'UNMATCHED'
                        ? 'bg-zinc-100 text-zinc-700 border-zinc-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                  "
                >
                  {{ log.match_status }}
                </span>
              </td>
            </tr>
            <tr v-if="(smsLogs || []).length === 0">
              <td colspan="4" class="p-8 text-center text-zinc-500 font-sans text-sm">
                No incoming SMS logs recorded yet.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
