<script setup lang="ts">
const user = useSupabaseUser()

watch(
  user,
  () => {
    if (user.value) {
      navigateTo('/dashboard')
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="relative min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col justify-between antialiased selection:bg-rose-600 selection:text-white">
    <!-- Subtle architectural grid background -->
    <div
      class="fixed inset-0 bg-[linear-gradient(to_right,#e4e4e7_1px,transparent_1px),linear-gradient(to_bottom,#e4e4e7_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-40 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_65%,transparent_100%)] pointer-events-none"
    />

    <!-- Minimal Top Header with Logo Slot -->
    <header class="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
      <div class="flex items-center gap-3">
        <img src="https://i.postimg.cc/nLzm883Y/probahopay-1c.png" alt="Probaho Pay" class="h-8 w-auto" />
        <span class="font-semibold text-[17px] tracking-tight text-zinc-950">
          Probaho Pay
        </span>
      </div>

      <span class="font-mono text-[11px] text-zinc-500">
        AUTH HANDSHAKE
      </span>
    </header>

    <!-- Centered Verification Card -->
    <main class="relative z-10 flex-1 flex items-center justify-center px-4 py-12">
      <div class="w-full max-w-sm rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        <div class="flex items-center gap-3.5">
          <div class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50">
            <span class="h-2.5 w-2.5 rounded-full bg-rose-600 animate-ping absolute opacity-70" />
            <span class="h-2.5 w-2.5 rounded-full bg-rose-600 relative" />
          </div>

          <div class="min-w-0">
            <p class="text-sm font-medium text-zinc-950">
              Verifying operator session...
            </p>
            <p class="text-xs font-mono text-zinc-500 mt-0.5 truncate">
              Checking Supabase auth state → /dashboard
            </p>
          </div>
        </div>

        <!-- Subtle indeterminate hairline bar -->
        <div class="mt-5 h-1 w-full overflow-hidden rounded-full bg-zinc-100">
          <div class="h-full w-2/5 rounded-full bg-zinc-950 animate-pulse" />
        </div>
      </div>
    </main>

    <!-- Minimal Footer -->
    <footer class="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 flex items-center justify-between text-xs text-zinc-500">
      <span>Probaho Pay Operator Guard</span>
      <span class="font-mono text-[11px]">PRIVATE INSTANCE</span>
    </footer>
  </div>
</template>
