<script setup lang="ts">
import type { PaymentGateway, PaymentSession } from '#shared/types/probaho'

definePageMeta({ layout: 'dashboard' })

const { data: sessions, refresh } = await useFetch<PaymentSession[]>('/api/v1/sessions?status=PENDING')
const { data: gateways } = await useFetch<PaymentGateway[]>('/api/v1/gateways')

const selectedSessionId = ref('')
const selectedMode = ref('bkash')
const sender = ref('bKash')
const message = ref('')
const sending = ref(false)
const result = ref<unknown>(null)

function applyTemplate() {
  const s = (sessions.value || []).find(item => item.id === selectedSessionId.value)
  const amount = s ? Number(s.amount).toFixed(2) : '500.00'
  const trx = 'SIM' + Math.random().toString(36).slice(2, 9).toUpperCase()

  if (selectedMode.value === 'spoof') {
    sender.value = '+16247'
    message.value = `You have received Tk ${amount} from 01711223344. TrxID ${trx}`
    return
  }

  const gw = (gateways.value || []).find(g => g.slug === selectedMode.value)
  sender.value = gw?.allowed_senders?.[0] || selectedMode.value.toUpperCase()

  if (selectedMode.value === 'bkash') {
    message.value = `You have received Tk ${amount} from 01711223344. Fee Tk 0.00. Balance Tk 25,181.55. TrxID ${trx} at 16/12/2026 12:30`
  }
  else if (selectedMode.value === 'nagad') {
    message.value = `Money Received. Amount: Tk ${amount} Sender: 01811223344 TxnID: ${trx} Balance: Tk 7707.10`
  }
  else if (selectedMode.value === 'rocket') {
    message.value = `Cash-In from 01911223344 Tk.${amount} successful. Fee Tk.0.00. TxnId:${trx}`
  }
  else if (selectedMode.value === 'mcash') {
    message.value = `mCash Cash-In Tk ${amount} from 01711223344 successful. TrxID: ${trx}`
  }
  else if (selectedMode.value === 'cellfin') {
    message.value = `CellFin Fund Transfer Received BDT ${amount}. TrxID: ${trx}`
  }
  else {
    message.value = `${gw?.name || selectedMode.value} Received Tk ${amount} from 01711223344. ${gw?.trx_label || 'TrxID'}: ${trx}`
  }
}

watch([selectedSessionId, selectedMode], applyTemplate, { immediate: true })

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
    <!-- Left: Simulation Form -->
    <form
      class="lg:col-span-7 rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-5 shadow-[0_8px_30px_rgb(0,0,0,0.03)]"
      @submit.prevent="runSimulation"
    >
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="font-semibold text-2xl tracking-[-0.025em] text-zinc-950">Live SMS Simulator</h1>
          <p class="text-xs sm:text-sm text-zinc-500 mt-1 leading-relaxed">
            Simulate an incoming SMS for any enabled gateway, then enter the generated TrxID on
            <code class="font-mono text-xs text-zinc-800 bg-zinc-100 px-1.5 py-0.5 rounded">/pay/[id]</code>
            to confirm the order.
          </p>
        </div>
        <span class="inline-flex items-center gap-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-mono text-[11px] font-medium px-3 py-1 shrink-0">
          <span class="w-1.5 h-1.5 rounded-full bg-rose-600" />
          TEST CONSOLE
        </span>
      </div>

      <div class="grid sm:grid-cols-2 gap-4">
        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">
            Match Amount from Pending Session
          </label>
          <select
            v-model="selectedSessionId"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
            <option value="">-- Custom / Sample ৳500.00 --</option>
            <option v-for="s in sessions || []" :key="s.id" :value="s.id">
              {{ s.order_id }} | ৳{{ s.amount }}
            </option>
          </select>
        </div>

        <div class="space-y-1.5">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">
            Gateway / Scenario
          </label>
          <select
            v-model="selectedMode"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs font-medium text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
            <option v-for="gw in gateways || []" :key="gw.id" :value="gw.slug">
              {{ gw.name }} ({{ gw.slug }})
            </option>
            <option value="spoof">Spoof Attack Test (+16247)</option>
          </select>
        </div>
      </div>

      <div class="space-y-1.5">
        <div class="flex items-center justify-between">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">SMS Sender ID</label>
          <button
            type="button"
            class="font-mono text-[11px] font-medium text-rose-600 hover:text-rose-700 transition-colors cursor-pointer"
            @click="applyTemplate"
          >
            Regenerate TrxID
          </button>
        </div>
        <input
          v-model="sender"
          type="text"
          required
          class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
        >
      </div>

      <div class="space-y-1.5">
        <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Raw SMS Message</label>
        <textarea
          v-model="message"
          rows="4"
          required
          class="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 font-mono text-xs text-zinc-950 leading-relaxed focus:bg-white focus:border-zinc-950 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        :disabled="sending"
        class="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-mono text-xs font-medium uppercase tracking-wider py-3 px-4 transition-colors disabled:opacity-50 cursor-pointer"
      >
        <span
          v-if="sending"
          class="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin"
        />
        <span>{{ sending ? 'Processing SMS...' : 'Send Simulated SMS to Compiler Engine' }}</span>
      </button>
    </form>

    <!-- Right: Compiler & Storage Response Terminal -->
    <div class="lg:col-span-5 rounded-2xl border border-zinc-800 bg-[#0F1117] text-zinc-100 p-6 flex flex-col justify-between gap-4 shadow-lg self-start">
      <div class="flex items-center justify-between border-b border-zinc-800 pb-3">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-rose-500" />
          <span class="font-mono text-xs font-medium uppercase tracking-wider text-rose-400">
            Compiler & Storage Response
          </span>
        </div>
        <span class="font-mono text-[11px] text-zinc-500">JSON</span>
      </div>

      <pre class="rounded-xl bg-zinc-950 border border-zinc-800/90 p-4 font-mono text-xs text-emerald-300 overflow-x-auto whitespace-pre-wrap leading-relaxed min-h-[240px]">{{ result ? JSON.stringify(result, null, 2) : 'Waiting for simulation...' }}</pre>
    </div>
  </div>
</template>
