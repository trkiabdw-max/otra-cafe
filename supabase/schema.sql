-- ============================================================================
-- OTRA (أوترا) — Specialty Coffee Digital Menu & Live Pager Schema
-- Run this complete script in your Supabase SQL Editor:
-- https://supabase.com/dashboard -> Project -> SQL Editor -> New Query
-- ============================================================================

-- 1. Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Menu Items Table
CREATE TABLE IF NOT EXISTS public.menu_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug            TEXT UNIQUE,
    name_ar         TEXT NOT NULL,
    name_en         TEXT NOT NULL,
    description_ar  TEXT DEFAULT '',
    description_en  TEXT DEFAULT '',
    category        TEXT NOT NULL CHECK (category IN (
                        'signature',
                        'espresso',
                        'filter',
                        'cold_matcha',
                        'bakery'
                    )),
    price           NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    calories        INTEGER DEFAULT 0 CHECK (calories >= 0),
    prep_time_min   INTEGER DEFAULT 4 CHECK (prep_time_min >= 1),
    image_url       TEXT DEFAULT '',
    badge_ar        TEXT,
    badge_en        TEXT,
    customizable    BOOLEAN NOT NULL DEFAULT true,
    is_available    BOOLEAN NOT NULL DEFAULT true,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Order Number Sequence (starts at 101 for clean #101, #102 badges)
CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START WITH 101 INCREMENT BY 1;

-- 4. Orders Table (Real-Time Digital Pager Core)
CREATE TABLE IF NOT EXISTS public.orders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number    INTEGER UNIQUE NOT NULL DEFAULT nextval('public.order_number_seq'),
    table_number    INTEGER, -- Nullable for takeaway/counter pager orders
    order_type      TEXT NOT NULL DEFAULT 'dine_in' CHECK (order_type IN ('dine_in', 'takeaway')),
    customer_name   TEXT DEFAULT '',
    items           JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_price     NUMERIC(10, 2) NOT NULL CHECK (total_price >= 0),
    notes           TEXT DEFAULT '',
    status          TEXT NOT NULL DEFAULT 'received' CHECK (status IN (
                        'received',
                        'preparing',
                        'ready',
                        'completed'
                    )),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-update updated_at on row modification
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Helpful Indexes for Fast KDS & Pager Lookups
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON public.menu_items(category, sort_order);
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON public.orders(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON public.orders(order_number);

-- ============================================================================
-- 5. Enable Supabase Realtime on `orders` (and optionally `menu_items`)
-- ============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'menu_items'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.menu_items;
    END IF;
END $$;

-- Full replica identity ensures complete row payloads arrive on UPDATE events
ALTER TABLE public.orders REPLICA IDENTITY FULL;

-- ============================================================================
-- 6. Row Level Security (RLS) Policies
-- Demo/Cafe-ready open policies for Menu reading + Guest Order creation/tracking.
-- For strict production barista routes, restrict UPDATE/DELETE to authenticated staff.
-- ============================================================================
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Public read access to menu items
DROP POLICY IF EXISTS "Public can view menu items" ON public.menu_items;
CREATE POLICY "Public can view menu items"
    ON public.menu_items FOR SELECT
    USING (true);

-- Orders policies (public guest flow + barista queue)
DROP POLICY IF EXISTS "Public can create orders" ON public.orders;
CREATE POLICY "Public can create orders"
    ON public.orders FOR INSERT
    WITH CHECK (true);

DROP POLICY IF EXISTS "Public can read orders" ON public.orders;
CREATE POLICY "Public can read orders"
    ON public.orders FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Barista can update order status" ON public.orders;
CREATE POLICY "Barista can update order status"
    ON public.orders FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- ============================================================================
-- 7. Seed Initial Specialty Coffee Menu (Optional — matches js/data.js)
-- ============================================================================
INSERT INTO public.menu_items
    (slug, name_ar, name_en, description_ar, description_en, category, price, calories, prep_time_min, image_url, badge_ar, badge_en, customizable, is_available, sort_order)
VALUES
    ('otra-spanish-latte', 'لاتيه أوترا الإسباني', 'OTRA Spanish Latte',
     'توقيع أوترا الخاص؛ دبل شوت إسبريسو متوازن مع حليب مكثف مكرمل وحليب مخملي بارد أو ساخن.',
     'Our house signature: balanced double espresso swirled with caramelized condensed milk and velvety milk.',
     'signature', 24.00, 220, 4, './assets/images/spanish-latte.jpg', 'الأكثر طلباً', 'Signature', true, true, 1),
    ('copper-rose-cortado', 'كورتادو كوبر روز', 'Copper Rose Cortado',
     'كورتادو ناعم بلمسة خفيفة من ماء الورد الدمشقي والهيل المحمص في كوب دافئ.',
     'Silky cortado layered with subtle Damascus rose essence and toasted cardamom aroma.',
     'signature', 21.00, 125, 3, './assets/images/flat-white.jpg', 'جديد', 'New', true, true, 2),
    ('smoked-cardamom-latte', 'لاتيه الهيل المدخن', 'Smoked Cardamom Latte',
     'إسبريسو مختص ممتزج بشراب الهيل العربي المدخن منزلياً ورشة قرفة دافئة.',
     'Specialty espresso infused with house-smoked Arabic cardamom syrup and warm spice.',
     'signature', 25.00, 195, 4, './assets/images/spanish-latte.jpg', 'خاص بأوترا', 'House Special', true, true, 3),
    ('flat-white', 'فلات وايت', 'Flat White',
     'دبل ريستريتو غني مع مايكروفوم حريري لامع لإبراز إيحاءات الشوكولاتة الداكنة والبندق.',
     'Rich double ristretto crowned with glossy microfoam highlighting dark cocoa and hazelnut notes.',
     'espresso', 19.00, 130, 3, './assets/images/flat-white.jpg', NULL, NULL, true, true, 4),
    ('veloce-espresso', 'إسبريسو أوترا', 'OTRA Espresso',
     'استخلاص مزدوج من محصول أوترا الموسمي، بقوام ممتلئ وحلاوة طبيعية ونهاية كراميل.',
     'Double extraction from our seasonal roast with syrupy body, balanced acidity, and caramel finish.',
     'espresso', 14.00, 5, 2, './assets/images/cortado-espresso.jpg', NULL, NULL, true, true, 5),
    ('cappuccino', 'كابتشينو', 'Cappuccino',
     'توازن كلاسيكي بين الإسبريسو المركز، الحليب المبخر، وطبقة رغوة كثيفة وناعمة.',
     'Classic harmony of intense espresso, steamed milk, and a dense velvety layer of foam.',
     'espresso', 18.00, 140, 3, './assets/images/flat-white.jpg', NULL, NULL, true, true, 6),
    ('ethiopian-guji-v60', 'V60 إثيوبيا قوجي', 'Ethiopian Guji V60',
     'تقطير يدوي صافٍ بإيحاءات الياسمين، الخوخ الأبيض، وحمضية برجموت مشرقة.',
     'Clean hand-poured filter revealing jasmine blossom, white peach, and sparkling bergamot notes.',
     'filter', 26.00, 4, 5, './assets/images/v60-pourover.jpg', 'موسمي', 'Seasonal', false, true, 7),
    ('colombian-pink-bourbon', 'V60 كولومبيا بينك بوربون', 'Colombian Pink Bourbon',
     'محصول نادر بمعالجة لاهوائية يقدم إيحاءات التوت الأحمر، الكركديه، والشوكولاتة الحليبية.',
     'Rare anaerobic lot delivering wild strawberry, hibiscus, and silky milk chocolate sweetness.',
     'filter', 29.00, 4, 5, './assets/images/v60-pourover.jpg', 'إصدار محدود', 'Limited', false, true, 8),
    ('yemeni-haraz-chemex', 'كيمكس حراز اليمني', 'Yemeni Haraz Chemex',
     'قهوة جبلية عميقة ومخملية بإيحاءات الكاكاو الداكن، التين المجفف، والتوابل الدافئة.',
     'Velvety highland brew with deep notes of dark cacao, dried fig, and warm baking spices.',
     'filter', 32.00, 5, 6, './assets/images/v60-pourover.jpg', NULL, NULL, false, true, 9),
    ('kyoto-ceremonial-matcha', 'ماتشا كيوتو الفاخرة', 'Kyoto Ceremonial Matcha',
     'ماتشا يابانية فاخرة من الدرجة الاحتفالية مخفوقة يدوياً فوق حليب الشوفان والثلج النقي.',
     'First-harvest ceremonial Uji matcha hand-whisked over silky oat milk and crystal ice.',
     'cold_matcha', 27.00, 145, 4, './assets/images/matcha-latte.jpg', 'الأعلى تقييماً', 'Fan Favorite', true, true, 10),
    ('slow-drip-cold-brew', 'كولد برو تقطير بطيء', 'Slow-Drip Cold Brew',
     'منقوعة لمدة 18 ساعة على البارد لقوام ناعم جداً ومنخفض الحموضة بإيحاءات الكاكاو.',
     'Steeped cold for 18 hours for ultra-smooth texture, low acidity, and bittersweet cocoa depth.',
     'cold_matcha', 22.00, 10, 2, './assets/images/cold-brew.jpg', NULL, NULL, true, true, 11),
    ('salted-vanilla-cold-foam', 'كولد برو فوم الفانيليا', 'Salted Vanilla Cold Foam',
     'كولد برو أوترا المغطى برغوة الفانيليا المملحة الكريمية لمذاق بارد ومنعش ومتوازن.',
     'Our signature cold brew crowned with cloud-like salted Madagascar vanilla sweet cream foam.',
     'cold_matcha', 25.00, 165, 3, './assets/images/cold-brew.jpg', 'موصى به', 'Barista Pick', true, true, 12),
    ('pistachio-croissant', 'كرواسون الفستق', 'Pistachio Croissant',
     'كرواسون فرنسي مورق بالزبدة محشو بكريمة الفستق المحمص ومغطى باللوز والفستق المجروش.',
     'Flaky laminated butter croissant filled with roasted pistachio praline cream and crushed nuts.',
     'bakery', 21.00, 410, 2, './assets/images/pistachio-croissant.jpg', 'طازج يومياً', 'Baked Fresh', false, true, 13),
    ('roasted-pistachio-brioche', 'بريوش الفستق المحمص', 'Roasted Pistachio Brioche',
     'عجينة بريوش هشة محشوة ببرالين الفستق الإيراني الفاخر ورشة سكر ناعم دافئ.',
     'Pillowy golden brioche generously filled with roasted pistachio praline and light sugar glaze.',
     'bakery', 24.00, 390, 2, './assets/images/pistachio-croissant.jpg', 'الأكثر طلباً', 'Bestseller', false, true, 14),
    ('cardamom-morning-bun', 'لفة الهيل الصباحية', 'Cardamom Morning Bun',
     'عجينة بريوش دافئة ملفوفة بالسكر البني والهيل الطازج، مثالية مع فنجان القهوة المقطرة.',
     'Warm Swedish-inspired brioche twist laced with freshly ground cardamom and caramelized sugar.',
     'bakery', 17.00, 320, 2, './assets/images/pistachio-croissant.jpg', NULL, NULL, false, true, 15)
ON CONFLICT (slug) DO NOTHING;
