<script setup lang="ts">
import type { PaymentSession } from '#shared/types/probaho'

definePageMeta({ layout: 'dashboard' })

const { data: sessions, refresh } = await useFetch<PaymentSession[]>('/api/v1/sessions?status=PENDING')

const selectedSessionId = ref('')
const provider = ref<'bkash' | 'nagad' | 'spoof'>('bkash')
const sender = ref('bKash')
const message = ref('')
const sending = ref(false)
const result = ref<unknown>(null)

function applyTemplate() {
  const s = (sessions.value || []).find(item => item.id === selectedSessionId.value)
  const amount = s ? Number(s.amount).toFixed(2) : '500.00'
  const refCode = s ? s.reference_code : 'PRB123ABC'
  const trx = 'SIM' + Math.random().toString(36).slice(2, 9).toUpperCase()

  if (provider.value === 'bkash') {
    sender.value = 'bKash'
    message.value = `You have received Tk ${amount} from 01711223344. Ref ${refCode}. Fee Tk 0.00. Balance Tk 25,181.55. TrxID ${trx} at 11/12/2026 12:30`
  }
  else if (provider.value === 'nagad') {
    sender.value = 'NAGAD'
    message.value = `Money Received. Amount: Tk ${amount} Sender: 01811223344 Ref: ${refCode} TxnID: ${trx} Balance: Tk 7707.10`
  }
  else {
    sender.value = '+16247'
    message.value = `You have received Tk ${amount} from 01711223344. Ref ${refCode}. TrxID ${trx}`
  }
}

watch([selectedSessionId, provider], applyTemplate, { immediate: true })

async function runSimulation() {
  sending.value = true
  result.value = null
  try {
    result.value = await $fetch('/api/v1/simulator/sms', {
      method: 'POST',
      body: {
        sender: sender.value,
        message: message.value,
      },
    })
    await refresh()
  }
  catch (err: unknown) {
    result.value = err
  }
  finally {
    sending.value = false
  }
}
</script>

<template>
  <div class="grid lg:grid-cols-12 gap-6 text-zinc-900">
    <!-- Simulator Form -->
    <form
      class="lg:col-span-7 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:p-7 space-y-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]"
      @submit.prevent="runSimulation"
    >
      <div class="flex items-center justify-between gap-2">
        <h1 class="font-semibold text-xl sm:text-2xl tracking-[-0.02em] text-zinc-950">
          Live SMS Simulator
        </h1>
        <span class="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-rose-700 border border-rose-200">
          TEST CONSOLE
        </span>
      </div>

      <p class="text-sm text-zinc-500 leading-relaxed">
        Open a pending checkout page (<code class="font-mono text-xs bg-zinc-100 px-1.5 py-0.5 rounded text-zinc-800">/pay/[id]</code>) in another tab, pick that session below, and click Send to watch Supabase Realtime confirm it live.
      </p>

      <div class="space-y-1.5">
        <label class="block text-xs font-medium text-zinc-700">Auto-Fill from Active Pending Session</label>
        <select
          v-model="selectedSessionId"
          class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 font-mono text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none"
        >
          <option value="">-- Custom / Sample Values --</option>
          <option v-for="s in sessions || []" :key="s.id" :value="s.id">
            {{ s.order_id }} | Ref: {{ s.reference_code }} | ৳{{ s.amount }}
          </option>
        </select>
      </div>

      <div class="grid grid-cols-3 gap-2 pt-1">
        <button
          type="button"
          class="py-2 px-3 rounded-lg border font-mono text-xs font-medium transition-colors cursor-pointer"
          :class="
            provider === 'bkash'
              ? 'bg-rose-600 text-white border-rose-600'
              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
          "
          @click="provider = 'bkash'"
        >
          bKash SMS
        </button>
        <button
          type="button"
          class="py-2 px-3 rounded-lg border font-mono text-xs font-medium transition-colors cursor-pointer"
          :class="
            provider === 'nagad'
              ? 'bg-rose-600 text-white border-rose-600'
              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
          "
          @click="provider = 'nagad'"
        >
          Nagad SMS
        </button>
        <button
          type="button"
          class="py-2 px-3 rounded-lg border font-mono text-xs font-medium transition-colors cursor-pointer"
          :class="
            provider === 'spoof'
              ? 'bg-zinc-950 text-white border-zinc-950'
              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
          "
          @click="provider = 'spoof'"
        >
          Spoof Test (+16247)
        </button>
      </div>

      <div class="space-y-1.5">
        <label class="block text-xs font-medium text-zinc-700">SMS Sender ID</label>
        <input
          v-model="sender"
          type="text"
          required
          class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
        >
      </div>

      <div class="space-y-1.5">
        <label class="block text-xs font-medium text-zinc-700">Raw SMS Message</label>
        <textarea
          v-model="message"
          rows="4"
          required
          class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 font-mono text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        :disabled="sending"
        class="w-full inline-flex items-center justify-center rounded-lg bg-rose-600 px-5 py-3 text-sm font-medium text-white shadow-xs hover:bg-rose-700 transition-all active:scale-[0.99] disabled:opacity-50 cursor-pointer"
      >
        {{ sending ? 'Processing SMS...' : 'Send Simulated SMS to Parser Engine' }}
      </button>
    </form>

    <!-- Parser Output Terminal -->
    <div class="lg:col-span-5 rounded-2xl bg-[#0F1117] text-zinc-100 border border-zinc-800 shadow-lg overflow-hidden flex flex-col">
      <div class="flex items-center justify-between px-4 py-3 bg-[#161922] border-b border-zinc-800/90">
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full bg-zinc-700" />
          <span class="w-2.5 h-2.5 rounded-full bg-zinc-700" />
          <span class="w-2.5 h-2.5 rounded-full bg-zinc-700" />
          <span class="ml-2 font-mono text-xs font-medium text-rose-400">Parser & Matcher Response</span>
        </div>
      </div>
      <pre class="p-5 font-mono text-xs text-zinc-300 overflow-x-auto whitespace-pre-wrap leading-relaxed flex-1">{{ result ? JSON.stringify(result, null, 2) : 'Waiting for simulation...' }}</pre>
    </div>
  </div>
</template>
