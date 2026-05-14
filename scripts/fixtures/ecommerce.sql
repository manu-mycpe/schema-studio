-- Schema Studio · canonical demo schema (e-commerce, denormalized on purpose).
-- Used by tests + the "Open demo project" button.

CREATE TABLE users (
  id           uuid PRIMARY KEY,
  email        varchar(255) NOT NULL,
  name         text,
  phone        text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX users_email_idx ON users (email);

CREATE TABLE products (
  id           uuid PRIMARY KEY,
  sku          varchar(64) NOT NULL,
  name         text NOT NULL,
  description  text,
  price_cents  integer NOT NULL,
  category     text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX products_sku_idx ON products (sku);

CREATE TABLE orders (
  id                 uuid PRIMARY KEY,
  user_id            uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  -- denormalized customer columns (3NF violation: depend on user_id, not id)
  customer_email     varchar(255) NOT NULL,
  customer_name      text,
  customer_phone     text,
  customer_address   text,
  total_cents        integer NOT NULL,
  status             text NOT NULL DEFAULT 'pending',
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
  id              uuid PRIMARY KEY,
  order_id        uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id      uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  -- denormalized product name (3NF violation)
  product_name    text NOT NULL,
  product_sku     varchar(64) NOT NULL,
  unit_price_cents integer NOT NULL,
  quantity        integer NOT NULL CHECK (quantity > 0)
);

-- An orphan table — no FKs in or out (linter rule: LINT-ORPHAN-01)
CREATE TABLE audit_log (
  id          uuid PRIMARY KEY,
  message     text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

-- A table missing a primary key (linter rule: LINT-NO-PK-01)
CREATE TABLE feature_flags (
  name        text NOT NULL,
  enabled     boolean NOT NULL DEFAULT false,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
