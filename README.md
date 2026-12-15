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

**Probaho Pay** is a complete, self-hosted automated **bKash** and **Nagad** payment gateway built with **Nuxt 4**, **Tailwind CSS v4**, and **Supabase**.

Customers pay via **bKash** or **Nagad** (using wallet number or scannable QR code) on a modern hosted checkout page (`/pay/[id]`) and submit their **Transaction ID (`TrxID` / `TxnID`)** to confirm their order. Incoming payment SMS notifications on the merchant's Android phone are forwarded to Probaho Pay, validated against anti-spoofing and anti-replay rules, and matched against the submitted `TrxID`—instantly confirming the order and dispatching an HMAC-SHA256 signed webhook to your store (or WooCommerce).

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
9. [Theme & UI Customization](#theme--ui-customization)
10. [Production Deployment & Security](#production-deployment--security)
11. [Troubleshooting](#troubleshooting)

---

## Core Capabilities

- **Zero Public Registration:** Operator-only `/login` backed by Supabase Auth. New operators are provisioned exclusively in Supabase Dashboard.
- **Instant Suspension Kill-Switch (`merchants.is_active`):** Setting `is_active = false` in Supabase immediately signs out any logged-in operator via Supabase Realtime and disables `/login`, `/pay/[id]`, API session creation, `TrxID` verification, and SMS webhooks.
- **Modern TrxID-Verified Checkout (`/pay/[id]`):**
  - Clean mobile-first fintech card in strict **Red (`#FF0000`)**, **White (`#FFFFFF`)**, and **Black (`#000000`)**.
  - Segmented bKash / Nagad switcher, 1-tap number & amount copy, expandable QR code, live countdown timer, and `EN / বাংলা` instructions.
  - Customers submit their `TrxID` / `TxnID` to confirm payment against verified incoming SMS logs and receive a digital receipt with auto-redirect.
- **Maximum Backend Control from UI (`/dashboard/settings`):**
  - Configure brand name, logo, support phone, maintenance mode, session expiry, redirect delay, optional bKash/Nagad charges (default `0%`), Bangla/English instructions, allowed SMS Sender IDs, and SMS regex rules without editing code or redeploying.
- **Anti-Spoofing & Anti-Replay Engine:**
  - Blocks spoofed international/VoIP sender prefixes (`+16247`, `0016247`) and enforces official sender ID whitelists (`bKash`, `16247`, `NAGAD`, `16167`).
  - Database-level `UNIQUE` index on `sms_logs.parsed_trx_id` prevents any `TrxID` from being claimed twice.
- **Built-In SMS Simulator (`/dashboard/simulator`):** Test bKash, Nagad, and spoof-protection flows directly from the Merchant Panel without a physical SIM.
- **WooCommerce Ready:** Drop-in single-file PHP plugin (`probaho-pay-woocommerce.php`) with HPOS compatibility and automatic webhook order completion.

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
│   ├── assets/css/main.css                    # Strict Red/White/Black @theme tokens & button utilities
│   ├── layouts/dashboard.vue                  # Merchant Panel sidebar & Realtime is_active guard
│   └── pages/
│       ├── index.vue                          # Public landing page
│       ├── login.vue                          # Operator-only login (enforces is_active)
│       ├── confirm.vue                        # Auth callback handler
│       ├── pay/[id].vue                       # Modern hosted checkout (TrxID submit + QR + receipt)
│       └── dashboard/
│           ├── index.vue                      # Live KPI overview & transaction feed
│           ├── wallets.vue                    # bKash/Nagad wallets & Android forwarder setup
│           ├── links.vue                      # No-code payment link & QR generator
│           ├── transactions.vue               # Sessions, manual Approve/Cancel & SMS audit logs
│           ├── simulator.vue                  # Built-in SMS simulator for testing
│           ├── developers.vue                 # JS / PHP / cURL snippets, transaction docs, API keys & webhook logs
│           └── settings.vue                   # Dynamic backend configuration engine
├── server/
│   ├── utils/
│   │   ├── auth.ts                            # Operator auth, API key auth & assertMerchantActive
│   │   ├── smsParser.ts                       # Dynamic regex & anti-spoof SMS parser
│   │   ├── sessionMatcher.ts                  # SMS verification, TrxID replay guard & UNMATCHED log storage
│   │   └── webhook.ts                         # HMAC-SHA256 webhook dispatcher & logger
│   └── api/v1/
│       ├── auth/status.get.ts                 # Authenticated merchant is_active status check
│       ├── sessions/
│       │   ├── index.get.ts                   # List sessions & lazy-expire stale pending invoices
│       │   ├── index.post.ts                  # Create checkout session (API key or dashboard)
│       │   ├── [id].get.ts                    # Public checkout state (sanitized)
│       │   ├── [id]/verify-manual.post.ts     # Customer TrxID verification & webhook trigger
│       │   └── [id]/override.post.ts          # Merchant manual Approve / Cancel
│       ├── webhooks/sms.post.ts               # Android SMS ingestion webhook
│       ├── simulator/sms.post.ts              # Authenticated browser SMS simulator
│       ├── wallets/                           # Wallet CRUD endpoints
│       ├── keys/                              # API key CRUD endpoints
│       ├── logs/                              # SMS & Webhook log endpoints
│       └── settings.{get,put}.ts              # Read/update gateway_settings
├── shared/types/probaho.ts                    # Shared TypeScript definitions
├── supabase/schema.sql                        # Single-file PostgreSQL schema, RLS & Realtime
├── probaho-pay-woocommerce.php                # Optional single-file WooCommerce payment plugin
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
> - Ensure `nuxt.config.ts` includes `secretKey: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY` inside `supabase: { ... }`.

### 4. Initialize Database (Single File)
1. Open **Supabase Dashboard → SQL Editor**.
2. Paste the entire contents of `supabase/schema.sql` and click **Run**.

This creates all 7 tables, row-level security (RLS) policies, auto-provisioning triggers, and Realtime publications (`payment_sessions` and `merchants`).

### 5. Create Operator Credentials
1. Open **Supabase Dashboard → Authentication → Users**.
2. Click **Add user → Create new user**.
3. Enter your **Email** and **Password**.
4. Make sure **Auto Confirm User** is toggled **ON**.
5. Click **Create user**. The trigger automatically initializes your `merchants` and `gateway_settings` rows.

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
| **01. Overview** | `/dashboard` | Live revenue (BDT), today's volume, active pending invoices, bKash/Nagad split, and Realtime transaction feed. |
| **02. Wallets & SMS App** | `/dashboard/wallets` | Add/pause/delete bKash & Nagad receiving numbers (`personal`, `agent`, `merchant`), optional QR payloads, and copy Android webhook URLs. |
| **03. Payment Links** | `/dashboard/links` | Generate shareable `/pay/[id]` checkout links & QR codes for WhatsApp, Facebook, or manual invoicing. |
| **04. Transactions & Logs** | `/dashboard/transactions` | Filter sessions by status, manually **Approve** or **Cancel** orders, and inspect raw SMS audit logs (`MATCHED`, `UNMATCHED`, `SPOOF_BLOCKED`, `PARSE_FAILED`). |
| **05. SMS Simulator** | `/dashboard/simulator` | Simulate valid bKash/Nagad SMS or spoofed sender (`+16247`) tests directly in your browser. |
| **06. API & Webhooks** | `/dashboard/developers` | Generate/revoke `sk_live_...` API keys, copy JS/PHP/cURL integration code, read transaction docs, and inspect webhook delivery logs. |
| **07. Backend Settings** | `/dashboard/settings` | Live-edit branding, maintenance mode, expiry, optional fee %, EN/BN instructions, allowed senders, regex patterns, and secrets. |

---

## Android SMS Automation Setup (MacroDroid)

No custom Android APK is required. Use **MacroDroid** (or **SMS Forwarder**) on the Android phone holding your bKash/Nagad SIM:

1. Install **MacroDroid** from Google Play Store.
2. Create a new Macro:
   - **Trigger:** `SMS Received` $\rightarrow$ Select `Any` or enter sender filter: `bKash, 16247, NAGAD, 16167`.
   - **Action:** `HTTP Request`
     - **Method:** `POST`
     - **URL:** Copy your **Global Master Webhook URL** (or per-wallet URL) from **Dashboard → Wallets & SMS App**:
       ```text
       https://yourdomain.com/api/v1/webhooks/sms?token=YOUR_DEVICE_OR_GLOBAL_TOKEN
       ```
     - **Content Type:** `application/json`
     - **Request Body:**
       ```json
       {
         "sender": "[sms_number]",
         "message": "[sms_message]"
       }
       ```
3. **Critical Reliability Settings on Android:**
   - Disable **Battery Optimization / Adaptive Battery / App Sleep** for both **MacroDroid** and your **Messages** app so Android never pauses background forwarding.
   - Keep Wi-Fi or mobile data always active.

### Testing End-to-End Without a Real SIM
1. Add at least one bKash/Nagad wallet in `/dashboard/wallets`.
2. Create a Payment Link in `/dashboard/links` and open `/pay/[id]` in a new tab.
3. Open `/dashboard/simulator`, send a simulated bKash or Nagad SMS, and copy the generated `TrxID` from the response.
4. Paste that `TrxID` into `/pay/[id]` and click **Verify & Confirm Payment**—the checkout confirms and fires any configured webhook immediately.

---

## Developer REST API & Webhook Docs

### Authentication
Pass your secret key (generated in `/dashboard/developers`) in the `Authorization` header:
```text
Authorization: Bearer sk_live_YOUR_SECRET_KEY
```

### 1. Create Payment Session
`POST /api/v1/sessions`

**Request Body:**
```json
{
  "order_id": "INV-2026-101",
  "amount": 1250,
  "provider": "bkash",
  "customer_name": "Rahim Uddin",
  "customer_phone": "01711223344",
  "success_url": "https://yourstore.com/payment-success",
  "cancel_url": "https://yourstore.com/cart",
  "callback_url": "https://yourstore.com/api/probaho-webhook"
}
```
- `provider` is optional (`"bkash"`, `"nagad"`, or `null` so customer chooses on checkout).
- `callback_url` overrides the default webhook URL configured in Backend Settings.

**Response (`200 OK`):**
```json
{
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
    "expires_at": "2026-12-15T14:30:00.000Z"
  },
  "checkout_url": "https://yourdomain.com/pay/b7c2d6c4-9810-4b23-b122-4f9e2f0a1234"
}
```
Redirect the customer to `checkout_url`.

### 2. Customer TrxID Verification Endpoint (Used by `/pay/[id]`)
`POST /api/v1/sessions/{id}/verify-manual`
```json
{
  "trx_id": "DDJ2C1PAD6",
  "provider": "bkash"
}
```

### 3. Outgoing Webhook (`payment.completed`)
When verified, Probaho Pay sends a `POST` request to `callback_url` (or `default_webhook_url`) with:
- Header `X-Probaho-Event: payment.completed`
- Header `X-Probaho-Signature`: hex `HMAC-SHA256` of the raw JSON body signed with `default_webhook_secret`

**Webhook JSON Payload:**
```json
{
  "event": "payment.completed",
  "gateway": "Probaho Pay",
  "timestamp": "2026-12-15T14:18:44.512Z",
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
    "paid_at": "2026-12-15T14:18:44.100Z"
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

### 5. Session Status Reference
| Status | Meaning |
| :--- | :--- |
| `PENDING` | Active checkout awaiting customer payment and `TrxID` submission. |
| `COMPLETED` | Verified against incoming SMS & paid in full. Safe to fulfill order. |
| `MISMATCH` | Flagged for amount discrepancy. |
| `EXPIRED` | Session passed `expires_at` without verification. |
| `CANCELLED` | Manually cancelled by operator in `/dashboard/transactions`. |

---

## WooCommerce Single-File Plugin Setup

The project includes a complete, HPOS-compatible single-file WordPress plugin: **`probaho-pay-woocommerce.php`**.

1. Compress `probaho-pay-woocommerce.php` into `probaho-pay-woocommerce.zip`.
2. In WordPress Admin, go to **Plugins → Add New → Upload Plugin**, upload the ZIP, and click **Activate**.
3. Go to **WooCommerce → Settings → Payments → Probaho Pay** and configure:
   - **Enable Probaho Pay:** Checked
   - **Probaho Pay Gateway URL:** `https://pay.yourdomain.com` (no trailing slash)
   - **API Secret Key:** Your `sk_live_...` key from `/dashboard/developers`
   - **Webhook HMAC Secret:** Copy `default_webhook_secret` from `/dashboard/settings`
   - **Allowed Payment Method:** Customer Chooses, bKash Only, or Nagad Only
4. Save changes. WooCommerce automatically sends `?wc-api=probaho_pay_webhook` as `callback_url` and marks orders paid with `TrxID` order notes upon webhook delivery.

---

## Merchant Suspension Control (`is_active`)

Every operator row in `public.merchants` includes an `is_active` boolean (`true` by default).

- **Suspend (`is_active = false` in Supabase Table Editor):**
  - Any open `/dashboard` session detects the change via Supabase Realtime (and polling fallback) and signs the operator out to `/login?suspended=1`.
  - Attempting to log in at `/login` is blocked.
  - All `/pay/[id]` checkouts display *"Payment Service Unavailable"*.
  - `POST /api/v1/sessions`, `POST /api/v1/sessions/[id]/verify-manual`, and `POST /api/v1/webhooks/sms` return `403`.
- **Reactivate (`is_active = true`):**
  - Full access and payment processing resume immediately.

---

## Theme & UI Customization

Probaho Pay uses a strict **Red (`#FF0000`)**, **White (`#FFFFFF`)**, and **Black (`#000000`)** palette:
- Global `@theme` color variables and `.btn-red` / `.btn-black` / `.btn-outline-red` utilities live in `app/assets/css/main.css`.
- The public checkout card is in `app/pages/pay/[id].vue`.

---

## Production Deployment & Security

### Deployment Options
- **VPS (Ubuntu + PM2 + Nginx/Caddy):**
  ```bash
  npm ci
  npm run build
  NUXT_PUBLIC_APP_URL="https://pay.yourdomain.com" pm2 start .output/server/index.mjs --name probaho-pay
  ```
  Proxy port `3000` behind Nginx or Caddy with HTTPS enabled (required for Android webhooks & secure cookies).
- **Vercel / Node Hosting:** Set all `.env` variables in your host dashboard with `NUXT_PUBLIC_APP_URL` set to your live HTTPS domain.

### Pre-Launch Security Checklist
- Never commit `.env` or expose `SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_KEY` / `sk_live_...` in client code.
- Always use HTTPS in production so `X-Probaho-Signature`, `device_token`, and API secret keys are encrypted in transit.
- Keep `strict_sender_check` enabled in `/dashboard/settings` to block `+16247` / `0016247` spoofed SMS senders.
- Store owners should always confirm orders from the signed server-to-server webhook—never solely from the browser `success_url` redirect.
- *(Regulatory Note for Bangladesh)*: Probaho Pay is self-hosted software where merchants receive funds directly into their own bKash/Nagad accounts. Do not collect or hold third-party merchant funds on a centralized account without appropriate Bangladesh Bank PSO licensing under the Payment and Settlement Systems Act, 2024.

---

## Troubleshooting

- **`Invalid API key` when adding wallets or saving settings:**
  Ensure `SUPABASE_SECRET_KEY` and `SUPABASE_SERVICE_KEY` in `.env` contain your real **Secret (`sb_secret_...`)** or **`service_role`** key (not the `anon`/publishable key), then restart the server (`Ctrl+C` $\rightarrow$ `npm run dev`).
- **`404 Page not found: /api/v1/auth/status`:**
  Confirm `server/api/v1/auth/status.get.ts` exists at `<projectRoot>/server/api/v1/auth/status.get.ts` (not inside `app/`), then run:
  ```bash
  rm -rf .nuxt && npx nuxi prepare && npm run dev
  ```
- **Customer submits `TrxID` and gets "Transaction ID not found yet":**
  1. Check `/dashboard/transactions` → **SMS Audit Logs** to see if the SMS arrived.
  2. If missing, verify Android MacroDroid battery optimization is disabled and the webhook `?token=` matches your wallet `device_token` or global `sms_global_secret`.
  3. If logged as `PARSE_FAILED`, compare the raw SMS text against your regex in **Dashboard → Backend Settings** and adjust the pattern.
- **Customer gets "Amount mismatch":**
  Ensure the customer sent the exact payable amount (including any configured charge % if enabled), or adjust `Amount Tolerance` in **Dashboard → Backend Settings**.
```

<p align="center">
  <a href="#"><img src="https://i.postimg.cc/xdtvQwgv/footer.jpg"/></a>
</p>
