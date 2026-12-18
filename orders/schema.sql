BEGIN;
CREATE TABLE IF NOT EXISTS kahub_mini_orders (
 id text PRIMARY KEY CHECK (id ~ '^KH-[A-F0-9]{20}$'),
 account_key text NOT NULL CHECK (account_key ~ '^[a-f0-9]{64}$'),
 app text NOT NULL CHECK (app IN ('certificates','practice','health','money','contacts','myfont','english','live')),
 amount_sat integer NOT NULL DEFAULT 900 CHECK (amount_sat=900),
 status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED')),
 bank_ref text UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(),
 approved_at timestamptz,
 opened_at timestamptz,
 UNIQUE(account_key,app),
 CHECK ((status='APPROVED') = (bank_ref IS NOT NULL AND approved_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS kahub_mini_pending ON kahub_mini_orders (created_at DESC) WHERE status='PENDING';
-- Additive migration: safe on existing orders; apply before enabling the new flow.
ALTER TABLE kahub_mini_orders ADD COLUMN IF NOT EXISTS slip_cipher text;
ALTER TABLE kahub_mini_orders ADD COLUMN IF NOT EXISTS slip_hash text;
ALTER TABLE kahub_mini_orders ADD COLUMN IF NOT EXISTS slip_received_at timestamptz;
COMMIT;

