<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{
  error: NuxtError
}>()

const route = useRoute()

const statusCode = computed(() => props.error?.statusCode || 404)
const isNotFound = computed(() => statusCode.value === 404)

const heading = computed(() => {
  if (isNotFound.value) return 'Page not found'
  return props.error?.statusMessage || 'Something went wrong'
})

const description = computed(() => {
  if (isNotFound.value) {
    return 'The route or checkout link you requested does not exist or may have moved.'
  }
  return props.error?.message || 'An unexpected error occurred while processing your request.'
})

function handleGoHome() {
  const target = route.path.startsWith('/dashboard') ? '/dashboard' : '/'
  clearError({ redirect: target })
}

function handleGoBack() {
  if (import.meta.client && window.history.length > 1) {
    clearError()
    window.history.back()
  }
  else {
    clearError({ redirect: '/' })
  }
}
</script>

<template>
  <div class="relative min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col justify-between antialiased selection:bg-rose-600 selection:text-white">
    <!-- Subtle architectural grid background -->
    <div
      class="fixed inset-0 bg-[linear-gradient(to_right,#e4e4e7_1px,transparent_1px),linear-gradient(to_bottom,#e4e4e7_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-40 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_65%,transparent_100%)] pointer-events-none"
    />

    <!-- Top Header with Logo -->
    <header class="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
      <button
        type="button"
        class="flex items-center gap-3 group focus:outline-none cursor-pointer"
        @click="clearError({ redirect: '/' })"
      >
        <img
          src="https://i.postimg.cc/nLzm883Y/probahopay-1c.png"
          alt="Probaho Pay"
          class="h-8 w-auto object-contain"
        >
        <div class="flex items-center gap-2.5">
          <span class="font-semibold text-[17px] tracking-tight text-zinc-950">
            Probaho Pay
          </span>
          <span class="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-white text-zinc-600 border border-zinc-200/80">
            Self-Hosted
          </span>
        </div>
      </button>

      <span class="font-mono text-[11px] text-zinc-500">
        HTTP {{ statusCode }}
      </span>
    </header>

    <!-- Main 404 / Error Card -->
    <main class="relative z-10 flex-1 flex items-center justify-center px-4 py-12">
      <div class="w-full max-w-md rounded-2xl border border-zinc-200/90 bg-white p-7 sm:p-8 shadow-[0_12px_40px_rgb(0,0,0,0.05)]">
        <div class="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50/80 px-3 py-1 font-mono text-[11px] font-medium text-rose-700 mb-4">
          <span class="w-1.5 h-1.5 rounded-full bg-rose-600" />
          ERROR {{ statusCode }}
        </div>

        <h1 class="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-zinc-950">
          {{ heading }}
        </h1>

        <p class="text-sm text-zinc-600 mt-2 leading-relaxed">
          {{ description }}
        </p>

        <!-- Requested Path Pill -->
        <div class="mt-5 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 font-mono text-xs text-zinc-600 flex items-center justify-between gap-2 overflow-hidden">
          <span class="text-zinc-400 shrink-0">PATH</span>
          <span class="truncate text-zinc-900 font-medium">{{ route.fullPath }}</span>
        </div>

        <!-- Actions -->
        <div class="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            class="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-zinc-800 transition-all active:scale-[0.99] cursor-pointer"
            @click="handleGoHome"
          >
            <span>{{ route.path.startsWith('/dashboard') ? 'Back to Panel' : 'Back to Home' }}</span>
          </button>

          <button
            type="button"
            class="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 hover:border-zinc-300 transition-colors cursor-pointer"
            @click="handleGoBack"
          >
            Go Back
          </button>
        </div>
      </div>
    </main>

    <!-- Minimal Footer -->
    <footer class="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
      <span>© {{ new Date().getFullYear() }} Probaho Pay. Self-Hosted Payment Infrastructure.</span>
      <span class="font-mono text-[11px] text-zinc-500">ROUTE FALLBACK HANDLER</span>
    </footer>
  </div>
</template>
