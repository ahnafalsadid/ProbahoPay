<script setup lang="ts">
definePageMeta({ layout: 'dashboard' })

interface ApiKeyRow {
  id: string
  label: string
  public_key: string
  secret_prefix: string
  is_active: boolean
  last_used_at: string | null
  created_at: string
  plain_secret?: string
}

interface WebhookLog {
  id: string
  target_url: string
  response_status: number
  response_body: string
  payload: Record<string, unknown>
  delivered_at: string
}

const config = useRuntimeConfig()
const baseUrl = computed(() => config.public.appUrl.replace(/\/$/, ''))

const { data: keys, refresh: refreshKeys } = await useFetch<ApiKeyRow[]>('/api/v1/keys')
const { data: webhookLogs, refresh: refreshLogs } = await useFetch<WebhookLog[]>('/api/v1/logs/webhooks')

const activeSection = ref<'integration' | 'docs' | 'keys' | 'logs'>('integration')
const activeLang = ref<'curl' | 'js' | 'php'>('js')

const label = ref('Production Storefront')
const newlyCreatedSecret = ref<string | null>(null)
const copiedKey = ref<string | null>(null)

async function createKey() {
  const res = await $fetch<ApiKeyRow>('/api/v1/keys', {
    method: 'POST',
    body: { label: label.value },
  })
  newlyCreatedSecret.value = res.plain_secret || null
  await refreshKeys()
}

async function deleteKey(id: string) {
  if (!confirm('Revoke this API key immediately?')) return
  await $fetch(`/api/v1/keys/${id}`, { method: 'DELETE' })
  await refreshKeys()
}

async function copyCode(id: string, text: string) {
  await navigator.clipboard.writeText(text)
  copiedKey.value = id
  setTimeout(() => {
    if (copiedKey.value === id) copiedKey.value = null
  }, 1500)
}

const displaySecret = computed(() => newlyCreatedSecret.value || 'sk_live_YOUR_SECRET_KEY')

// Step 1: Create Session Snippets
const createSnippets = computed(() => ({
  curl: `curl -X POST "${baseUrl.value}/api/v1/sessions" \\
  -H "Authorization: Bearer ${displaySecret.value}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "order_id": "INV-2026-101",
    "amount": 1250,
    "provider": "bkash",
    "customer_name": "Rahim Uddin",
    "customer_phone": "01711223344",
    "success_url": "https://yourstore.com/payment-success",
    "cancel_url": "https://yourstore.com/cart",
    "callback_url": "https://yourstore.com/api/probaho-webhook"
  }'`,

  js: `// Works in Node.js 18+, Next.js, Nuxt, Express, or Bun
const response = await fetch("${baseUrl.value}/api/v1/sessions", {
  method: "POST",
  headers: {
    "Authorization": "Bearer ${displaySecret.value}",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    order_id: "INV-2026-101",
    amount: 1250,
    provider: "bkash", // optional: "bkash", "nagad", or omit so customer chooses
    customer_name: "Rahim Uddin",
    customer_phone: "01711223344",
    success_url: "https://yourstore.com/payment-success",
    cancel_url: "https://yourstore.com/cart",
    callback_url: "https://yourstore.com/api/probaho-webhook"
  })
});

const data = await response.json();
if (!response.ok) throw new Error(data.statusMessage || "Session creation failed");

// Redirect your customer to data.checkout_url
console.log("Checkout URL:", data.checkout_url);
console.log("Reference Code:", data.session.reference_code);`,

  php: `<?php
// Works in Plain PHP, Laravel, CodeIgniter, or WordPress/WooCommerce
$apiUrl = "${baseUrl.value}/api/v1/sessions";
$secretKey = "${displaySecret.value}";

$payload = json_encode([
    "order_id"       => "INV-2026-101",
    "amount"         => 1250,
    "provider"       => "bkash", // optional: "bkash", "nagad", or null
    "customer_name"  => "Rahim Uddin",
    "customer_phone" => "01711223344",
    "success_url"    => "https://yourstore.com/payment-success",
    "cancel_url"     => "https://yourstore.com/cart",
    "callback_url"   => "https://yourstore.com/probaho-webhook.php"
]);

$ch = curl_init($apiUrl);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => $payload,
    CURLOPT_HTTPHEADER     => [
        "Authorization: Bearer " . $secretKey,
        "Content-Type: application/json"
    ],
    CURLOPT_TIMEOUT        => 15,
]);

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

$data = json_decode($response, true);

if ($httpCode === 200 && !empty($data['checkout_url'])) {
    // Redirect customer to hosted Probaho Pay checkout
    header("Location: " . $data['checkout_url']);
    exit;
}

die("Payment Error: " . ($data['statusMessage'] ?? 'Unknown error'));`,
}))

// Step 2: Verify Webhook Snippets
const webhookSnippets = computed(() => ({
  curl: `# Test your own webhook receiver locally using curl
# Generate X-Probaho-Signature = HMAC-SHA256(raw_json_body, default_webhook_secret)

curl -X POST "https://yourstore.com/api/probaho-webhook" \\
  -H "Content-Type: application/json" \\
  -H "X-Probaho-Event: payment.completed" \\
  -H "X-Probaho-Signature: YOUR_COMPUTED_HMAC_HEX" \\
  -d '{"event":"payment.completed","data":{"order_id":"INV-2026-101","status":"COMPLETED","amount":1250,"trx_id":"DDJ2C1PAD6"}}'`,

  js: `import crypto from "node:crypto";

// Express / Node webhook route example (read RAW request body)
export async function handleProbahoWebhook(req, res) {
  const webhookSecret = process.env.PROBAHO_WEBHOOK_SECRET; // Copy from Backend Settings
  const signature = req.headers["x-probaho-signature"];
  const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body);

  const expectedSig = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");

  const valid =
    signature &&
    Buffer.byteLength(signature) === Buffer.byteLength(expectedSig) &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig));

  if (!valid) {
    return res.status(401).json({ error: "Invalid webhook signature" });
  }

  const payload = typeof req.body === "string" ? JSON.parse(req.body) : req.body;

  if (payload.event === "payment.completed" && payload.data.status === "COMPLETED") {
    // Mark order_id as PAID in your database (check idempotency!)
    console.log("Paid Order:", payload.data.order_id, "TrxID:", payload.data.trx_id);
  }

  return res.status(200).json({ received: true });
}`,

  php: `<?php
// probaho-webhook.php — Verify HMAC-SHA256 signature & confirm order
$webhookSecret = "YOUR_WEBHOOK_SECRET_FROM_SETTINGS";
$rawBody       = file_get_contents("php://input");
$signature     = $_SERVER["HTTP_X_PROBAHO_SIGNATURE"] ?? "";

$expectedSig = hash_hmac("sha256", $rawBody, $webhookSecret);

if (!hash_equals($expectedSig, $signature)) {
    http_response_code(401);
    echo json_encode(["error" => "Invalid signature"]);
    exit;
}

$payload = json_decode($rawBody, true);

if (($payload["event"] ?? "") === "payment.completed"
    && ($payload["data"]["status"] ?? "") === "COMPLETED") {

    $orderId  = $payload["data"]["order_id"];
    $trxId    = $payload["data"]["trx_id"];
    $amount   = $payload["data"]["paid_amount"];
    $provider = $payload["data"]["provider"]; // "bkash" or "nagad"

    // TODO: Check your DB so the same order_id or trx_id isn't processed twice,
    // then mark order as PAID.
}

http_response_code(200);
echo json_encode(["received" => true]);`,
}))

const sampleCreateResponse = `{
  "session": {
    "id": "b7c2d6c4-9810-4b23-b122-4f9e2f0a1234",
    "order_id": "INV-2026-101",
    "reference_code": "PRB8F3K2A",
    "base_amount": 1250,
    "fee_amount": 0,
    "amount": 1250,
    "currency": "BDT",
    "provider": "bkash",
    "status": "PENDING",
    "expires_at": "2026-12-11T07:30:00.000Z"
  },
  "checkout_url": "${baseUrl.value}/pay/b7c2d6c4-9810-4b23-b122-4f9e2f0a1234"
}`

const sampleSuccessWebhook = `{
  "event": "payment.completed",
  "gateway": "Probaho Pay",
  "timestamp": "2026-12-11T07:18:44.512Z",
  "data": {
    "session_id": "b7c2d6c4-9810-4b23-b122-4f9e2f0a1234",
    "order_id": "INV-2026-101",
    "reference_code": "PRB8F3K2A",
    "status": "COMPLETED",
    "provider": "bkash",
    "base_amount": 1250,
    "fee_amount": 0,
    "amount": 1250,
    "paid_amount": 1250,
    "currency": "BDT",
    "trx_id": "DDJ2C1PAD6",
    "sender_phone": "01711223344",
    "paid_at": "2026-12-11T07:18:44.100Z"
  }
}`
</script>

<template>
  <div class="space-y-6 text-zinc-900">
    <!-- Top Banner -->
    <div class="rounded-2xl border border-zinc-800 bg-[#0F1117] text-white p-6 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div>
        <span class="inline-flex items-center rounded-md bg-rose-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-rose-400 border border-rose-500/30">
          DEVELOPER PORTAL
        </span>
        <h1 class="text-2xl font-semibold tracking-[-0.02em] text-white mt-2">
          API Integration & Transaction Docs
        </h1>
        <p class="text-xs font-mono text-zinc-400 mt-1">
          Endpoint Base: {{ baseUrl }}/api/v1
        </p>
      </div>
    </div>

    <!-- Navigation Tabs -->
    <div class="flex flex-wrap gap-2">
      <button
        type="button"
        class="px-4 py-2 rounded-xl border font-mono text-xs font-medium transition-colors cursor-pointer"
        :class="
          activeSection === 'integration'
            ? 'bg-rose-600 text-white border-rose-600'
            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-950'
        "
        @click="activeSection = 'integration'"
      >
        01. Code Examples (JS / PHP / cURL)
      </button>
      <button
        type="button"
        class="px-4 py-2 rounded-xl border font-mono text-xs font-medium transition-colors cursor-pointer"
        :class="
          activeSection === 'docs'
            ? 'bg-rose-600 text-white border-rose-600'
            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-950'
        "
        @click="activeSection = 'docs'"
      >
        02. Successful Transaction Docs
      </button>
      <button
        type="button"
        class="px-4 py-2 rounded-xl border font-mono text-xs font-medium transition-colors cursor-pointer"
        :class="
          activeSection === 'keys'
            ? 'bg-rose-600 text-white border-rose-600'
            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-950'
        "
        @click="activeSection = 'keys'"
      >
        03. API Keys ({{ (keys || []).length }})
      </button>
      <button
        type="button"
        class="px-4 py-2 rounded-xl border font-mono text-xs font-medium transition-colors cursor-pointer"
        :class="
          activeSection === 'logs'
            ? 'bg-rose-600 text-white border-rose-600'
            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-950'
        "
        @click="activeSection = 'logs'"
      >
        04. Webhook Logs
      </button>
    </div>

    <!-- TAB 1: CODE EXAMPLES (JS / PHP / cURL) -->
    <div v-if="activeSection === 'integration'" class="space-y-6">
      <div class="rounded-2xl border border-zinc-200/90 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 class="font-semibold text-base text-zinc-950">Select Your Language</h2>
          <p class="text-xs text-zinc-500 mt-0.5">
            Two steps to accept bKash & Nagad: create a checkout session, then verify the incoming webhook.
          </p>
        </div>

        <div class="inline-flex rounded-xl bg-zinc-100 p-1 border border-zinc-200/80">
          <button
            v-for="lang in [
              { id: 'js', label: 'JavaScript / Node' },
              { id: 'php', label: 'PHP / Laravel' },
              { id: 'curl', label: 'cURL' },
            ]"
            :key="lang.id"
            type="button"
            class="px-3.5 py-1.5 rounded-lg font-mono text-xs font-medium transition-all cursor-pointer"
            :class="activeLang === lang.id ? 'bg-zinc-950 text-white shadow-2xs' : 'text-zinc-600 hover:text-zinc-950'"
            @click="activeLang = lang.id as 'curl' | 'js' | 'php'"
          >
            {{ lang.label }}
          </button>
        </div>
      </div>

      <!-- Step 1 Code -->
      <div class="rounded-2xl bg-[#0F1117] text-zinc-100 border border-zinc-800 shadow-lg overflow-hidden">
        <div class="px-4 py-3 bg-[#161922] border-b border-zinc-800/90 flex items-center justify-between gap-2">
          <div class="font-mono text-xs font-medium">
            <span class="text-rose-400 font-semibold">STEP 1:</span> Create Payment Session (POST /api/v1/sessions)
          </div>
          <button
            type="button"
            class="rounded-md bg-rose-600 text-white px-3 py-1 font-mono text-[11px] font-medium hover:bg-rose-700 transition-colors cursor-pointer"
            @click="copyCode('step1', createSnippets[activeLang])"
          >
            {{ copiedKey === 'step1' ? 'COPIED ✓' : 'COPY CODE' }}
          </button>
        </div>
        <pre class="p-5 font-mono text-xs sm:text-[13px] text-zinc-300 overflow-x-auto leading-relaxed"><code>{{ createSnippets[activeLang] }}</code></pre>
      </div>

      <!-- Step 2 Code -->
      <div class="rounded-2xl bg-[#0F1117] text-zinc-100 border border-zinc-800 shadow-lg overflow-hidden">
        <div class="px-4 py-3 bg-[#161922] border-b border-zinc-800/90 flex items-center justify-between gap-2">
          <div class="font-mono text-xs font-medium">
            <span class="text-rose-400 font-semibold">STEP 2:</span> Verify Webhook & Mark Order Paid
          </div>
          <button
            type="button"
            class="rounded-md bg-rose-600 text-white px-3 py-1 font-mono text-[11px] font-medium hover:bg-rose-700 transition-colors cursor-pointer"
            @click="copyCode('step2', webhookSnippets[activeLang])"
          >
            {{ copiedKey === 'step2' ? 'COPIED ✓' : 'COPY CODE' }}
          </button>
        </div>
        <pre class="p-5 font-mono text-xs sm:text-[13px] text-zinc-300 overflow-x-auto leading-relaxed"><code>{{ webhookSnippets[activeLang] }}</code></pre>
      </div>
    </div>

    <!-- TAB 2: SUCCESSFUL TRANSACTION DOCS -->
    <div v-else-if="activeSection === 'docs'" class="space-y-6">
      <!-- Lifecycle -->
      <div class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4">
        <h2 class="font-semibold text-lg tracking-[-0.01em] text-zinc-950">Anatomy of a Successful Transaction</h2>
        <div class="grid md:grid-cols-5 gap-3 font-mono text-xs">
          <div class="rounded-xl border border-zinc-200 p-3.5 bg-zinc-50/70">
            <div class="font-semibold text-rose-600">1. CREATE</div>
            <div class="mt-1.5 text-zinc-600 leading-relaxed">Your server calls <code class="font-semibold text-zinc-900">POST /api/v1/sessions</code> and redirects user to <code class="font-semibold text-zinc-900">checkout_url</code>.</div>
          </div>
          <div class="rounded-xl border border-zinc-200 p-3.5 bg-zinc-50/70">
            <div class="font-semibold text-rose-600">2. PAY</div>
            <div class="mt-1.5 text-zinc-600 leading-relaxed">Customer pays exact BDT amount via bKash/Nagad with the <code class="font-semibold text-zinc-900">reference_code</code>.</div>
          </div>
          <div class="rounded-xl border border-zinc-200 p-3.5 bg-zinc-50/70">
            <div class="font-semibold text-rose-600">3. SMS MATCH</div>
            <div class="mt-1.5 text-zinc-600 leading-relaxed">Merchant phone forwards SMS. Probaho validates sender, TrxID uniqueness & amount.</div>
          </div>
          <div class="rounded-xl border border-zinc-800 p-3.5 bg-[#0F1117] text-zinc-300">
            <div class="font-semibold text-rose-400">4. WEBHOOK</div>
            <div class="mt-1.5 leading-relaxed">Probaho POSTs signed <code class="font-semibold text-white">payment.completed</code> JSON to your <code class="font-semibold text-white">callback_url</code>.</div>
          </div>
          <div class="rounded-xl border border-zinc-800 p-3.5 bg-[#0F1117] text-zinc-300">
            <div class="font-semibold text-emerald-400">5. REDIRECT</div>
            <div class="mt-1.5 leading-relaxed">Checkout updates via Realtime in <1s and redirects customer to <code class="font-semibold text-white">success_url</code>.</div>
          </div>
        </div>
      </div>

      <!-- JSON Specs -->
      <div class="grid lg:grid-cols-2 gap-6">
        <div class="rounded-2xl bg-[#0F1117] text-zinc-100 border border-zinc-800 shadow-lg overflow-hidden">
          <div class="px-4 py-3 bg-[#161922] border-b border-zinc-800/90 font-mono text-xs font-medium text-rose-400">
            HTTP 200 Response — Create Session
          </div>
          <pre class="p-5 font-mono text-xs text-zinc-300 overflow-x-auto leading-relaxed"><code>{{ sampleCreateResponse }}</code></pre>
        </div>

        <div class="rounded-2xl bg-[#0F1117] text-zinc-100 border border-zinc-800 shadow-lg overflow-hidden">
          <div class="px-4 py-3 bg-[#161922] border-b border-zinc-800/90 font-mono text-xs font-medium text-rose-400">
            Webhook Payload — event: "payment.completed"
          </div>
          <pre class="p-5 font-mono text-xs text-zinc-300 overflow-x-auto leading-relaxed"><code>{{ sampleSuccessWebhook }}</code></pre>
        </div>
      </div>

      <!-- Status Codes & Verification Checklist -->
      <div class="grid lg:grid-cols-2 gap-6">
        <div class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-3">
          <h3 class="font-semibold text-base text-zinc-950">Session Status Reference</h3>
          <div class="overflow-x-auto rounded-xl border border-zinc-200/80">
            <table class="w-full text-left font-mono text-xs border-collapse">
              <thead>
                <tr class="bg-zinc-50 border-b border-zinc-200/80 text-zinc-500 uppercase text-[11px]">
                  <th class="p-2.5 font-medium">Status</th>
                  <th class="p-2.5 font-medium">Meaning</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-100">
                <tr>
                  <td class="p-2.5 font-semibold text-zinc-900">PENDING</td>
                  <td class="p-2.5 text-zinc-600">Checkout active and waiting for SMS.</td>
                </tr>
                <tr>
                  <td class="p-2.5 font-semibold text-emerald-700">COMPLETED</td>
                  <td class="p-2.5 text-zinc-600">Verified & paid in full. Fulfill the order.</td>
                </tr>
                <tr>
                  <td class="p-2.5 font-semibold text-rose-600">MISMATCH</td>
                  <td class="p-2.5 text-zinc-600">SMS arrived for Ref, but amount differed beyond tolerance.</td>
                </tr>
                <tr>
                  <td class="p-2.5 font-semibold text-rose-600">EXPIRED</td>
                  <td class="p-2.5 text-zinc-600">Customer did not pay before <code class="font-semibold text-zinc-900">expires_at</code>.</td>
                </tr>
                <tr>
                  <td class="p-2.5 font-semibold text-rose-600">CANCELLED</td>
                  <td class="p-2.5 text-zinc-600">Manually cancelled by merchant in panel.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-3">
          <h3 class="font-semibold text-base text-zinc-950">Production Security Checklist</h3>
          <ul class="space-y-3 text-sm text-zinc-600 leading-relaxed">
            <li class="flex items-start gap-2.5">
              <span class="bg-rose-50 text-rose-700 border border-rose-200 font-mono text-xs font-semibold px-2 py-0.5 rounded-md mt-0.5">1</span>
              <span>Never confirm an order solely from <code class="font-mono text-xs font-semibold text-zinc-900">success_url</code> browser redirect—always wait for the signed server-to-server webhook.</span>
            </li>
            <li class="flex items-start gap-2.5">
              <span class="bg-zinc-100 text-zinc-900 border border-zinc-200 font-mono text-xs font-semibold px-2 py-0.5 rounded-md mt-0.5">2</span>
              <span>Verify the <code class="font-mono text-xs font-semibold text-zinc-900">X-Probaho-Signature</code> header using HMAC-SHA256 and constant-time comparison.</span>
            </li>
            <li class="flex items-start gap-2.5">
              <span class="bg-rose-50 text-rose-700 border border-rose-200 font-mono text-xs font-semibold px-2 py-0.5 rounded-md mt-0.5">3</span>
              <span>Verify <code class="font-mono text-xs font-semibold text-zinc-900">data.paid_amount >= expected_order_amount</code> and store <code class="font-mono text-xs font-semibold text-zinc-900">data.trx_id</code> to prevent duplicate fulfillment.</span>
            </li>
            <li class="flex items-start gap-2.5">
              <span class="bg-zinc-100 text-zinc-900 border border-zinc-200 font-mono text-xs font-semibold px-2 py-0.5 rounded-md mt-0.5">4</span>
              <span>Return <code class="font-mono text-xs font-semibold text-zinc-900">HTTP 200</code> quickly from your webhook handler so logs show clean delivery.</span>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <!-- TAB 3: API KEYS -->
    <div v-else-if="activeSection === 'keys'" class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-5 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <h2 class="font-semibold text-lg tracking-[-0.01em] text-zinc-950">Manage Secret API Keys</h2>

      <form class="flex flex-col sm:flex-row gap-3" @submit.prevent="createKey">
        <input
          v-model="label"
          type="text"
          required
          placeholder="Storefront / App Label"
          class="flex-1 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
        >
        <button
          type="submit"
          class="inline-flex items-center justify-center rounded-lg bg-rose-600 px-4 py-2 font-mono text-xs font-medium uppercase tracking-wider text-white hover:bg-rose-700 transition-colors cursor-pointer shrink-0"
        >
          + Generate Secret Key
        </button>
      </form>

      <div v-if="newlyCreatedSecret" class="rounded-xl bg-[#0F1117] text-white border border-rose-500/40 p-4 space-y-2">
        <div class="font-mono text-xs text-rose-400 font-medium">
          COPY NOW — THIS SECRET KEY WILL NOT BE SHOWN AGAIN:
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div class="font-mono text-sm font-medium break-all text-emerald-300">{{ newlyCreatedSecret }}</div>
          <button
            type="button"
            class="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-mono font-medium text-white hover:bg-rose-700 transition-colors cursor-pointer shrink-0"
            @click="copyCode('secret', newlyCreatedSecret)"
          >
            {{ copiedKey === 'secret' ? 'COPIED ✓' : 'COPY KEY' }}
          </button>
        </div>
      </div>

      <div class="overflow-x-auto rounded-xl border border-zinc-200/80">
        <table class="w-full text-left border-collapse text-xs font-mono">
          <thead>
            <tr class="bg-zinc-50 border-b border-zinc-200/80 text-zinc-500 uppercase text-[11px]">
              <th class="py-3 px-4 font-medium">Label</th>
              <th class="py-3 px-4 font-medium">Public Key</th>
              <th class="py-3 px-4 font-medium">Secret Prefix</th>
              <th class="py-3 px-4 font-medium">Last Used</th>
              <th class="py-3 px-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-100">
            <tr v-for="k in keys || []" :key="k.id" class="hover:bg-zinc-50/80 transition-colors">
              <td class="py-3.5 px-4 font-semibold text-zinc-900">{{ k.label }}</td>
              <td class="py-3.5 px-4 text-zinc-700">{{ k.public_key }}</td>
              <td class="py-3.5 px-4 text-zinc-600">{{ k.secret_prefix }}</td>
              <td class="py-3.5 px-4 text-zinc-500">{{ k.last_used_at ? new Date(k.last_used_at).toLocaleString() : 'Never' }}</td>
              <td class="py-3.5 px-4 text-right">
                <button
                  type="button"
                  class="rounded-md bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 text-[11px] font-medium hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
                  @click="deleteKey(k.id)"
                >
                  REVOKE
                </button>
              </td>
            </tr>
            <tr v-if="(keys || []).length === 0">
              <td colspan="5" class="p-8 text-center text-zinc-500 font-sans text-sm">No API keys created yet.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- TAB 4: WEBHOOK LOGS -->
    <div v-else class="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
      <div class="flex items-center justify-between gap-2">
        <h2 class="font-semibold text-lg tracking-[-0.01em] text-zinc-950">Outgoing Webhook Delivery Logs</h2>
        <button
          type="button"
          class="rounded-lg border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-mono font-medium text-zinc-800 hover:bg-zinc-50 transition-colors cursor-pointer"
          @click="refreshLogs()"
        >
          Refresh Logs
        </button>
      </div>

      <div class="overflow-x-auto rounded-xl border border-zinc-200/80">
        <table class="w-full text-left border-collapse text-xs font-mono">
          <thead>
            <tr class="bg-zinc-50 border-b border-zinc-200/80 text-zinc-500 uppercase text-[11px]">
              <th class="py-3 px-4 font-medium">Target URL</th>
              <th class="py-3 px-4 font-medium">HTTP Status</th>
              <th class="py-3 px-4 font-medium">Payload / Response</th>
              <th class="py-3 px-4 font-medium">Delivered</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-100">
            <tr v-for="w in webhookLogs || []" :key="w.id" class="hover:bg-zinc-50/80 transition-colors">
              <td class="py-3.5 px-4 break-all text-zinc-800">{{ w.target_url }}</td>
              <td class="py-3.5 px-4">
                <span
                  class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border"
                  :class="
                    w.response_status >= 200 && w.response_status < 300
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  "
                >
                  {{ w.response_status || 'ERR' }}
                </span>
              </td>
              <td class="py-3.5 px-4 max-w-sm truncate text-zinc-600">{{ w.response_body || JSON.stringify(w.payload) }}</td>
              <td class="py-3.5 px-4 text-zinc-500">{{ new Date(w.delivered_at).toLocaleString() }}</td>
            </tr>
            <tr v-if="(webhookLogs || []).length === 0">
              <td colspan="4" class="p-8 text-center text-zinc-500 font-sans text-sm">No outgoing webhooks dispatched yet.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
