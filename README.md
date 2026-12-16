<br>
<p align="center">
  <a href="#"><img src="https://i.postimg.cc/430Vw8B6/Group-24.png"/></a>
</p>
<p align="center">
  <b>Made for Bangladesh to ensure hassle free payments</b>
</p>
<p align="center">
    <img src="https://img.shields.io/badge/version-1.0-FF0000?style=for-the-badge">
    <img src="https://img.shields.io/badge/Javascript-feda22?style=for-the-badge&logo=javascript&logoColor=white">
    <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white">
    <img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge">
</p>
<br>

**Probaho Pay (v1.0.1)** is a self-hosted, customizable Bangladesh mobile financial services (MFS) & bank transfer payment gateway built with **Nuxt 4**, **Tailwind CSS v4**, and **Supabase**.

Out of the box, it ships with **bKash, Nagad, Rocket, mCash, and CellFin**—and lets operators add **unlimited custom gateways** with their own logos, fees, instructions, SMS senders, and regex compiler rules directly from the Merchant Panel.

Customers choose their preferred gateway on `/gateways/[id]`, proceed to `/pay/[id]` (showing the chosen gateway's logo, wallet number, and QR code), pay, and submit their **Transaction ID (`TrxID` / `TxnID`)**. Incoming payment SMS notifications forwarded from the merchant's Android phone are validated against anti-spoofing and anti-replay rules, matched against the customer's `TrxID`, and confirmed with an HMAC-SHA256 signed webhook.

---

## Table of Contents

1. [Core Capabilities](#core-capabilities)
2. [Tech Stack & Project Structure](#tech-stack--project-structure)
3. [Installation & Setup](#installation--setup)
4. [Merchant Panel Operating Manual](#merchant-panel-operating-manual)
5. [Android SMS Automation Setup (MacroDroid)](#android-sms-automation-setup-macrodroid)
6. [Developer REST API & Webhook Docs](#developer-rest-api--webhook-docs)
7. [WooCommerce Single-File Plugin Setup](#woocommerce-single-file-plugin-setup)
8. [Merchant Suspension Control (`is_active`)](#merchant-suspension-control-is_active)
9. [Theme & Custom Icons](#theme--custom-icons)
10. [Production Deployment & Security](#production-deployment--security)
11. [Troubleshooting](#troubleshooting)

---

## Core Capabilities

- **Two-Step Dynamic Checkout (`/gateways/[id]` $\rightarrow$ `/pay/[id]`):**
  - `/gateways/[id]` displays only gateways that are **enabled** and have **at least 1 active wallet**.
  - Clicking a gateway logo recalculates any configured per-gateway charge and redirects to `/pay/[id]` with the chosen gateway logo, wallet number (1-tap copy), expandable QR code, `EN / বাংলা` instructions, and `TrxID` submission form.
  - Passing `"provider": "bkash"` (or any gateway slug) in `POST /api/v1/sessions` skips `/gateways/[id]` and redirects straight to `/pay/[id]`.
- **Custom Gateways & Icon Auto-Discovery (`/app/assets/gwIcon/`):**
  - Pre-seeded with **bKash, Nagad, Rocket, mCash, and CellFin**.
  - Drop PNG/SVG/WebP logos into `/app/assets/gwIcon/` or paste a custom `icon_url` inside **Dashboard → Gateways & Icons** to add new gateways anytime.
- **Named-Group SMS Compiler & Live Tester:**
  - Parses any bank or MFS SMS regardless of field order using Named Regex Capture Groups (`(?<amount>...)`, `(?<trx_id>...)`, `(?<sender>...)`), with a built-in **Live SMS Compiler Tester** in `/dashboard/gateways`.
- **Zero Public Registration & Instant Suspension (`merchants.is_active`):**
  - Operator-only `/login` provisioned via Supabase Auth.
  - Setting `is_active = false` in Supabase immediately signs out any logged-in operator via Supabase Realtime and blocks `/login`, `/gateways/[id]`, `/pay/[id]`, APIs, and SMS webhooks.
- **Anti-Spoofing & Anti-Replay Engine:**
  - Blocks spoofed prefixes (`+16247`, `0016247`) and enforces per-gateway allowed sender whitelists.
  - Database `UNIQUE` constraint on `sms_logs.parsed_trx_id` prevents duplicate `TrxID` reuse.
- **Built-In SMS Simulator (`/dashboard/simulator`):** Test any configured gateway or spoof attack directly from your browser without a physical SIM.

---

## Tech Stack & Project Structure

- **Framework:** Nuxt 4 (Nitro Server Engine + Vue 3)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Backend / Database / Auth / Realtime:** Supabase (`@nuxtjs/supabase`)
- **Libraries:** `qrcode`, `zod`, Node `crypto` (HMAC-SHA256)

```text
probaho-pay/
├── app/
│   ├── app.vue                                # Root Nuxt shell
│   ├── assets/
│   │   ├── css/main.css                       # Strict Red/White/Black @theme tokens & utilities
│   │   └── gwIcon/                            # Gateway logos (Bkash.png, Nagad.png, Rocket.png, Mcash.png, Cellfin.png)
│   ├── composables/
│   │   └── useGatewayIcons.ts                 # Auto-discovers /app/assets/gwIcon/* via import.meta.glob
│   ├── layouts/dashboard.vue                  # Merchant Panel sidebar & Realtime is_active guard
│   └── pages/
│       ├── index.vue                          # Public landing page
│       ├── login.vue                          # Operator-only login (enforces is_active)
│       ├── confirm.vue                        # Auth callback handler
│       ├── gateways/[id].vue                  # Step 1: Gateway logo selector
│       ├── pay/[id].vue                       # Step 2: Chosen gateway checkout (TrxID + QR + receipt)
│       └── dashboard/
│           ├── index.vue                      # Live KPI overview & transaction feed
│           ├── gateways.vue                   # Manage gateways, icons, fees, senders & live SMS regex tester
│           ├── wallets.vue                    # Dynamic gateway wallets & Android MacroDroid guide
│           ├── links.vue                      # No-code payment link & QR generator
│           ├── transactions.vue               # Sessions, manual Approve/Cancel & SMS audit logs
│           ├── simulator.vue                  # Multi-gateway SMS simulator
│           ├── developers.vue                 # JS / PHP / cURL snippets, docs, API keys & webhook logs
│           └── settings.vue                   # Global branding, maintenance, expiry, fee toggle & webhooks
├── server/
│   ├── utils/
│   │   ├── auth.ts                            # Operator auth, API key auth & assertMerchantActive
│   │   ├── smsParser.ts                       # Dynamic multi-gateway Named-Group SMS compiler & anti-spoof
│   │   ├── sessionMatcher.ts                  # SMS verification, TrxID replay guard & UNMATCHED log storage
│   │   └── webhook.ts                         # HMAC-SHA256 webhook dispatcher & logger
│   └── api/v1/
│       ├── auth/status.get.ts                 # Authenticated merchant is_active check
│       ├── gateways/                          # Gateway CRUD + /test-regex compiler endpoint
│       ├── sessions/
│       │   ├── index.get.ts                   # List merchant sessions & lazy-expire stale pending invoices
│       │   ├── index.post.ts                  # Create session (returns /gateways/[id] or /pay/[id])
│       │   ├── [id].get.ts                    # Public checkout state, enabled gateways & active wallets
│       │   ├── [id]/select-gateway.post.ts    # Selects gateway, applies fee & assigns wallet
│       │   ├── [id]/verify-manual.post.ts     # Customer TrxID verification & webhook trigger
│       │   └── [id]/override.post.ts          # Merchant manual Approve / Cancel
│       ├── webhooks/sms.post.ts               # Android SMS ingestion webhook
│       ├── simulator/sms.post.ts              # Authenticated browser SMS simulator
│       ├── wallets/                           # Wallet CRUD endpoints
│       ├── keys/                              # API key CRUD endpoints
│       ├── logs/                              # SMS & Webhook log endpoints
│       └── settings.{get,put}.ts              # Read/update global gateway_settings
├── shared/types/probaho.ts                    # Shared TypeScript definitions
├── supabase/
│   ├── schema.sql                             # Single-file v1.0.1 PostgreSQL schema (fresh installs)
│   └── migration_v1_0_1.sql                   # Safe upgrade script for v1.0.0 databases
├── probaho-pay-woocommerce.php                # Single-file WooCommerce payment plugin (HPOS ready)
└── nuxt.config.ts
```

---

## Installation & Setup

### 1. Prerequisites
- **Node.js 20+**
- A **Supabase** project ([supabase.com](https://supabase.com))

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure `.env`
Create a `.env` file in the project root:

```env
NUXT_PUBLIC_SUPABASE_URL="https://YOUR_PROJECT_ID.supabase.co"
NUXT_PUBLIC_SUPABASE_KEY="YOUR_PUBLISHABLE_OR_ANON_KEY"
SUPABASE_SECRET_KEY="YOUR_SECRET_OR_SERVICE_ROLE_KEY"
SUPABASE_SERVICE_KEY="YOUR_SECRET_OR_SERVICE_ROLE_KEY"
NUXT_PUBLIC_APP_URL="http://localhost:3000"
```

> **Finding your keys in Supabase:**
> Go to **Project Settings → API Keys**:
> - Use the **Publishable (`sb_publishable_...`)** or legacy **`anon`** key for `NUXT_PUBLIC_SUPABASE_KEY`.
> - Use the **Secret (`sb_secret_...`)** or legacy **`service_role`** key for `SUPABASE_SECRET_KEY` and `SUPABASE_SERVICE_KEY`.

### 4. Setup or Upgrade the Database
- **Fresh Install:** Open **Supabase Dashboard → SQL Editor**, paste `supabase/schema.sql`, and click **Run**.
- **Upgrading from v1.0.0:** Run `supabase/migration_v1_0_1.sql` in **SQL Editor** (preserves all existing sessions, wallets, and settings while adding `payment_gateways`).

### 5. Create Operator Credentials
1. Open **Supabase Dashboard → Authentication → Users**.
2. Click **Add user → Create new user**.
3. Enter your **Email** and **Password**, and ensure **Auto Confirm User** is **ON**.
4. Click **Create user**. The database trigger automatically creates your `merchants`, `gateway_settings`, and 5 default gateways (`bkash`, `nagad`, `rocket`, `mcash`, `cellfin`).

### 6. Start Development or Build for Production
```bash
# Development
npx nuxi prepare
npm run dev

# Production Build
npm run build
node .output/server/index.mjs
```

---

## Merchant Panel Operating Manual

Sign in at **`/login`** to access **`/dashboard`**:

| Section | Route | Purpose |
| :--- | :--- | :--- |
| **01. Overview** | `/dashboard` | Live BDT revenue, today's volume, active pending invoices, provider split, and Realtime feed. |
| **02. Gateways & Icons** | `/dashboard/gateways` | Enable/disable gateways, pick icons from `/app/assets/gwIcon/` (or custom URL), configure per-gateway fees, EN/BN instructions, allowed SMS senders, Named-Group regexes, and test SMS parsing live. |
| **03. Wallets & SMS App** | `/dashboard/wallets` | Add/pause/delete receiving numbers (`personal`, `agent`, `merchant`) for any configured gateway and copy Android MacroDroid webhook URLs. |
| **04. Payment Links** | `/dashboard/links` | Create shareable `/gateways/[id]` or locked `/pay/[id]` links and QR codes without coding. |
| **05. Transactions & Logs** | `/dashboard/transactions` | Filter sessions, manually **Approve** or **Cancel** orders, and inspect raw SMS audit logs. |
| **06. SMS Simulator** | `/dashboard/simulator` | Test bKash, Nagad, Rocket, mCash, CellFin, custom gateways, or spoof attacks directly in browser. |
| **07. API & Webhooks** | `/dashboard/developers` | Generate/revoke `sk_live_...` keys, copy JS/PHP/cURL integration code, read transaction docs, and view webhook delivery logs. |
| **08. Backend Settings** | `/dashboard/settings` | Manage global branding, maintenance mode, expiry, global `pass_fee_to_customer` toggle, strict sender check, amount tolerance, and webhook secrets. |

---

## Android SMS Automation Setup (MacroDroid)

Use **MacroDroid** (or **SMS Forwarder**) on the Android phone holding your receiving SIMs:

1. Install **MacroDroid** from Google Play Store.
2. Create a new Macro:
   - **Trigger:** `SMS Received` $\rightarrow$ copy the dynamic sender list from **Dashboard → Wallets & SMS App** (e.g., `bKash, 16247, NAGAD, 16167, 16216, Rocket, DBBL, mCash, CellFin, IBBL, 16259`).
   - **Action:** `HTTP Request`
     - **Method:** `POST`
     - **URL:** Copy your **Global Master Webhook URL** (or per-wallet URL) from **Dashboard → Wallets & SMS App**:
       ```text
       https://yourdomain.com/api/v1/webhooks/sms?token=YOUR_DEVICE_OR_GLOBAL_TOKEN
       ```
     - **Content Type:** `application/json`
     - **Request Body (MacroDroid):**
       ```json
       {
         "sender": "[sms_number]",
         "message": "[sms_message]"
       }
       ```
3. **Important Android Reliability Tip:** Disable **Battery Optimization / Adaptive Battery / App Sleep** for both **MacroDroid** and your **Messages** app so Android never stops background SMS forwarding.

### Writing Custom SMS Regex Rules (`/dashboard/gateways`)
The v1.0.1 SMS compiler supports **Named Capture Groups** so fields can appear in any order:
- `(?<amount>[\d,]+(?:\.\d{1,2})?)` — Required
- `(?<trx_id>[A-Z0-9-]+)` — Required
- `(?<sender>01\d{9}|[\d*]+)` — Optional

Use the built-in **Live SMS Compiler Tester** inside `/dashboard/gateways` to test any real SMS before saving.

---

## Developer REST API & Webhook Docs

### Authentication
```text
Authorization: Bearer sk_live_YOUR_SECRET_KEY
```

### 1. Create Payment Session
`POST /api/v1/sessions`

```json
{
  "order_id": "INV-2026-101",
  "amount": 1250,
  "provider": null,
  "customer_name": "Rahim Uddin",
  "customer_phone": "01711223344",
  "success_url": "https://yourstore.com/payment-success",
  "cancel_url": "https://yourstore.com/cart",
  "callback_url": "https://yourstore.com/api/probaho-webhook"
}
```
- If `provider` is `null` or omitted, `checkout_url` points to `https://yourdomain.com/gateways/{id}`.
- If `provider` is set to a specific gateway slug (e.g., `"bkash"`, `"nagad"`, `"rocket"`, `"mcash"`, `"cellfin"`), `checkout_url` points directly to `https://yourdomain.com/pay/{id}`.

### 2. Customer Gateway Selection & Verification (Used by Frontend)
- `POST /api/v1/sessions/{id}/select-gateway` — `{ "gateway_slug": "rocket" }`
- `POST /api/v1/sessions/{id}/verify-manual` — `{ "trx_id": "DDJ2C1PAD6", "provider": "rocket" }`

### 3. Outgoing Webhook (`payment.completed`)
Signed with header `X-Probaho-Signature` (`HMAC-SHA256` hex digest of raw JSON body using `default_webhook_secret`):

```json
{
  "event": "payment.completed",
  "gateway": "Probaho Pay",
  "timestamp": "2026-12-16T12:00:00.000Z",
  "data": {
    "session_id": "b7c2d6c4-9810-4b23-b122-4f9e2f0a1234",
    "order_id": "INV-2026-101",
    "reference_code": "PRB8F3K2A",
    "status": "COMPLETED",
    "provider": "rocket",
    "base_amount": 1250,
    "fee_amount": 0,
    "amount": 1250,
    "paid_amount": 1250,
    "currency": "BDT",
    "trx_id": "SBX82910",
    "sender_phone": "01711223344",
    "paid_at": "2026-12-16T11:59:58.000Z"
  }
}
```

### 4. Verifying Webhook Signature

**JavaScript (Node.js):**
```js
import crypto from "node:crypto";

const signature = req.headers["x-probaho-signature"];
const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
const expected = crypto
  .createHmac("sha256", process.env.PROBAHO_WEBHOOK_SECRET)
  .update(rawBody)
  .digest("hex");

const isValid =
  signature &&
  Buffer.byteLength(signature) === Buffer.byteLength(expected) &&
  crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
```

**PHP:**
```php
$rawBody   = file_get_contents("php://input");
$signature = $_SERVER["HTTP_X_PROBAHO_SIGNATURE"] ?? "";
$expected  = hash_hmac("sha256", $rawBody, $webhookSecret);

if (!hash_equals($expected, $signature)) {
    http_response_code(401);
    exit("Invalid signature");
}
```

---

## WooCommerce Single-File Plugin Setup

The project includes a complete, HPOS-compatible single-file WordPress plugin: **`probaho-pay-woocommerce.php`**.

1. Compress `probaho-pay-woocommerce.php` into `probaho-pay-woocommerce.zip`.
2. In WordPress Admin: **Plugins → Add New → Upload Plugin** $\rightarrow$ upload ZIP $\rightarrow$ **Activate**.
3. Go to **WooCommerce → Settings → Payments → Probaho Pay**:
   - **Probaho Pay Gateway URL:** `https://pay.yourdomain.com`
   - **API Secret Key:** Your `sk_live_...` key from `/dashboard/developers`
   - **Webhook HMAC Secret:** Copy from `/dashboard/settings`
   - **Lock Gateway Slug (Optional):** Leave blank so customers choose on `/gateways/[id]`, or enter a specific slug (`bkash`, `nagad`, `rocket`, `mcash`, `cellfin`, etc.) to jump straight to `/pay/[id]`.

---

## Merchant Suspension Control (`is_active`)

In **Supabase Dashboard → Table Editor → `merchants`**:
- Set `is_active = false` to immediately sign out active `/dashboard` users via Realtime, block `/login`, and disable `/gateways/[id]`, `/pay/[id]`, API session creation, `TrxID` verification, and SMS webhooks.
- Set `is_active = true` to restore full operation immediately.

---

## Theme & Custom Icons

- **Strict Colors:** `#FF0000` (Red), `#FFFFFF` (White), and `#000000` (Black), configured in `app/assets/css/main.css`.
- **Adding New Gateway Icons:** Drop your `.png`, `.svg`, or `.webp` file into `app/assets/gwIcon/` (and rebuild), or paste an external image URL into **Custom Icon URL** inside **Dashboard → Gateways & Icons**.

---

## Production Deployment & Security

### VPS Deployment (PM2 + Nginx/Caddy)
```bash
npm ci
npm run build
NUXT_PUBLIC_APP_URL="https://pay.yourdomain.com" pm2 start .output/server/index.mjs --name probaho-pay
```
Put Nginx or Caddy in front with HTTPS enabled.

### Security & Compliance Notes
- Never commit `.env` or expose `SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_KEY` / `sk_live_...` in client code.
- Always confirm external store orders from the signed server-to-server webhook (`X-Probaho-Signature`), never solely from the `success_url` browser redirect.
- *(Regulatory Note for Bangladesh)*: Probaho Pay is self-hosted software where merchants receive funds directly into their own MFS/bank accounts. Do not collect or hold third-party merchant funds centrally without Bangladesh Bank PSO licensing under the Payment and Settlement Systems Act, 2024.

---

## Troubleshooting

- **Gateway missing on `/gateways/[id]`:**
  A gateway only appears on `/gateways/[id]` if it is **ENABLED** in `/dashboard/gateways` **AND** has at least **1 ACTIVE wallet** in `/dashboard/wallets`.
- **`Invalid API key` when adding wallets or saving settings:**
  Ensure `SUPABASE_SECRET_KEY` and `SUPABASE_SERVICE_KEY` in `.env` use your real Supabase **Secret (`sb_secret_...`)** or **`service_role`** key (not `anon`/publishable), then restart the server.
- **`404 Page not found: /api/v1/auth/status`:**
  Verify `server/api/v1/auth/status.get.ts` exists at `<projectRoot>/server/api/v1/auth/status.get.ts`, then run `rm -rf .nuxt && npx nuxi prepare && npm run dev`.
- **Customer submits `TrxID` and gets "Transaction ID not found yet":**
  Check `/dashboard/transactions` → **SMS Audit Logs**. If missing, check Android MacroDroid battery optimization and `?token=`. If `PARSE_FAILED`, paste that exact SMS into **Dashboard → Gateways & Icons → Live SMS Compiler Tester** and adjust the regex rule.

<p align="center">
  <a href="#"><img src="https://i.postimg.cc/xdtvQwgv/footer.jpg"/></a>
</p>
