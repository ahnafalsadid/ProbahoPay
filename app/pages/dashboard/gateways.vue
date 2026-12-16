<script setup lang="ts">
import type { PaymentGateway } from '#shared/types/probaho'

definePageMeta({ layout: 'dashboard' })

const { availableIcons, resolveGatewayIcon } = useGatewayIcons()
const { data: gateways, refresh } = await useFetch<PaymentGateway[]>('/api/v1/gateways')

const editingId = ref<string | null>(null)
const isCreating = ref(false)
const saving = ref(false)
const statusMsg = ref('')

const form = reactive({
  slug: '',
  name: '',
  icon_key: '',
  icon_url: '',
  is_enabled: true,
  sort_order: 10,
  fee_percent: 0,
  trx_label: 'TrxID',
  instruction_en: '',
  instruction_bn: '',
  allowed_senders_text: '',
  regex_json: '[]',
})

// Live SMS Compiler Tester
const testSender = ref('')
const testMessage = ref('')
const testResult = ref<unknown>(null)
const testing = ref(false)

function openCreate() {
  isCreating.value = true
  editingId.value = null
  statusMsg.value = ''
  testResult.value = null
  form.slug = ''
  form.name = ''
  form.icon_key = availableIcons[0]?.filename || ''
  form.icon_url = ''
  form.is_enabled = true
  form.sort_order = (gateways.value?.length || 0) + 1
  form.fee_percent = 0
  form.trx_label = 'TrxID'
  form.instruction_en = 'Send the exact amount to the number above and enter your Transaction ID below.'
  form.instruction_bn = 'উপরের নম্বরে সঠিক টাকা পাঠিয়ে নিচে আপনার Transaction ID দিন।'
  form.allowed_senders_text = ''
  form.regex_json = JSON.stringify([
    {
      name: 'Standard Received SMS',
      type: 'send_money',
      pattern: 'Tk\\.?\\s*(?<amount>[\\d,]+(?:\\.\\d{1,2})?).*?(?:TrxID|TxnID)\\s*:?\\s*(?<trx_id>[A-Z0-9-]+)',
    },
  ], null, 2)
  testSender.value = ''
  testMessage.value = ''
}

function openEdit(gw: PaymentGateway) {
  isCreating.value = false
  editingId.value = gw.id
  statusMsg.value = ''
  testResult.value = null
  form.slug = gw.slug
  form.name = gw.name
  form.icon_key = gw.icon_key || ''
  form.icon_url = gw.icon_url || ''
  form.is_enabled = gw.is_enabled
  form.sort_order = gw.sort_order
  form.fee_percent = Number(gw.fee_percent || 0)
  form.trx_label = gw.trx_label || 'TrxID'
  form.instruction_en = gw.instruction_en || ''
  form.instruction_bn = gw.instruction_bn || ''
  form.allowed_senders_text = (gw.allowed_senders || []).join(', ')
  form.regex_json = JSON.stringify(gw.regex_patterns || [], null, 2)
  testSender.value = gw.allowed_senders?.[0] || gw.name
  testMessage.value = ''
}

async function saveGateway() {
  saving.value = true
  statusMsg.value = ''
  try {
    const parsedRegex = JSON.parse(form.regex_json)
    const allowedSenders = form.allowed_senders_text.split(',').map(s => s.trim()).filter(Boolean)

    const payload = {
      slug: form.slug.trim().toLowerCase(),
      name: form.name.trim(),
      icon_key: form.icon_key || null,
      icon_url: form.icon_url.trim() || null,
      is_enabled: form.is_enabled,
      sort_order: form.sort_order,
      fee_percent: form.fee_percent,
      trx_label: form.trx_label.trim() || 'TrxID',
      instruction_en: form.instruction_en,
      instruction_bn: form.instruction_bn,
      allowed_senders: allowedSenders,
      regex_patterns: parsedRegex,
    }

    if (isCreating.value) {
      await $fetch('/api/v1/gateways', { method: 'POST', body: payload })
      statusMsg.value = `Created gateway "${payload.name}" ✓`
      isCreating.value = false
    }
    else if (editingId.value) {
      await $fetch(`/api/v1/gateways/${editingId.value}`, { method: 'PATCH', body: payload })
      statusMsg.value = `Updated gateway "${payload.name}" ✓`
    }

    await refresh()
  }
  catch (err: unknown) {
    statusMsg.value =
      (err as { data?: { statusMessage?: string }; message?: string })?.data?.statusMessage
      || (err instanceof Error ? err.message : 'Failed to save gateway')
  }
  finally {
    saving.value = false
  }
}

async function toggleEnabled(gw: PaymentGateway) {
  await $fetch(`/api/v1/gateways/${gw.id}`, {
    method: 'PATCH',
    body: { is_enabled: !gw.is_enabled },
  })
  await refresh()
}

async function deleteGateway(gw: PaymentGateway) {
  if (!confirm(`Delete gateway "${gw.name}"? Existing wallets using "${gw.slug}" will stop appearing on checkout.`)) return
  await $fetch(`/api/v1/gateways/${gw.id}`, { method: 'DELETE' })
  if (editingId.value === gw.id) editingId.value = null
  await refresh()
}

async function testCompiler() {
  testing.value = true
  testResult.value = null
  try {
    const parsedRegex = JSON.parse(form.regex_json)
    const allowedSenders = form.allowed_senders_text.split(',').map(s => s.trim()).filter(Boolean)

    testResult.value = await $fetch('/api/v1/gateways/test-regex', {
      method: 'POST',
      body: {
        sender: testSender.value,
        message: testMessage.value,
        gateway: {
          slug: form.slug || 'custom',
          name: form.name || 'Custom',
          allowed_senders: allowedSenders,
          regex_patterns: parsedRegex,
        },
      },
    })
  }
  catch (err: unknown) {
    testResult.value = { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON' }
  }
  finally {
    testing.value = false
  }
}
</script>

<template>
  <div class="space-y-6 text-zinc-900">
    <!-- Top Header -->
    <div class="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <div>
        <h1 class="font-semibold text-2xl tracking-[-0.025em] text-zinc-950">Payment Gateways & SMS Compiler</h1>
        <p class="text-xs text-zinc-500 mt-1">
          Configure logos from <code class="font-mono text-zinc-700">/app/assets/gwIcon/</code>, instructions, fees, SMS senders, and regex patterns for any gateway.
        </p>
      </div>
      <button
        type="button"
        class="inline-flex items-center justify-center rounded-lg bg-rose-600 px-4 py-2.5 font-mono text-xs font-medium uppercase tracking-wider text-white hover:bg-rose-700 transition-colors shrink-0 cursor-pointer"
        @click="openCreate"
      >
        + Add Custom Gateway
      </button>
    </div>

    <div
      v-if="statusMsg"
      class="rounded-xl border border-zinc-800 bg-[#0F1117] text-white px-4 py-3 font-mono text-xs font-medium flex items-center gap-2"
    >
      <span class="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
      <span>{{ statusMsg }}</span>
    </div>

    <!-- Gateway Grid -->
    <div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
      <div
        v-for="gw in gateways || []"
        :key="gw.id"
        class="rounded-2xl border border-zinc-200/90 bg-white p-5 flex flex-col justify-between gap-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-12 h-12 rounded-xl border border-zinc-200 bg-zinc-50 flex items-center justify-center p-1.5 shrink-0">
              <img
                v-if="resolveGatewayIcon(gw.icon_key, gw.icon_url)"
                :src="resolveGatewayIcon(gw.icon_key, gw.icon_url)!"
                :alt="gw.name"
                class="max-h-full max-w-full object-contain"
              >
              <span v-else class="font-mono font-semibold text-xs text-zinc-900">{{ gw.name.slice(0, 2).toUpperCase() }}</span>
            </div>
            <div class="min-w-0">
              <h2 class="font-semibold text-base text-zinc-950 truncate">{{ gw.name }}</h2>
              <div class="font-mono text-xs text-zinc-500 truncate">
                slug: <strong class="text-zinc-800">{{ gw.slug }}</strong> • #{{ gw.sort_order }}
              </div>
            </div>
          </div>

          <button
            type="button"
            class="px-2.5 py-1 rounded-md font-mono text-[11px] font-medium border transition-colors cursor-pointer shrink-0"
            :class="
              gw.is_enabled
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            "
            @click="toggleEnabled(gw)"
          >
            {{ gw.is_enabled ? 'ENABLED' : 'DISABLED' }}
          </button>
        </div>

        <div class="font-mono text-xs text-zinc-600 space-y-1 border-t border-zinc-100 pt-3 tabular-nums">
          <div>Charge: <strong class="text-zinc-900">{{ Number(gw.fee_percent) }}%</strong> • Label: <strong class="text-zinc-900">{{ gw.trx_label }}</strong></div>
          <div class="truncate">Senders: {{ (gw.allowed_senders || []).join(', ') || 'None' }}</div>
          <div>Regex Rules: <strong class="text-zinc-900">{{ (gw.regex_patterns || []).length }}</strong></div>
        </div>

        <div class="flex gap-2 pt-1">
          <button
            type="button"
            class="flex-1 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-mono font-medium uppercase py-2 px-3 transition-colors cursor-pointer"
            @click="openEdit(gw)"
          >
            Configure & Test SMS
          </button>
          <button
            type="button"
            class="rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white px-3 py-2 font-mono text-xs font-medium uppercase transition-colors cursor-pointer"
            @click="deleteGateway(gw)"
          >
            Del
          </button>
        </div>
      </div>
    </div>

    <!-- Editor + Live SMS Compiler Tester -->
    <div v-if="isCreating || editingId" class="grid lg:grid-cols-12 gap-6">
      <form
        class="lg:col-span-7 rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]"
        @submit.prevent="saveGateway"
      >
        <div class="flex items-center justify-between border-b border-zinc-200/80 pb-3">
          <h2 class="font-semibold text-lg text-zinc-950">
            {{ isCreating ? 'New Custom Gateway' : `Configure: ${form.name}` }}
          </h2>
          <button
            type="button"
            class="font-mono text-xs font-medium text-zinc-500 hover:text-zinc-950 underline cursor-pointer"
            @click="isCreating = false; editingId = null"
          >
            Close
          </button>
        </div>

        <div class="grid sm:grid-cols-3 gap-3">
          <div class="space-y-1">
            <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Display Name</label>
            <input
              v-model="form.name"
              type="text"
              required
              placeholder="Upay"
              class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            >
          </div>
          <div class="space-y-1">
            <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Slug (Unique ID)</label>
            <input
              v-model="form.slug"
              type="text"
              required
              placeholder="upay"
              class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            >
          </div>
          <div class="space-y-1">
            <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">TrxID Field Label</label>
            <input
              v-model="form.trx_label"
              type="text"
              required
              placeholder="TrxID"
              class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            >
          </div>
        </div>

        <div class="grid sm:grid-cols-3 gap-3">
          <div class="space-y-1">
            <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Icon from /assets/gwIcon/</label>
            <select
              v-model="form.icon_key"
              class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-mono text-zinc-950 focus:border-zinc-950 focus:outline-none"
            >
              <option value="">-- None / Custom URL --</option>
              <option v-for="ic in availableIcons" :key="ic.filename" :value="ic.filename">
                {{ ic.filename }}
              </option>
            </select>
          </div>
          <div class="space-y-1">
            <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Or Custom Icon URL</label>
            <input
              v-model="form.icon_url"
              type="url"
              placeholder="https://..."
              class="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-mono text-zinc-950 focus:border-zinc-950 focus:outline-none"
            >
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div class="space-y-1">
              <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Charge %</label>
              <input
                v-model.number="form.fee_percent"
                type="number"
                step="0.01"
                min="0"
                class="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
              >
            </div>
            <div class="space-y-1">
              <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Order</label>
              <input
                v-model.number="form.sort_order"
                type="number"
                min="1"
                class="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 font-mono text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
              >
            </div>
          </div>
        </div>

        <div class="grid sm:grid-cols-2 gap-3">
          <div class="space-y-1">
            <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Checkout Instruction (EN)</label>
            <textarea
              v-model="form.instruction_en"
              rows="2"
              class="w-full rounded-lg border border-zinc-200 bg-white p-2.5 text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
          </div>
          <div class="space-y-1">
            <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Checkout Instruction (BN)</label>
            <textarea
              v-model="form.instruction_bn"
              rows="2"
              class="w-full rounded-lg border border-zinc-200 bg-white p-2.5 text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
          </div>
        </div>

        <div class="space-y-1">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">Allowed SMS Sender IDs (Comma-separated)</label>
          <input
            v-model="form.allowed_senders_text"
            type="text"
            placeholder="e.g. 16216, Rocket, DBBL"
            class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none"
          >
        </div>

        <div class="space-y-1">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-600">
            <span>SMS Compiler Regex Rules</span>
          </label>
          <textarea
            v-model="form.regex_json"
            rows="7"
            class="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] text-zinc-950 focus:border-zinc-950 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          :disabled="saving"
          class="w-full rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-mono text-xs font-medium uppercase tracking-wider py-2.5 px-4 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {{ saving ? 'Saving...' : 'Save Gateway Configuration' }}
        </button>
      </form>

      <!-- Live SMS Compiler Tester -->
      <div class="lg:col-span-5 rounded-2xl border border-zinc-800 bg-[#0F1117] text-zinc-100 p-6 space-y-4 shadow-lg self-start">
        <div>
          <span class="inline-flex items-center rounded-md bg-rose-500/15 px-2.5 py-1 font-mono text-[11px] font-medium text-rose-400 border border-rose-500/30">
            LIVE SMS COMPILER TESTER
          </span>
          <h3 class="font-semibold text-lg text-white mt-2.5">Test Regex Before Saving</h3>
          <p class="text-xs text-zinc-400 mt-0.5 leading-relaxed">
            Paste a real SMS from your phone (Rocket, mCash, CellFin, etc.) to verify Amount & TrxID extraction.
          </p>
        </div>

        <div class="space-y-1">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-300">Test Sender ID</label>
          <input
            v-model="testSender"
            type="text"
            placeholder="e.g. 16216 or IBBL"
            class="w-full rounded-lg bg-zinc-950 text-white border border-zinc-800 px-3 py-2 font-mono text-xs placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
          >
        </div>

        <div class="space-y-1">
          <label class="block font-mono text-[11px] font-medium uppercase text-zinc-300">Paste Sample SMS Message</label>
          <textarea
            v-model="testMessage"
            rows="4"
            placeholder="Paste raw SMS body here..."
            class="w-full rounded-lg bg-zinc-950 text-white border border-zinc-800 p-3 font-mono text-xs placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
          />
        </div>

        <button
          type="button"
          :disabled="testing || !testSender || !testMessage"
          class="w-full rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-mono text-xs font-medium uppercase tracking-wider py-2.5 px-4 transition-colors disabled:opacity-50 cursor-pointer"
          @click="testCompiler"
        >
          {{ testing ? 'Testing...' : 'Run SMS Compiler Test' }}
        </button>

        <pre class="rounded-xl bg-zinc-950 border border-zinc-800 p-3 font-mono text-[11px] text-emerald-300 overflow-x-auto max-h-60">{{ testResult ? JSON.stringify(testResult, null, 2) : 'Result will appear here...' }}</pre>
      </div>
    </div>
  </div>
</template>
