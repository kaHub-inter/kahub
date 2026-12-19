BEGIN;
CREATE TABLE IF NOT EXISTS kahub_mini_orders (
 id text PRIMARY KEY CHECK (id ~ '^KH-[A-F0-9]{20}$'),
 account_key text NOT NULL CHECK (account_key ~ '^[a-f0-9]{64}$'),
 app text NOT NULL CHECK (app IN ('certificates','practice','health','money','contacts','myfont','english','live')),
 amount_sat integer NOT NULL DEFAULT 900 CHECK (amount_sat IN (900,1900)),
 status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED')),
 bank_ref text UNIQUE,
 stripe_session text UNIQUE,
 stripe_attempt integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(),
 approved_at timestamptz,
 opened_at timestamptz,
 UNIQUE(account_key,app),
 CHECK ((status='APPROVED') = (bank_ref IS NOT NULL AND approved_at IS NOT NULL))
);
ALTER TABLE kahub_mini_orders DROP CONSTRAINT IF EXISTS kahub_mini_orders_amount_sat_check;
ALTER TABLE kahub_mini_orders ADD CONSTRAINT kahub_mini_orders_amount_sat_check CHECK (amount_sat IN (900,1900));
ALTER TABLE kahub_mini_orders ADD COLUMN IF NOT EXISTS stripe_session text UNIQUE;
ALTER TABLE kahub_mini_orders ADD COLUMN IF NOT EXISTS stripe_attempt integer NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS kahub_mini_pending ON kahub_mini_orders (created_at DESC) WHERE status='PENDING';
COMMIT;
