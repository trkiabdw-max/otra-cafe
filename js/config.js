/**
 * ============================================================================
 * OTRA (أوترا) — Supabase & Store Configuration
 * ============================================================================
 *
 * HOW TO CONNECT YOUR LIVE SUPABASE PROJECT:
 * 1. Create a free project at https://supabase.com
 * 2. Open SQL Editor and paste the contents of `supabase/schema.sql` (or copy
 *    the SQL snippet below) and click "Run".
 * 3. Go to Project Settings -> API -> copy "Project URL" and "anon public key".
 * 4. Paste them below into `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
 * 5. Reload the page — the status pill will switch from "Demo Mode" to "Live".
 *
 * NOTE: While placeholders remain untouched, the app automatically runs in
 * "Live Demo Sync Mode" using localStorage + BroadcastChannel, so submitting
 * an order and updating it from the Barista tab works instantaneously!
 *
 * ----------------------------------------------------------------------------
 * QUICK SQL SCHEMA REFERENCE (full version in supabase/schema.sql):
 *
 *   CREATE TABLE public.menu_items (
 *     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 *     name_ar TEXT NOT NULL,
 *     name_en TEXT NOT NULL,
 *     description_ar TEXT,
 *     category TEXT NOT NULL,
 *     price NUMERIC(10,2) NOT NULL,
 *     calories INTEGER DEFAULT 0,
 *     image_url TEXT,
 *     is_available BOOLEAN DEFAULT true
 *   );
 *
 *   CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START WITH 101;
 *   CREATE TABLE public.orders (
 *     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 *     order_number INTEGER UNIQUE DEFAULT nextval('public.order_number_seq'),
 *     table_number INTEGER,
 *     items JSONB NOT NULL DEFAULT '[]'::jsonb,
 *     total_price NUMERIC(10,2) NOT NULL,
 *     notes TEXT DEFAULT '',
 *     status TEXT DEFAULT 'received'
 *       CHECK (status IN ('received', 'preparing', 'ready', 'completed')),
 *     created_at TIMESTAMPTZ DEFAULT NOW()
 *   );
 *
 *   ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
 *   ALTER TABLE public.orders REPLICA IDENTITY FULL;
 * ----------------------------------------------------------------------------
 */

window.OTRA_CONFIG = {
  // 👇 PASTE YOUR SUPABASE CREDENTIALS HERE
  SUPABASE_URL: 'https://eqpvdrkfvewkzvrcbavo.supabase.co/rest/v1/',
  SUPABASE_ANON_KEY: 'sb_secret_hkcZJd4XX4BVD-l6jAlHuQ_zHsdyYcw',

  // Brand & Store Metadata
  STORE_NAME_EN: 'OTRA',
  STORE_NAME_AR: 'أوترا',
  TAGLINE_AR: 'محمصة ومقهى قهوة مختصة — الرياض',
  TAGLINE_EN: 'Specialty Coffee Roasters — Riyadh',
  CURRENCY_AR: 'ر.س',
  CURRENCY_EN: 'SAR',
  DEFAULT_LANG: 'ar',
  DEFAULT_THEME: 'dark', // 'dark' | 'light'

  // Optional: Override the base URL used inside generated QR codes
  // Leave empty '' to automatically use the current window origin & path.
  PUBLIC_BASE_URL: '',

  // Barista quick access defaults
  MAX_TABLES: 20,
  PAGER_POLL_FALLBACK_MS: 8000,
};
