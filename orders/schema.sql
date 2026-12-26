BEGIN;
CREATE TABLE IF NOT EXISTS kahub_mini_orders (
 id text PRIMARY KEY CHECK (id ~ '^KH-[A-F0-9]{20}$'),
 account_key text NOT NULL CHECK (account_key ~ '^[a-f0-9]{64}$'),
 app text NOT NULL CHECK (app IN ('certificates','practice','health','money','contacts','myfont','english','live')),
 amount_sat integer NOT NULL DEFAULT 2900 CHECK (amount_sat IN (900,2900)),
 status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED')),
 bank_ref text UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(),
 approved_at timestamptz,
 opened_at timestamptz,
 UNIQUE(account_key,app),
 CHECK ((status='APPROVED') = (bank_ref IS NOT NULL AND approved_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS kahub_mini_pending ON kahub_mini_orders (created_at DESC) WHERE status='PENDING';
ALTER TABLE kahub_mini_orders DROP CONSTRAINT IF EXISTS kahub_mini_orders_amount_sat_check;
ALTER TABLE kahub_mini_orders ADD CONSTRAINT kahub_mini_orders_amount_sat_check CHECK (amount_sat IN (900,2900));
ALTER TABLE kahub_mini_orders ALTER COLUMN amount_sat SET DEFAULT 2900;
ALTER TABLE kahub_mini_orders ADD COLUMN IF NOT EXISTS beam_link_id text UNIQUE;
ALTER TABLE kahub_mini_orders ADD COLUMN IF NOT EXISTS beam_environment text CHECK (beam_environment IN ('playground','production'));
ALTER TABLE kahub_mini_orders ADD COLUMN IF NOT EXISTS refunded_sat integer NOT NULL DEFAULT 0 CHECK (refunded_sat>=0 AND refunded_sat<=amount_sat);
CREATE TABLE IF NOT EXISTS kahub_beam_refunds (
 refund_id text PRIMARY KEY, order_id text NOT NULL REFERENCES kahub_mini_orders(id), charge_id text NOT NULL,
 amount_sat integer NOT NULL CHECK (amount_sat>0),environment text NOT NULL CHECK (environment IN ('playground','production')),created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
