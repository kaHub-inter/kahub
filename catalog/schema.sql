BEGIN;
CREATE TABLE IF NOT EXISTS kahub_sellers (
 id text PRIMARY KEY, name text NOT NULL, role text NOT NULL CHECK(role IN ('PLATFORM','CREATOR')),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACTIVE','SUSPENDED'))
);
INSERT INTO kahub_sellers(id,name,role,status) VALUES('kahub','KaHub','PLATFORM','ACTIVE') ON CONFLICT(id) DO NOTHING;
CREATE TABLE IF NOT EXISTS kahub_products (
 id text PRIMARY KEY CHECK(id ~ '^cat-[a-f0-9]{24}$'),
 seller_id text NOT NULL REFERENCES kahub_sellers(id),
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 100),
 category text NOT NULL CHECK(length(category) BETWEEN 1 AND 60),
 summary text NOT NULL CHECK(length(summary)<=500),
 price_sat integer NOT NULL CHECK(price_sat BETWEEN 0 AND 10000000),
 preview_url text NOT NULL CHECK(length(preview_url)<=2048),
 artwork_url text NOT NULL DEFAULT '' CHECK(length(artwork_url)<=2048),
 version text NOT NULL DEFAULT '1.0' CHECK(length(version)<=32),
 status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PREVIEW','HIDDEN')),
 revision integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kahub_products_public_idx ON kahub_products(status,updated_at DESC);
CREATE INDEX IF NOT EXISTS kahub_products_seller_idx ON kahub_products(seller_id,updated_at DESC);
COMMIT;
