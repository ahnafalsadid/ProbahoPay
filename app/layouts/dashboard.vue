<script setup lang="ts">
import type { RealtimeChannel } from '@supabase/supabase-js'

const supabase = useSupabaseClient()
const user = useSupabaseUser()
const route = useRoute()

const mobileOpen = ref(false)

const navItems = [
  { label: 'Overview', to: '/dashboard', code: '01' },
  { label: 'Gateways & Icons', to: '/dashboard/gateways', code: '02' },
  { label: 'Wallets & SMS App', to: '/dashboard/wallets', code: '03' },
  { label: 'Payment Links', to: '/dashboard/links', code: '04' },
  { label: 'Transactions & Logs', to: '/dashboard/transactions', code: '05' },
  { label: 'SMS Simulator', to: '/dashboard/simulator', code: '06' },
  { label: 'API & Webhooks', to: '/dashboard/developers', code: '07' },
  { label: 'Settings', to: '/dashboard/settings', code: '08' },
]

const currentNavItem = computed(() => {
  return [...navItems]
    .sort((a, b) => b.to.length - a.to.length)
    .find(item => isActive(item.to))
})

function isActive(path: string) {
  if (path === '/dashboard') return route.path === '/dashboard'
  return route.path.startsWith(path)
}

async function logout(suspended = false) {
  await supabase.auth.signOut()
  await navigateTo(suspended ? '/login?suspended=1' : '/login')
}

async function verifyActiveMerchant() {
  try {
    const status = await $fetch<{ authenticated: boolean; is_active: boolean }>('/api/v1/auth/status')
    if (status.authenticated && !status.is_active) {
      await logout(true)
    }
  }
  catch {
    // Ignore transient network errors
  }
}

let merchantChannel: RealtimeChannel | null = null
let activeCheckInterval: ReturnType<typeof setInterval> | null = null

watch(() => route.fullPath, () => {
  verifyActiveMerchant()
})

onMounted(async () => {
  await verifyActiveMerchant()

  const uid = (user.value as { id?: string; sub?: string } | null)?.id || user.value?.sub
  if (uid) {
    merchantChannel = supabase
      .channel(`merchant-active-${uid}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'merchants',
          filter: `id=eq.${uid}`,
        },
        (payload) => {
          const next = payload.new as { is_active?: boolean }
          if (next.is_active === false) {
            logout(true)
          }
        },
      )
      .subscribe()
  }

  activeCheckInterval = setInterval(verifyActiveMerchant, 15000)
})

onUnmounted(() => {
  if (merchantChannel) supabase.removeChannel(merchantChannel)
  if (activeCheckInterval) clearInterval(activeCheckInterval)
})
</script>

<template>
  <div class="min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col lg:flex-row antialiased selection:bg-rose-600 selection:text-white">
    <!-- Mobile Top Bar -->
    <header class="lg:hidden sticky top-0 z-40 h-16 bg-white/85 backdrop-blur-md border-b border-zinc-200/80 px-4 flex items-center justify-between">
      <NuxtLink to="/dashboard" class="flex items-center gap-2.5" @click="mobileOpen = false">
        <img src="https://i.postimg.cc/nLzm883Y/probahopay-1c.png" alt="Probaho Pay" class="h-8 w-auto object-contain">
        <span class="font-semibold text-base tracking-tight text-zinc-950">Probaho Pay</span>
      </NuxtLink>

      <button
        type="button"
        class="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-mono text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 transition-colors cursor-pointer"
        @click="mobileOpen = !mobileOpen"
      >
        {{ mobileOpen ? 'CLOSE' : 'MENU' }}
      </button>
    </header>

    <!-- Sidebar -->
    <aside
      class="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-zinc-200/80 shrink-0 flex-col justify-between lg:flex lg:min-h-screen lg:sticky lg:top-0 z-30"
      :class="mobileOpen ? 'flex' : 'hidden'"
    >
      <div>
        <!-- Brand Header -->
        <div class="hidden lg:flex items-center gap-3 px-5 h-16 border-b border-zinc-200/80">
          <img src="https://i.postimg.cc/nLzm883Y/probahopay-1c.png" alt="Probaho Pay" class="h-8 w-auto object-contain shrink-0">
          <div class="min-w-0">
            <div class="font-semibold text-[15px] tracking-tight text-zinc-950 truncate">Probaho Pay</div>
            <div class="font-mono text-[10px] font-medium text-rose-600 uppercase tracking-wider">
              Merchant Panel
            </div>
          </div>
        </div>

        <!-- Navigation Links -->
        <nav class="p-3 space-y-1">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="flex items-center gap-3 px-3 py-2 rounded-xl font-mono text-xs font-medium transition-all"
            :class="
              isActive(item.to)
                ? 'bg-zinc-950 text-white shadow-2xs'
                : 'text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-950'
            "
            @click="mobileOpen = false"
          >
            <span
              class="text-[11px]"
              :class="isActive(item.to) ? 'text-rose-400' : 'text-zinc-400'"
            >
              {{ item.code }}
            </span>
            <span class="truncate">{{ item.label }}</span>
          </NuxtLink>
        </nav>
      </div>

      <!-- Operator Footer -->
      <div class="p-4 border-t border-zinc-200/80 bg-zinc-50/60 space-y-3">
        <div class="flex items-center gap-2 font-mono text-[11px] text-zinc-600 truncate">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span class="truncate">{{ (user as { email?: string } | null)?.email || 'Operator' }}</span>
        </div>

        <button
          type="button"
          class="w-full inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs font-medium text-zinc-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
          @click="logout()"
        >
          Sign Out
        </button>
      </div>
    </aside>

    <!-- Main Workspace -->
    <div class="flex-1 flex flex-col min-w-0">
      <!-- Desktop Top Bar -->
      <header class="hidden lg:flex sticky top-0 z-20 bg-white/80 backdrop-blur-md border-b border-zinc-200/80 h-16 px-6 items-center justify-between gap-4">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="font-mono text-xs font-medium text-zinc-500 uppercase tracking-wider truncate">
            Automated bKash & Nagad Gateway Control
          </span>
          <span v-if="currentNavItem" class="text-zinc-300 font-mono text-xs">/</span>
          <span v-if="currentNavItem" class="font-mono text-xs font-semibold text-zinc-950 truncate">
            {{ currentNavItem.label }}
          </span>
        </div>

        <div class="flex items-center gap-2.5 shrink-0">
          <NuxtLink
            to="/dashboard/links"
            class="inline-flex items-center justify-center rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-mono font-medium text-white shadow-2xs hover:bg-rose-700 transition-colors"
          >
            + Create Payment Link
          </NuxtLink>
          <NuxtLink
            to="/dashboard/simulator"
            class="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-mono font-medium text-zinc-800 hover:bg-zinc-50 transition-colors"
          >
            Test SMS
          </NuxtLink>
        </div>
      </header>

      <!-- Page Content Slot -->
      <main class="p-4 sm:p-6 lg:p-8 flex-1 max-w-7xl w-full mx-auto">
        <slot />
      </main>
    </div>
  </div>
</template>
