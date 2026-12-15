<script setup lang="ts">
import { ref } from 'vue'

const user = useSupabaseUser()
const copied = ref(false)

const samplePayload = `curl -X POST https://pay.yourdomain.com/api/v1/sessions \\
  -H "Authorization: Bearer sk_live_98a7f6d5e4c3b2a1" \\
  -H "Content-Type: application/json" \\
  -d '{
    "order_id": "INV-2026-084",
    "amount": 1250,
    "provider": "bkash",
    "success_url": "https://yourstore.com/thank-you",
    "callback_url": "https://yourstore.com/api/probaho-webhook"
  }'`

const copyCode = async () => {
  try {
    await navigator.clipboard.writeText(samplePayload)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch (e) {
    console.error('Failed to copy', e)
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col antialiased selection:bg-rose-600 selection:text-white">
    <!-- Top Navigation -->
    <header class="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-zinc-200/80">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <!-- Brand / Custom Logo Slot -->
        <NuxtLink to="/" class="flex items-center gap-3 group focus:outline-none">
          <!-- REPLACE THIS <div> WITH YOUR <img src="/your-logo.svg" alt="Probaho Pay" class="h-8 w-auto" /> -->
          <img src="https://i.postimg.cc/nLzm883Y/probahopay-1c.png" alt="Probaho Pay" class="h-8 w-auto" />

          <div class="flex items-center gap-2.5">
            <span class="font-semibold text-[17px] tracking-tight text-zinc-950">
              Probaho Pay
            </span>
            <span class="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200/80">
              Self-Hosted
            </span>
          </div>
        </NuxtLink>

        <!-- Nav Actions -->
        <nav class="flex items-center gap-2 sm:gap-6">
          <a
            href="#architecture"
            class="hidden md:inline-block text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors"
          >
            Architecture
          </a>
          <a
            href="#api-preview"
            class="hidden md:inline-block text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors"
          >
            API & Webhooks
          </a>
          <NuxtLink
            :to="user ? '/dashboard' : '/login'"
            class="inline-flex items-center justify-center rounded-lg bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-zinc-800 transition-all active:scale-[0.99]"
          >
            {{ user ? 'Merchant Panel' : 'Operator Login' }}
          </NuxtLink>
        </nav>
      </div>
    </header>

    <main class="flex-1">
      <!-- Hero Section -->
      <section class="relative overflow-hidden border-b border-zinc-200/80 bg-white">
        <!-- Subtle architectural grid background -->
        <div
          class="absolute inset-0 bg-[linear-gradient(to_right,#f4f4f5_1px,transparent_1px),linear-gradient(to_bottom,#f4f4f5_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"
        />

        <div class="relative max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-20 lg:pt-24 lg:pb-28">
          <div class="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <!-- Left Copy -->
            <div class="lg:col-span-7 space-y-6">
              <div class="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50/90 px-3 py-1 text-xs font-medium text-zinc-700">
                <span class="relative flex h-2 w-2">
                  <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75" />
                  <span class="relative inline-flex rounded-full h-2 w-2 bg-rose-600" />
                </span>
                bKash & Nagad SMS Automation Engine
              </div>

              <h1 class="text-4xl sm:text-5xl lg:text-[54px] font-semibold tracking-[-0.03em] text-zinc-950 leading-[1.08]">
                Automated BDT payments on your own infrastructure.
              </h1>

              <p class="text-base sm:text-lg text-zinc-600 max-w-xl leading-relaxed font-normal">
                Accept <span class="font-medium text-zinc-900">bKash</span> and <span class="font-medium text-zinc-900">Nagad</span> via QR or wallet credentials with automated Reference ID matching. The moment an SMS hits your Android device, Supabase Realtime confirms the checkout.
              </p>

              <div class="flex flex-wrap items-center gap-3 pt-2">
                <NuxtLink
                  :to="user ? '/dashboard' : '/login'"
                  class="inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-5 py-3 text-sm font-medium text-white shadow-sm hover:bg-rose-700 transition-all active:scale-[0.99]"
                >
                  <span>{{ user ? 'Go to Dashboard' : 'Open Merchant Panel' }}</span>
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                  </svg>
                </NuxtLink>

                <a
                  href="#api-preview"
                  class="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-5 py-3 text-sm font-medium text-zinc-800 hover:bg-zinc-50 hover:border-zinc-300 transition-all"
                >
                  Inspect API Flow
                </a>
              </div>

              <!-- Quick Trust / Spec strip -->
              <div class="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-500 font-mono">
                <span class="flex items-center gap-1.5">
                  <svg class="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                  </svg>
                  0% Gateway Fee
                </span>
                <span class="flex items-center gap-1.5">
                  <svg class="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                  </svg>
                  HMAC-SHA256 Signed
                </span>
                <span class="flex items-center gap-1.5">
                  <svg class="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                  </svg>
                  TrxID Replay Protection
                </span>
              </div>
            </div>

            <!-- Right Interactive Pipeline Visual -->
            <div class="lg:col-span-5">
              <div class="rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                <div class="flex items-center justify-between pb-4 mb-5 border-b border-zinc-100">
                  <div class="flex items-center gap-2">
                    <span class="w-2 h-2 rounded-full bg-emerald-500" />
                    <span class="text-xs font-mono font-medium text-zinc-700">session_live_94k2m</span>
                  </div>
                  <span class="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                    Realtime Sync
                  </span>
                </div>

                <!-- Step Timeline -->
                <div class="relative space-y-6 before:absolute before:inset-0 before:ml-3.5 before:-translate-x-px before:h-full before:w-px before:bg-zinc-200">
                  <!-- Step 1 -->
                  <div class="relative flex items-start gap-4">
                    <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-xs font-mono font-semibold text-zinc-900 shadow-2xs">
                      1
                    </div>
                    <div class="pt-0.5">
                      <p class="text-sm font-medium text-zinc-900">Checkout Session Created</p>
                      <p class="text-xs text-zinc-500 mt-0.5">
                        Generates QR & unique reference <code class="px-1.5 py-0.5 rounded bg-zinc-100 text-rose-600 font-mono text-[11px]">PRB94K2M</code>
                      </p>
                    </div>
                  </div>

                  <!-- Step 2 -->
                  <div class="relative flex items-start gap-4">
                    <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-xs font-mono font-semibold text-zinc-900 shadow-2xs">
                      2
                    </div>
                    <div class="pt-0.5">
                      <p class="text-sm font-medium text-zinc-900">Customer Transfers BDT</p>
                      <p class="text-xs text-zinc-500 mt-0.5">
                        Sends money via bKash or Nagad app with reference attached.
                      </p>
                    </div>
                  </div>

                  <!-- Step 3 -->
                  <div class="relative flex items-start gap-4">
                    <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-xs font-mono font-semibold text-zinc-900 shadow-2xs">
                      3
                    </div>
                    <div class="pt-0.5">
                      <p class="text-sm font-medium text-zinc-900">Android Webhook Forwarder</p>
                      <p class="text-xs text-zinc-500 mt-0.5">
                        Dispatches carrier SMS to <code class="font-mono text-[11px] text-zinc-700">/api/v1/webhooks/sms</code>
                      </p>
                    </div>
                  </div>

                  <!-- Step 4 -->
                  <div class="relative flex items-start gap-4">
                    <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-xs font-mono font-semibold text-white">
                      ✓
                    </div>
                    <div class="pt-0.5">
                      <p class="text-sm font-medium text-zinc-900">Verified & Settled</p>
                      <p class="text-xs text-zinc-500 mt-0.5">
                        Sender ID & TrxID validated. Storefront notified immediately.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Architecture Section -->
      <section id="architecture" class="py-20 border-b border-zinc-200/80 bg-[#FAFAFA]">
        <div class="max-w-6xl mx-auto px-4 sm:px-6">
          <div class="max-w-2xl mb-12">
            <h2 class="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950">
              Built for reliability and full merchant custody
            </h2>
            <p class="text-sm sm:text-base text-zinc-600 mt-2">
              Every component is configurable from your private dashboard—no hardcoded carrier rules or third-party middlemen holding your funds.
            </p>
          </div>

          <div class="grid md:grid-cols-3 gap-6">
            <!-- Card 1 -->
            <div class="rounded-xl border border-zinc-200/90 bg-white p-6 transition-colors hover:border-zinc-300">
              <div class="w-9 h-9 rounded-lg bg-zinc-100 border border-zinc-200/80 flex items-center justify-center text-zinc-900 mb-5">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75" />
                </svg>
              </div>
              <h3 class="font-semibold text-base text-zinc-950 mb-2">
                Dynamic SMS Regex Engine
              </h3>
              <p class="text-sm text-zinc-600 leading-relaxed">
                Update bKash & Nagad Sender IDs, parsing patterns, and bilingual Bangla/English checkout instructions directly from the Merchant Panel.
              </p>
            </div>

            <!-- Card 2 -->
            <div class="rounded-xl border border-zinc-200/90 bg-white p-6 transition-colors hover:border-zinc-300">
              <div class="w-9 h-9 rounded-lg bg-rose-50 border border-rose-200/80 flex items-center justify-center text-rose-600 mb-5">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
                </svg>
              </div>
              <h3 class="font-semibold text-base text-zinc-950 mb-2">
                Anti-Spoof & Anti-Replay
              </h3>
              <p class="text-sm text-zinc-600 leading-relaxed">
                Automatically rejects spoofed international numbers like <code class="font-mono text-xs bg-zinc-100 px-1.5 py-0.5 rounded text-zinc-800">+16247</code> and enforces strict database-level <code class="font-mono text-xs bg-zinc-100 px-1.5 py-0.5 rounded text-zinc-800">TrxID</code> uniqueness.
              </p>
            </div>

            <!-- Card 3 -->
            <div class="rounded-xl border border-zinc-200/90 bg-white p-6 transition-colors hover:border-zinc-300">
              <div class="w-9 h-9 rounded-lg bg-zinc-100 border border-zinc-200/80 flex items-center justify-center text-zinc-900 mb-5">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
                </svg>
              </div>
              <h3 class="font-semibold text-base text-zinc-950 mb-2">
                Built-In SMS Simulator
              </h3>
              <p class="text-sm text-zinc-600 leading-relaxed">
                Test end-to-end checkout confirmations right from your browser without a physical SIM, alongside ready-to-import Android forwarder configs.
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- Developer API Section -->
      <section id="api-preview" class="py-20 bg-white">
        <div class="max-w-6xl mx-auto px-4 sm:px-6">
          <div class="grid lg:grid-cols-12 gap-10 items-center">
            <div class="lg:col-span-5 space-y-4">
              <div class="text-xs font-mono font-semibold uppercase tracking-wider text-rose-600">
                REST API & Webhooks
              </div>
              <h2 class="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950">
                Create a checkout session in one request
              </h2>
              <p class="text-sm sm:text-base text-zinc-600 leading-relaxed">
                Integrate with WooCommerce, Laravel, Next.js, or Nuxt in minutes. Once payment clears, Probaho Pay dispatches an <code class="font-mono text-xs bg-zinc-100 px-1.5 py-0.5 rounded text-zinc-800">HMAC-SHA256</code> signed webhook to your callback endpoint.
              </p>

              <ul class="pt-2 space-y-2.5 text-sm text-zinc-700">
                <li class="flex items-center gap-2.5">
                  <span class="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                  Idempotent session creation via <code class="font-mono text-xs text-zinc-900">order_id</code>
                </li>
                <li class="flex items-center gap-2.5">
                  <span class="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                  Automatic retry queue for failed merchant callbacks
                </li>
              </ul>
            </div>

            <!-- Code Window -->
            <div class="lg:col-span-7">
              <div class="rounded-xl bg-[#0F1117] text-zinc-100 border border-zinc-800 shadow-lg overflow-hidden">
                <!-- Window Header -->
                <div class="flex items-center justify-between px-4 py-3 bg-[#161922] border-b border-zinc-800/90">
                  <div class="flex items-center gap-2">
                    <span class="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                    <span class="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                    <span class="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                    <span class="ml-2 text-xs font-mono text-zinc-400">POST /api/v1/sessions</span>
                  </div>

                  <button
                    type="button"
                    @click="copyCode"
                    class="text-xs font-mono text-zinc-400 hover:text-white px-2 py-1 rounded hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    {{ copied ? 'Copied!' : 'Copy' }}
                  </button>
                </div>

                <!-- Code Body -->
                <pre class="p-5 font-mono text-xs sm:text-[13px] overflow-x-auto leading-relaxed text-zinc-300"><code><span class="text-rose-400">curl</span> -X POST https://pay.yourdomain.com/api/v1/sessions \
  -H <span class="text-emerald-400">"Authorization: Bearer sk_live_98a7f6d5e4c3b2a1"</span> \
  -H <span class="text-emerald-400">"Content-Type: application/json"</span> \
  -d <span class="text-amber-300">'{
    "order_id": "INV-2026-084",
    "amount": 1250,
    "provider": "bkash",
    "success_url": "https://yourstore.com/thank-you",
    "callback_url": "https://yourstore.com/api/probaho-webhook"
  }'</span></code></pre>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- Minimal Footer -->
    <footer class="border-t border-zinc-200/80 bg-[#FAFAFA] py-8">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
        <div class="flex items-center gap-3">
          <span>© {{ new Date().getFullYear() }} Probaho Pay. Self-Hosted Payment Infrastructure.</span>
        </div>
        <div class="flex items-center gap-2 font-mono text-[11px] text-zinc-600">
          <span class="w-1.5 h-1.5 rounded-full bg-rose-600" />
          <span>PRIVATE OPERATOR INSTANCE</span>
        </div>
      </div>
    </footer>
  </div>
</template>
