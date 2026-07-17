CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  uniqname TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pantry_weeks (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', -- open | closed
  cutoff_at TEXT NOT NULL,
  deliver_date TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  direction TEXT NOT NULL, -- warren_to_aa | aa_to_warren
  depart_at TEXT NOT NULL,
  seats_total INTEGER NOT NULL DEFAULT 3,
  seats_taken INTEGER NOT NULL DEFAULT 0,
  price_cents INTEGER NOT NULL DEFAULT 1500,
  status TEXT NOT NULL DEFAULT 'open', -- open | full | cancelled | completed
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL, -- tech | pantry | ride | haul
  status TEXT NOT NULL DEFAULT 'pending_payment',
  customer_id TEXT NOT NULL REFERENCES customers(id),
  trip_id TEXT REFERENCES trips(id),
  pantry_week_id TEXT REFERENCES pantry_weeks(id),
  item_subtotal_cents INTEGER NOT NULL DEFAULT 0,
  fee_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT, -- venmo | zelle | cashapp
  payment_note TEXT,
  payment_proof_key TEXT,
  payment_submitted_at TEXT,
  admin_note TEXT,
  pickup_address TEXT,
  dropoff_address TEXT,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT,
  qty INTEGER NOT NULL DEFAULT 1,
  unit_price_cents INTEGER NOT NULL DEFAULT 0,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  trip_id TEXT NOT NULL REFERENCES trips(id),
  kind TEXT NOT NULL, -- seat | haul
  seats INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  order_id TEXT,
  actor TEXT NOT NULL DEFAULT 'admin',
  action TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_code ON orders(code);
CREATE INDEX IF NOT EXISTS idx_orders_type ON orders(type);
CREATE INDEX IF NOT EXISTS idx_trips_depart ON trips(depart_at);
CREATE INDEX IF NOT EXISTS idx_pantry_status ON pantry_weeks(status);

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('venmo_handle', '@metromule'),
  ('zelle_handle', 'pay@metromule.org'),
  ('cashapp_handle', '$metromule'),
  ('venmo_qr_key', ''),
  ('zelle_qr_key', ''),
  ('cashapp_qr_key', ''),
  ('tech_fee_cents', '2000'),
  ('pantry_markup_bps', '1000'),
  ('pantry_handling_cents', '500'),
  ('haul_fee_cents', '3000'),
  ('contact_phone', ''),
  ('contact_note', 'Peer convenience between Warren and Ann Arbor. Pay as a P2P gift with your order code in the note.');
