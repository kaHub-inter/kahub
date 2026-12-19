// In LINE test mode, fail closed unless a separate, explicitly named database is configured.
export function ordersConnection(env = process.env) {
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

// Only an explicitly identified Vercel preview may use a non-production origin.
export function orderOrigin(env = process.env) {
  if (env.KAHUB_ORDERS_MODE === 'developing' && env.VERCEL_ENV === 'preview' && /^[a-z0-9-]+\.vercel\.app$/.test(env.VERCEL_BRANCH_URL || '')) {
    return 'https://' + env.VERCEL_BRANCH_URL;
  }
  return 'https://app.kahub.biz';
}
