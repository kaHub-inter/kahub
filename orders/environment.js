// In LINE test mode, fail closed unless a separate, explicitly named database is configured.
export function ordersConnection(env = process.env) {
  if (env.KAHUB_BEAM_PRODUCTION === 'true' && (env.VERCEL_ENV !== 'production' || env.KAHUB_ORDERS_MODE !== 'published' || env.KAHUB_BEAM_PLAYGROUND === 'true')) return null;
  if (env.VERCEL_ENV === 'preview' && env.KAHUB_ORDERS_MODE !== 'developing') return null;
  if (env.KAHUB_BEAM_PLAYGROUND === 'true' && (env.VERCEL_ENV === 'production' || env.KAHUB_ORDERS_MODE !== 'developing')) return null;
  if (env.KAHUB_ORDERS_MODE === 'published') return env.DATABASE_URL || null;
  if (env.KAHUB_ORDERS_MODE !== 'developing' || !env.KAHUB_TEST_DATABASE_URL) return null;
  try {
    const u = new URL(env.KAHUB_TEST_DATABASE_URL);
    if (!['postgres:', 'postgresql:'].includes(u.protocol) || u.pathname !== '/kahub_orders_test') return null;
    if (env.DATABASE_URL) {
      const prod = new URL(env.DATABASE_URL);
      if (prod.pathname === u.pathname) return null;
    }
    return env.KAHUB_TEST_DATABASE_URL;
  } catch { return null; }
}
