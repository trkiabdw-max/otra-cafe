# OTRA (أوترا) — Specialty Coffee Digital Menu & Real-Time Digital Pager

A modern, bilingual (Arabic RTL / English LTR), mobile-first web application for **OTRA (أوترا)** Specialty Coffee Shop featuring a real-time **Digital Pager / Order Call System** powered by **Supabase** and QR codes.

## Features
- **Brand Identity & Aesthetic**: Custom SVG wordmark, warm dark espresso (`#14110F`), rich cream (`#F7F3EE`), matte sand (`#E6DDD3`), and copper (`#C87D55`) palette with seamless Dark/Light mode toggle.
- **Interactive Menu**: Sticky category bar (`Signature OTRA`, `Espresso Bar`, `V60 & Filter`, `Cold Brew & Matcha`, `Bakery`), search, calories, prep time, and a rich **Customization Modal** (Temperature, Size, Milk: Regular/Oat/Almond, Sugar Level, Extra Shot, Barista Notes) with dynamic SAR pricing.
- **Smart Cart**: Floating bottom bar + slide-over drawer for dine-in (table number) or takeaway orders.
- **Live Digital Pager Screen**: Auto-opens on checkout or `?order_id=X` scan, featuring an animated order badge (`OTRA #104`), 3-step live tracker (`تم استلام الطلب` → `جاري التحضير` → `طلبك جاهز للاستلام!`), shareable QR code, Web Audio API cafe chime, full-screen golden pulse overlay, and smartphone vibration (`navigator.vibrate([300, 100, 300, 100, 500])`).
- **Barista Hub (`#barista`)**: Real-time order queue with one-tap status buttons, quick counter QR order generator, and **Branded QR Code Studio** (Table Menu QR `?table=1..20` & Takeaway Pager QR `?order_id=X` with print-ready PNG download).
- **Zero-Config Demo Sync Mode**: Works immediately before connecting Supabase! Uses `BroadcastChannel` + `localStorage` so updating an order in the Barista tab rings the Customer Pager tab instantaneously.

## Quick Setup with Supabase
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**.
3. Copy your **Project URL** and **anon public key** from **Project Settings → API**.
4. Open [`js/config.js`](./js/config.js) and replace:
   ```js
   SUPABASE_URL: 'YOUR_SUPABASE_URL',
   SUPABASE_ANON_KEY: 'YOUR_SUPABASE_ANON_KEY',
   ```
5. Reload the app — the header status badge switches automatically to **Supabase Live**.

## Local Preview
```bash
cd otra-cafe
python3 -m http.server 8080
```
Open `http://localhost:8080` (or `http://localhost:8080?table=5` to test a table QR link, or `http://localhost:8080#barista` for the Barista Hub).

## Project Structure
```
otra-cafe/
├── index.html              # Semantic HTML5 shell, views, modals & overlays
├── css/styles.css          # Design system tokens, dark/light theme & animations
├── js/
│   ├── config.js           # Supabase API key placeholders & store settings
│   ├── data.js             # Bilingual menu seed, customizations & i18n dictionary
│   ├── audio.js            # Web Audio API cafe chime & haptic vibration engine
│   ├── supabase-client.js  # Supabase Realtime client + multi-tab demo sync fallback
│   ├── qr-studio.js        # QRCode.js wrapper & branded PNG card exporter
│   └── app.js              # Interactive UI controller
├── assets/images/          # Curated specialty coffee photography
└── supabase/schema.sql     # Complete PostgreSQL schema, RLS, Realtime & seed SQL
```
