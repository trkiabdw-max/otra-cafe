/**
 * ============================================================================
 * OTRA (أوترا) — Supabase Realtime Client + Instant Multi-Tab Fallback Engine
 * ============================================================================
 * Automatically detects whether real SUPABASE_URL & SUPABASE_ANON_KEY are set
 * in `js/config.js`. If placeholders remain, it seamlessly runs on an
 * offline-first demo store synchronized across tabs via BroadcastChannel and
 * localStorage `storage` events — so the real-time Pager works immediately!
 */

window.OTRA_DB = (() => {
  const STORAGE_KEY_ORDERS = 'otra_demo_orders_v1';
  const STORAGE_KEY_SEQ = 'otra_demo_order_seq_v1';
  const CHANNEL_NAME = 'otra_orders_realtime';

  const cfg = window.OTRA_CONFIG || {};
  const isPlaceholder = (val) =>
    !val ||
    typeof val !== 'string' ||
    val.includes('YOUR_SUPABASE_') ||
    val.trim().length < 10;

  const hasCredentials = !isPlaceholder(cfg.SUPABASE_URL) && !isPlaceholder(cfg.SUPABASE_ANON_KEY);
  const canInitSupabase = hasCredentials && window.supabase && typeof window.supabase.createClient === 'function';

  let client = null;
  let mode = 'demo'; // 'live' | 'demo'
  let realtimeChannel = null;
  let broadcastChannel = null;
  const listeners = new Set();

  if (canInitSupabase) {
    try {
      client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      mode = 'live';
    } catch (err) {
      console.warn('Supabase initialization failed, falling back to Demo Sync Mode:', err);
      mode = 'demo';
    }
  }

  // Cross-tab BroadcastChannel for instant demo real-time updates
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
      broadcastChannel.onmessage = (event) => {
        if (event.data && event.data.type) {
          emit(event.data.type, event.data.order);
        }
      };
    } catch {
      broadcastChannel = null;
    }
  }

  // Fallback for tabs/browsers firing storage events
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY_ORDERS && e.newValue) {
      try {
        const updatedOrders = JSON.parse(e.newValue);
        emit('SYNC', updatedOrders);
      } catch {
        // Ignore malformed JSON
      }
    }
  });

  function emit(eventType, payload) {
    listeners.forEach((cb) => {
      try {
        cb(eventType, payload);
      } catch (err) {
        console.error('Realtime listener error:', err);
      }
    });
  }

  function uuid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'otra-' + Date.now() + '-' + Math.random().toString(16).slice(2, 10);
  }

  function seedDemoOrders() {
    const now = Date.now();
    const seeded = [
      {
        id: 'demo-101',
        order_number: 101,
        table_number: 4,
        order_type: 'dine_in',
        customer_name: 'سارة',
        items: [
          {
            item_id: 'm-01',
            name_ar: 'لاتيه أوترا الإسباني',
            name_en: 'OTRA Spanish Latte',
            qty: 1,
            unit_price: 28,
            options_ar: 'بارد · كبير · حليب شوفان',
            options_en: 'Iced · Large · Oat Milk',
          },
          {
            item_id: 'm-13',
            name_ar: 'كرواسون الفستق',
            name_en: 'Pistachio Croissant',
            qty: 1,
            unit_price: 21,
            options_ar: '',
            options_en: '',
          },
        ],
        total_price: 49,
        notes: 'ثلج أقل من فضلك',
        status: 'preparing',
        created_at: new Date(now - 4 * 60 * 1000).toISOString(),
        updated_at: new Date(now - 2 * 60 * 1000).toISOString(),
      },
      {
        id: 'demo-102',
        order_number: 102,
        table_number: null,
        order_type: 'takeaway',
        customer_name: 'فيصل',
        items: [
          {
            item_id: 'm-07',
            name_ar: 'V60 إثيوبيا قوجي',
            name_en: 'Ethiopian Guji V60',
            qty: 1,
            unit_price: 26,
            options_ar: 'ساخن · بدون سكر',
            options_en: 'Hot · No Sugar',
          },
        ],
        total_price: 26,
        notes: '',
        status: 'received',
        created_at: new Date(now - 90 * 1000).toISOString(),
        updated_at: new Date(now - 90 * 1000).toISOString(),
      },
      {
        id: 'demo-103',
        order_number: 103,
        table_number: 9,
        order_type: 'dine_in',
        customer_name: 'نورة',
        items: [
          {
            item_id: 'm-10',
            name_ar: 'ماتشا كيوتو الفاخرة',
            name_en: 'Kyoto Ceremonial Matcha',
            qty: 1,
            unit_price: 31,
            options_ar: 'بارد · حليب شوفان · سكر خفيف',
            options_en: 'Iced · Oat Milk · Light (50%)',
          },
        ],
        total_price: 31,
        notes: '',
        status: 'ready',
        created_at: new Date(now - 7 * 60 * 1000).toISOString(),
        updated_at: new Date(now - 30 * 1000).toISOString(),
      },
    ];
    localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(seeded));
    localStorage.setItem(STORAGE_KEY_SEQ, '103');
    return seeded;
  }

  function readDemoOrders() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_ORDERS);
      if (!raw) return seedDemoOrders();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : seedDemoOrders();
    } catch {
      return seedDemoOrders();
    }
  }

  function saveDemoOrders(orders) {
    localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(orders));
  }

  function nextDemoOrderNumber() {
    const current = parseInt(localStorage.getItem(STORAGE_KEY_SEQ) || '103', 10);
    const next = current + 1;
    localStorage.setItem(STORAGE_KEY_SEQ, String(next));
    return next;
  }

  async function fetchMenu() {
    if (mode === 'live') {
      const { data, error } = await client
        .from('menu_items')
        .select('*')
        .order('sort_order', { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map((row) => {
          const fallback = (window.OTRA_SEED_MENU || []).find((m) => m.slug === row.slug) || {};
          return {
            ...fallback,
            ...row,
            price: Number(row.price),
            calories: Number(row.calories || 0),
          };
        });
      }
      if (error) console.warn('Using local seed menu (Supabase fetch failed):', error.message);
    }
    return [...(window.OTRA_SEED_MENU || [])];
  }

  async function fetchOrders() {
    if (mode === 'live') {
      const { data, error } = await client
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(80);
      if (!error && Array.isArray(data)) {
        return data.map((o) => ({ ...o, total_price: Number(o.total_price) }));
      }
      console.warn('Supabase fetchOrders error, falling back to demo:', error?.message);
    }
    return readDemoOrders().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  async function fetchOrderByIdOrNumber(identifier) {
    if (!identifier) return null;
    const raw = String(identifier).trim().replace(/^#/, '');
    const numeric = /^\d+$/.test(raw) ? parseInt(raw, 10) : null;

    if (mode === 'live') {
      let query = client.from('orders').select('*');
      if (numeric !== null) {
        query = query.eq('order_number', numeric);
      } else {
        query = query.eq('id', raw);
      }
      const { data, error } = await query.maybeSingle();
      if (!error && data) {
        return { ...data, total_price: Number(data.total_price) };
      }
    }

    const orders = readDemoOrders();
    return (
      orders.find(
        (o) =>
          String(o.id) === raw ||
          (numeric !== null && Number(o.order_number) === numeric) ||
          String(o.order_number) === raw
      ) || null
    );
  }

  async function createOrder(payload) {
    const cleanPayload = {
      table_number: payload.table_number ? Number(payload.table_number) : null,
      order_type: payload.table_number ? 'dine_in' : payload.order_type || 'takeaway',
      customer_name: (payload.customer_name || '').trim(),
      items: payload.items || [],
      total_price: Number(payload.total_price || 0),
      notes: (payload.notes || '').trim(),
      status: 'received',
    };

    if (mode === 'live') {
      const { data, error } = await client
        .from('orders')
        .insert([cleanPayload])
        .select()
        .single();
      if (!error && data) {
        const order = { ...data, total_price: Number(data.total_price) };
        emit('INSERT', order);
        return order;
      }
      console.error('Supabase createOrder failed, storing locally:', error);
    }

    const now = new Date().toISOString();
    const order = {
      id: uuid(),
      order_number: nextDemoOrderNumber(),
      ...cleanPayload,
      created_at: now,
      updated_at: now,
    };
    const orders = readDemoOrders();
    orders.unshift(order);
    saveDemoOrders(orders);
    if (broadcastChannel) broadcastChannel.postMessage({ type: 'INSERT', order });
    emit('INSERT', order);
    return order;
  }

  async function updateOrderStatus(orderId, newStatus) {
    if (mode === 'live') {
      const { data, error } = await client
        .from('orders')
        .update({ status: newStatus })
        .eq('id', orderId)
        .select()
        .single();
      if (!error && data) {
        const order = { ...data, total_price: Number(data.total_price) };
        emit('UPDATE', order);
        return order;
      }
      console.error('Supabase updateOrderStatus failed:', error);
    }

    const orders = readDemoOrders();
    const idx = orders.findIndex((o) => String(o.id) === String(orderId));
    if (idx === -1) return null;
    orders[idx] = {
      ...orders[idx],
      status: newStatus,
      updated_at: new Date().toISOString(),
    };
    saveDemoOrders(orders);
    const updated = orders[idx];
    if (broadcastChannel) broadcastChannel.postMessage({ type: 'UPDATE', order: updated });
    emit('UPDATE', updated);
    return updated;
  }

  /**
   * Manual re-alert trigger so Barista can ping a ready customer's pager again
   */
  async function sendReAlert(order) {
    if (!order) return;
    if (broadcastChannel) {
      broadcastChannel.postMessage({ type: 'RE_ALERT', order });
    }
    emit('RE_ALERT', order);
    if (mode === 'live') {
      // Touch updated_at on Supabase to broadcast real-time UPDATE
      await client
        .from('orders')
        .update({ status: 'ready', updated_at: new Date().toISOString() })
        .eq('id', order.id);
    }
  }

  function subscribeOrders(callback) {
    listeners.add(callback);

    if (mode === 'live' && !realtimeChannel) {
      realtimeChannel = client
        .channel('otra-orders-live')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'orders' },
          (payload) => {
            if (payload.new) {
              emit('INSERT', { ...payload.new, total_price: Number(payload.new.total_price) });
            }
          }
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'orders' },
          (payload) => {
            if (payload.new) {
              emit('UPDATE', { ...payload.new, total_price: Number(payload.new.total_price) });
            }
          }
        )
        .subscribe((status) => {
          console.info('[OTRA Realtime] Subscription status:', status);
        });
    }

    return () => {
      listeners.delete(callback);
    };
  }

  return {
    getMode: () => mode,
    isLive: () => mode === 'live',
    fetchMenu,
    fetchOrders,
    fetchOrderByIdOrNumber,
    createOrder,
    updateOrderStatus,
    sendReAlert,
    subscribeOrders,
  };
})();
