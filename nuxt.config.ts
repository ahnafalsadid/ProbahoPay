import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  modules: ['@nuxtjs/supabase'],

  css: ['~/assets/css/main.css'],

  vite: {
    plugins: [tailwindcss()],
  },

  runtimeConfig: {
    supabaseServiceKey: process.env.SUPABASE_SERVICE_KEY,
    public: {
      appUrl: process.env.NUXT_PUBLIC_APP_URL || 'http://localhost:3000',
    },
  },

  supabase: {
    secretKey: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY,
    redirectOptions: {
      login: '/login',
      callback: '/confirm',
      include: ['/dashboard(.*)'],
      exclude: ['/', '/login', '/pay/(.*)', '/gateways/(.*)'],
      saveRedirectToCookie: true,
    },
  },

  app: {
    head: {
      title: 'Probaho Pay — Automated bKash & Nagad Gateway',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#FF0000' },
      ],
    },
  },
  ssr: false,
  spaLoadingTemplate: 'loader.html',
})
