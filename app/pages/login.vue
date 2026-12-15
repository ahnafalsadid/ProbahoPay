<script setup lang="ts">
const supabase = useSupabaseClient()
const user = useSupabaseUser()
const route = useRoute()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)
const errorMsg = ref(
  route.query.suspended === '1'
    ? 'Your merchant account is inactive or suspended. Please contact the administrator.'
    : '',
)

async function checkAndEnterDashboard() {
  const status = await $fetch<{ authenticated: boolean; is_active: boolean }>('/api/v1/auth/status')
  if (status.authenticated && !status.is_active) {
    await supabase.auth.signOut()
    errorMsg.value = 'Your merchant account is inactive or suspended. Please contact the administrator.'
    return false
  }
  if (status.authenticated && status.is_active) {
    await navigateTo('/dashboard')
    return true
  }
  return false
}

onMounted(async () => {
  if (user.value) {
    await checkAndEnterDashboard()
  }
})

async function handleLogin() {
  loading.value = true
  errorMsg.value = ''

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.value.trim(),
      password: password.value,
    })

    if (error) {
      errorMsg.value = error.message
      return
    }

    await checkAndEnterDashboard()
  }
  catch (err: unknown) {
    errorMsg.value = err instanceof Error ? err.message : 'Login failed'
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="relative min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col justify-between antialiased selection:bg-rose-600 selection:text-white">
    <!-- Subtle architectural grid background (matches index.vue) -->
    <div
      class="fixed inset-0 bg-[linear-gradient(to_right,#e4e4e7_1px,transparent_1px),linear-gradient(to_bottom,#e4e4e7_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-40 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_65%,transparent_100%)] pointer-events-none"
    />

    <!-- Top Navigation Bar -->
    <header class="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
      <NuxtLink to="/" class="flex items-center gap-3 group focus:outline-none">
        <img src="https://i.postimg.cc/nLzm883Y/probahopay-1c.png" alt="Probaho Pay" class="h-8 w-auto" />

        <div class="flex items-center gap-2.5">
          <span class="font-semibold text-[17px] tracking-tight text-zinc-950">
            Probaho Pay
          </span>
          <span class="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-white text-zinc-600 border border-zinc-200/80">
            Self-Hosted
          </span>
        </div>
      </NuxtLink>

      <NuxtLink
        to="/"
        class="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
        </svg>
        <span>Back to Overview</span>
      </NuxtLink>
    </header>

    <!-- Main Centered Auth Card -->
    <main class="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
      <div class="w-full max-w-[420px]">
        <!-- Card Surface -->
        <div class="rounded-2xl border border-zinc-200/90 bg-white p-7 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
          <!-- Card Header -->
          <div class="mb-6">
            <div class="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-mono font-medium text-zinc-600 mb-3">
              <span class="w-1.5 h-1.5 rounded-full bg-rose-600" />
              OPERATOR ACCESS ONLY
            </div>

            <h1 class="text-2xl font-semibold tracking-[-0.02em] text-zinc-950">
              Sign in to Merchant Panel
            </h1>
            <p class="text-sm text-zinc-500 mt-1">
              Enter your provisioned credentials to manage SMS gateways and sessions.
            </p>
          </div>

          <!-- Error Banner -->
          <div
            v-if="errorMsg"
            role="alert"
            class="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-3 text-xs text-rose-700 leading-relaxed"
          >
            <svg class="w-4 h-4 text-rose-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
            </svg>
            <span>{{ errorMsg }}</span>
          </div>

          <!-- Login Form -->
          <form class="space-y-4" @submit.prevent="handleLogin">
            <!-- Email Input -->
            <div class="space-y-1.5">
              <label for="operator-email" class="block text-xs font-medium text-zinc-700">
                Operator Email
              </label>
              <input
                id="operator-email"
                v-model="email"
                type="email"
                required
                autocomplete="email"
                placeholder="admin@yourdomain.com"
                class="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 transition-colors focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/10"
              >
            </div>

            <!-- Password Input with Show/Hide Toggle -->
            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <label for="operator-password" class="block text-xs font-medium text-zinc-700">
                  Password
                </label>
              </div>
              <div class="relative">
                <input
                  id="operator-password"
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  required
                  autocomplete="current-password"
                  placeholder="••••••••••••"
                  class="w-full rounded-lg border border-zinc-200 bg-white pl-3.5 pr-10 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 transition-colors focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/10"
                >
                <button
                  type="button"
                  :aria-label="showPassword ? 'Hide password' : 'Show password'"
                  @click="showPassword = !showPassword"
                  class="absolute inset-y-0 right-0 px-3 flex items-center text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer"
                >
                  <svg v-if="!showPassword" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                  </svg>
                  <svg v-else class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
                  </svg>
                </button>
              </div>
            </div>

            <!-- Submit Button -->
            <button
              type="submit"
              :disabled="loading"
              class="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-zinc-800 transition-all active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            >
              <svg
                v-if="loading"
                class="w-4 h-4 animate-spin text-zinc-300"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" />
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <span>{{ loading ? 'Authenticating session...' : 'Sign In to Merchant Panel' }}</span>
            </button>
          </form>

          <!-- Provisioning Notice -->
          <div class="mt-6 pt-5 border-t border-zinc-100 flex items-start gap-2.5 text-xs text-zinc-500 leading-relaxed">
            <svg class="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
              <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
            </svg>
            <span>
              Public registration is disabled. Operator credentials are provisioned directly inside Supabase Auth.
            </span>
          </div>
        </div>
      </div>
    </main>

    <!-- Minimal Footer -->
    <footer class="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
      <span>© {{ new Date().getFullYear() }} Probaho Pay. Self-Hosted Payment Infrastructure.</span>
      <span class="font-mono text-[11px] text-zinc-500">PRIVATE OPERATOR INSTANCE</span>
    </footer>
  </div>
</template>
