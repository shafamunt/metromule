import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  audit,
  cents,
  dollarsToCents,
  error,
  getSettings,
  id,
  json,
  orderCode,
  readJson,
  setSetting,
} from "./lib/utils";
import {
  clearSessionCookie,
  requireAdmin,
  sessionCookie,
  signSession,
} from "./lib/auth";

type Bindings = Env;

const app = new Hono<{ Bindings: Bindings }>();

app.use("/api/*", cors({ origin: "*", credentials: true }));

app.get("/api/health", (c) => c.json({ ok: true, service: "metromule" }));

app.get("/api/settings/public", async (c) => {
  const s = await getSettings(c.env.DB);
  return c.json({
    venmo_handle: s.venmo_handle ?? "",
    zelle_handle: s.zelle_handle ?? "",
    cashapp_handle: s.cashapp_handle ?? "",
    venmo_qr_url: s.venmo_qr_key ? `/api/files/${s.venmo_qr_key}` : null,
    zelle_qr_url: s.zelle_qr_key ? `/api/files/${s.zelle_qr_key}` : null,
    cashapp_qr_url: s.cashapp_qr_key ? `/api/files/${s.cashapp_qr_key}` : null,
    tech_fee_cents: Number(s.tech_fee_cents ?? 2000),
    pantry_markup_bps: Number(s.pantry_markup_bps ?? 1000),
    pantry_handling_cents: Number(s.pantry_handling_cents ?? 500),
    haul_fee_cents: Number(s.haul_fee_cents ?? 3000),
    contact_phone: s.contact_phone ?? "",
    contact_note: s.contact_note ?? "",
  });
});

app.get("/api/files/*", async (c) => {
  const key = c.req.path.replace(/^\/api\/files\//, "");
  if (!key) return c.notFound();
  const result = await c.env.FILES.getWithMetadata(key, { type: "arrayBuffer" });
  if (!result.value) return c.notFound();
  const type =
    (result.metadata as { contentType?: string } | null)?.contentType ??
    "application/octet-stream";
  return new Response(result.value, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=3600",
    },
  });
});

async function upsertCustomer(
  db: D1Database,
  body: {
    name: string;
    email: string;
    phone: string;
    uniqname?: string;
  },
) {
  const existing = await db
    .prepare("SELECT id FROM customers WHERE email = ? LIMIT 1")
    .bind(body.email.trim().toLowerCase())
    .first<{ id: string }>();
  if (existing) {
    await db
      .prepare(
        "UPDATE customers SET name = ?, phone = ?, uniqname = ? WHERE id = ?",
      )
      .bind(
        body.name.trim(),
        body.phone.trim(),
        body.uniqname?.trim() || null,
        existing.id,
      )
      .run();
    return existing.id;
  }
  const cid = id("cus");
  await db
    .prepare(
      "INSERT INTO customers (id, name, email, phone, uniqname) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(
      cid,
      body.name.trim(),
      body.email.trim().toLowerCase(),
      body.phone.trim(),
      body.uniqname?.trim() || null,
    )
    .run();
  return cid;
}

app.get("/api/pantry/current", async (c) => {
  const week = await c.env.DB.prepare(
    "SELECT * FROM pantry_weeks WHERE status = 'open' ORDER BY cutoff_at ASC LIMIT 1",
  ).first();
  return c.json({ week });
});

app.get("/api/trips", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM trips
     WHERE status IN ('open', 'full')
       AND datetime(depart_at) >= datetime('now', '-2 hours')
     ORDER BY depart_at ASC
     LIMIT 40`,
  ).all();
  return c.json({ trips: results ?? [] });
});

app.post("/api/orders/tech", async (c) => {
  const body = await readJson<{
    name: string;
    email: string;
    phone: string;
    uniqname?: string;
    items: Array<{
      title: string;
      url?: string;
      qty?: number;
      unit_price_dollars: number;
      notes?: string;
    }>;
    fee_cents?: number;
  }>(c.req.raw);
  if (!body?.name || !body.email || !body.phone || !body.items?.length) {
    return error("name, email, phone, and at least one item are required");
  }

  const settings = await getSettings(c.env.DB);
  const fee = body.fee_cents ?? Number(settings.tech_fee_cents ?? 2000);
  let subtotal = 0;
  for (const item of body.items) {
    subtotal += dollarsToCents(item.unit_price_dollars) * (item.qty ?? 1);
  }
  const total = subtotal + fee;
  const customerId = await upsertCustomer(c.env.DB, body);
  const oid = id("ord");
  const code = orderCode();

  await c.env.DB.prepare(
    `INSERT INTO orders (id, code, type, status, customer_id, item_subtotal_cents, fee_cents, total_cents, payment_note)
     VALUES (?, ?, 'tech', 'pending_payment', ?, ?, ?, ?, ?)`,
  )
    .bind(oid, code, customerId, subtotal, fee, total, code)
    .run();

  for (const item of body.items) {
    await c.env.DB.prepare(
      `INSERT INTO order_items (id, order_id, title, url, qty, unit_price_cents, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        id("itm"),
        oid,
        item.title.trim(),
        item.url?.trim() || null,
        item.qty ?? 1,
        dollarsToCents(item.unit_price_dollars),
        item.notes?.trim() || null,
      )
      .run();
  }

  return json({ id: oid, code, total_cents: total, status: "pending_payment" }, 201);
});

app.post("/api/orders/pantry", async (c) => {
  const body = await readJson<{
    name: string;
    email: string;
    phone: string;
    uniqname?: string;
    items: Array<{
      title: string;
      qty?: number;
      unit_price_dollars: number;
      notes?: string;
    }>;
  }>(c.req.raw);
  if (!body?.name || !body.email || !body.phone || !body.items?.length) {
    return error("name, email, phone, and at least one item are required");
  }

  const week = await c.env.DB.prepare(
    "SELECT * FROM pantry_weeks WHERE status = 'open' ORDER BY cutoff_at ASC LIMIT 1",
  ).first<{ id: string; cutoff_at: string }>();
  if (!week) return error("No open pantry week right now", 409);

  const settings = await getSettings(c.env.DB);
  const markupBps = Number(settings.pantry_markup_bps ?? 1000);
  const handling = Number(settings.pantry_handling_cents ?? 500);
  let subtotal = 0;
  for (const item of body.items) {
    subtotal += dollarsToCents(item.unit_price_dollars) * (item.qty ?? 1);
  }
  const fee = cents((subtotal * markupBps) / 10000) + handling;
  const total = subtotal + fee;
  const customerId = await upsertCustomer(c.env.DB, body);
  const oid = id("ord");
  const code = orderCode();

  await c.env.DB.prepare(
    `INSERT INTO orders (id, code, type, status, customer_id, pantry_week_id, item_subtotal_cents, fee_cents, total_cents, payment_note)
     VALUES (?, ?, 'pantry', 'pending_payment', ?, ?, ?, ?, ?, ?)`,
  )
    .bind(oid, code, customerId, week.id, subtotal, fee, total, code)
    .run();

  for (const item of body.items) {
    await c.env.DB.prepare(
      `INSERT INTO order_items (id, order_id, title, qty, unit_price_cents, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        id("itm"),
        oid,
        item.title.trim(),
        item.qty ?? 1,
        dollarsToCents(item.unit_price_dollars),
        item.notes?.trim() || null,
      )
      .run();
  }

  return json({ id: oid, code, total_cents: total, status: "pending_payment" }, 201);
});

app.post("/api/orders/ride", async (c) => {
  const body = await readJson<{
    name: string;
    email: string;
    phone: string;
    uniqname?: string;
    trip_id: string;
    seats?: number;
  }>(c.req.raw);
  if (!body?.name || !body.email || !body.phone || !body.trip_id) {
    return error("name, email, phone, and trip_id are required");
  }
  const seats = Math.max(1, Math.min(3, body.seats ?? 1));

  const trip = await c.env.DB.prepare("SELECT * FROM trips WHERE id = ?")
    .bind(body.trip_id)
    .first<{
      id: string;
      status: string;
      seats_total: number;
      seats_taken: number;
      price_cents: number;
    }>();
  if (!trip || trip.status === "cancelled") return error("Trip not found", 404);
  if (trip.seats_taken + seats > trip.seats_total) {
    return error("Not enough seats left on this trip", 409);
  }

  const fee = trip.price_cents * seats;
  const customerId = await upsertCustomer(c.env.DB, body);
  const oid = id("ord");
  const code = orderCode();

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO orders (id, code, type, status, customer_id, trip_id, item_subtotal_cents, fee_cents, total_cents, payment_note)
       VALUES (?, ?, 'ride', 'pending_payment', ?, ?, 0, ?, ?, ?)`,
    ).bind(oid, code, customerId, trip.id, fee, fee, code),
    c.env.DB.prepare(
      `INSERT INTO bookings (id, order_id, trip_id, kind, seats) VALUES (?, ?, ?, 'seat', ?)`,
    ).bind(id("bkg"), oid, trip.id, seats),
    c.env.DB.prepare(
      `UPDATE trips SET seats_taken = seats_taken + ?,
        status = CASE WHEN seats_taken + ? >= seats_total THEN 'full' ELSE status END
       WHERE id = ?`,
    ).bind(seats, seats, trip.id),
  ]);

  return json({ id: oid, code, total_cents: fee, status: "pending_payment" }, 201);
});

app.post("/api/orders/haul", async (c) => {
  const body = await readJson<{
    name: string;
    email: string;
    phone: string;
    uniqname?: string;
    trip_id: string;
    pickup_address: string;
    dropoff_address: string;
    description: string;
    fee_dollars?: number;
  }>(c.req.raw);
  if (
    !body?.name ||
    !body.email ||
    !body.phone ||
    !body.trip_id ||
    !body.pickup_address ||
    !body.dropoff_address ||
    !body.description
  ) {
    return error("Missing required haul fields");
  }

  const trip = await c.env.DB.prepare("SELECT * FROM trips WHERE id = ?")
    .bind(body.trip_id)
    .first<{ id: string; status: string }>();
  if (!trip || trip.status === "cancelled") return error("Trip not found", 404);

  const settings = await getSettings(c.env.DB);
  const fee =
    body.fee_dollars != null
      ? dollarsToCents(body.fee_dollars)
      : Number(settings.haul_fee_cents ?? 3000);
  const customerId = await upsertCustomer(c.env.DB, body);
  const oid = id("ord");
  const code = orderCode();

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO orders (id, code, type, status, customer_id, trip_id, item_subtotal_cents, fee_cents, total_cents, payment_note, pickup_address, dropoff_address, description)
       VALUES (?, ?, 'haul', 'pending_payment', ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      oid,
      code,
      customerId,
      trip.id,
      fee,
      fee,
      code,
      body.pickup_address.trim(),
      body.dropoff_address.trim(),
      body.description.trim(),
    ),
    c.env.DB.prepare(
      `INSERT INTO bookings (id, order_id, trip_id, kind, seats) VALUES (?, ?, ?, 'haul', 0)`,
    ).bind(id("bkg"), oid, trip.id),
  ]);

  return json({ id: oid, code, total_cents: fee, status: "pending_payment" }, 201);
});

app.post("/api/orders/roadside", async (c) => {
  const body = await readJson<{
    name: string;
    email: string;
    phone: string;
    uniqname?: string;
    service: "lockout" | "jumpstart" | "flat_tire";
    location: string;
    vehicle?: string;
    notes?: string;
  }>(c.req.raw);
  if (!body?.name || !body.email || !body.phone || !body.service || !body.location) {
    return error("name, email, phone, service, and location are required");
  }
  if (!["lockout", "jumpstart", "flat_tire"].includes(body.service)) {
    return error("service must be lockout, jumpstart, or flat_tire");
  }

  const labels: Record<string, string> = {
    lockout: "Lockout help",
    jumpstart: "Jumpstart",
    flat_tire: "Flat tire change",
  };
  const description = [
    labels[body.service],
    body.vehicle?.trim() ? `Vehicle: ${body.vehicle.trim()}` : null,
    body.notes?.trim() || null,
  ]
    .filter(Boolean)
    .join(" · ");

  const customerId = await upsertCustomer(c.env.DB, body);
  const oid = id("ord");
  const code = orderCode();

  await c.env.DB.prepare(
    `INSERT INTO orders (id, code, type, status, customer_id, item_subtotal_cents, fee_cents, total_cents, payment_note, pickup_address, description)
     VALUES (?, ?, 'roadside', 'awaiting_confirm', ?, 0, 0, 0, ?, ?, ?)`,
  )
    .bind(
      oid,
      code,
      customerId,
      code,
      body.location.trim(),
      description,
    )
    .run();

  await audit(c.env.DB, oid, "roadside_request", body.service);
  return json({ id: oid, code, total_cents: 0, status: "awaiting_confirm" }, 201);
});

app.get("/api/orders/lookup", async (c) => {
  const code = (c.req.query("code") ?? "").trim().toUpperCase();
  const email = (c.req.query("email") ?? "").trim().toLowerCase();
  if (!code || !email) return error("code and email are required");

  const order = await c.env.DB.prepare(
    `SELECT o.*, c.name as customer_name, c.email as customer_email, c.phone as customer_phone
     FROM orders o JOIN customers c ON c.id = o.customer_id
     WHERE o.code = ? AND c.email = ?`,
  )
    .bind(code, email)
    .first();
  if (!order) return error("Order not found", 404);

  const { results: items } = await c.env.DB.prepare(
    "SELECT * FROM order_items WHERE order_id = ?",
  )
    .bind((order as { id: string }).id)
    .all();

  return c.json({ order, items: items ?? [] });
});

app.post("/api/orders/:code/payment", async (c) => {
  const code = c.req.param("code").toUpperCase();
  const contentType = c.req.header("content-type") ?? "";

  let method = "";
  let email = "";
  let proofKey: string | null = null;

  if (contentType.includes("multipart/form-data")) {
    const form = await c.req.parseBody();
    method = String(form.payment_method ?? "");
    email = String(form.email ?? "").trim().toLowerCase();
    const file = form.proof;
    if (file && typeof file === "object" && "arrayBuffer" in file) {
      const f = file as File;
      if (f.size > 4_500_000) return error("Proof image must be under 4.5MB");
      proofKey = `proofs/${code}_${Date.now()}`;
      await c.env.FILES.put(proofKey, await f.arrayBuffer(), {
        metadata: { contentType: f.type || "image/jpeg" },
      });
    }
  } else {
    const body = await readJson<{
      payment_method: string;
      email: string;
    }>(c.req.raw);
    method = body?.payment_method ?? "";
    email = body?.email?.trim().toLowerCase() ?? "";
  }

  if (!["venmo", "zelle", "cashapp"].includes(method)) {
    return error("payment_method must be venmo, zelle, or cashapp");
  }
  if (!email) return error("email is required");

  const order = await c.env.DB.prepare(
    `SELECT o.id, o.status FROM orders o
     JOIN customers c ON c.id = o.customer_id
     WHERE o.code = ? AND c.email = ?`,
  )
    .bind(code, email)
    .first<{ id: string; status: string }>();
  if (!order) return error("Order not found", 404);
  if (!["pending_payment", "payment_submitted"].includes(order.status)) {
    return error("This order is not awaiting payment", 409);
  }

  await c.env.DB.prepare(
    `UPDATE orders SET status = 'payment_submitted', payment_method = ?,
      payment_proof_key = COALESCE(?, payment_proof_key),
      payment_submitted_at = datetime('now'), updated_at = datetime('now')
     WHERE id = ?`,
  )
    .bind(method, proofKey, order.id)
    .run();

  await audit(c.env.DB, order.id, "payment_submitted", method);
  return c.json({ ok: true, status: "payment_submitted" });
});

// ——— Admin ———

app.post("/api/admin/login", async (c) => {
  const body = await readJson<{ password: string }>(c.req.raw);
  const expected = c.env.ADMIN_PASSWORD || "metromule-dev";
  if (!body?.password || body.password !== expected) {
    return error("Invalid password", 401);
  }
  const secret = c.env.SESSION_SECRET || expected;
  const token = await signSession(secret);
  const secure = new URL(c.req.url).protocol === "https:";
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": sessionCookie(token, secure),
    },
  });
});

app.post("/api/admin/logout", async (c) => {
  const secure = new URL(c.req.url).protocol === "https:";
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": clearSessionCookie(secure),
    },
  });
});

app.get("/api/admin/me", async (c) => {
  const ok = await requireAdmin(c.req.raw, c.env);
  return c.json({ authenticated: ok });
});

async function adminGuard(c: {
  req: { raw: Request };
  env: Env;
}): Promise<Response | null> {
  if (!(await requireAdmin(c.req.raw, c.env))) {
    return error("Unauthorized", 401);
  }
  return null;
}

app.get("/api/admin/dashboard", async (c) => {
  const denied = await adminGuard(c);
  if (denied) return denied;

  const payments = await c.env.DB.prepare(
    `SELECT o.*, c.name as customer_name, c.email as customer_email, c.phone as customer_phone
     FROM orders o JOIN customers c ON c.id = o.customer_id
     WHERE o.status = 'payment_submitted'
     ORDER BY o.payment_submitted_at ASC`,
  ).all();

  const active = await c.env.DB.prepare(
    `SELECT o.*, c.name as customer_name
     FROM orders o JOIN customers c ON c.id = o.customer_id
     WHERE o.status IN ('paid', 'in_progress', 'pending_payment', 'awaiting_confirm')
     ORDER BY o.updated_at DESC
     LIMIT 100`,
  ).all();

  const trips = await c.env.DB.prepare(
    `SELECT * FROM trips
     WHERE datetime(depart_at) >= datetime('now', '-1 day')
     ORDER BY depart_at ASC
     LIMIT 30`,
  ).all();

  const weeks = await c.env.DB.prepare(
    "SELECT * FROM pantry_weeks ORDER BY created_at DESC LIMIT 10",
  ).all();

  return c.json({
    payment_queue: payments.results ?? [],
    orders: active.results ?? [],
    trips: trips.results ?? [],
    pantry_weeks: weeks.results ?? [],
  });
});

app.get("/api/admin/orders/:id", async (c) => {
  const denied = await adminGuard(c);
  if (denied) return denied;
  const order = await c.env.DB.prepare(
    `SELECT o.*, c.name as customer_name, c.email as customer_email, c.phone as customer_phone, c.uniqname
     FROM orders o JOIN customers c ON c.id = o.customer_id
     WHERE o.id = ?`,
  )
    .bind(c.req.param("id"))
    .first();
  if (!order) return error("Not found", 404);
  const items = await c.env.DB.prepare(
    "SELECT * FROM order_items WHERE order_id = ?",
  )
    .bind(c.req.param("id"))
    .all();
  const booking = await c.env.DB.prepare(
    "SELECT * FROM bookings WHERE order_id = ?",
  )
    .bind(c.req.param("id"))
    .first();
  return c.json({ order, items: items.results ?? [], booking });
});

app.patch("/api/admin/orders/:id/status", async (c) => {
  const denied = await adminGuard(c);
  if (denied) return denied;
  const body = await readJson<{ status: string; admin_note?: string }>(
    c.req.raw,
  );
  const allowed = [
    "awaiting_confirm",
    "pending_payment",
    "payment_submitted",
    "paid",
    "in_progress",
    "delivered",
    "cancelled",
  ];
  if (!body?.status || !allowed.includes(body.status)) {
    return error("Invalid status");
  }

  const orderId = c.req.param("id");
  const existing = await c.env.DB.prepare(
    "SELECT id, status, trip_id, type FROM orders WHERE id = ?",
  )
    .bind(orderId)
    .first<{ id: string; status: string; trip_id: string | null; type: string }>();
  if (!existing) return error("Not found", 404);

  await c.env.DB.prepare(
    `UPDATE orders SET status = ?, admin_note = COALESCE(?, admin_note), updated_at = datetime('now')
     WHERE id = ?`,
  )
    .bind(body.status, body.admin_note ?? null, orderId)
    .run();

  // Release seats if cancelling a ride that had reserved capacity
  if (
    body.status === "cancelled" &&
    existing.type === "ride" &&
    existing.trip_id &&
    existing.status !== "cancelled"
  ) {
    const booking = await c.env.DB.prepare(
      "SELECT seats FROM bookings WHERE order_id = ?",
    )
      .bind(orderId)
      .first<{ seats: number }>();
    if (booking) {
      await c.env.DB.prepare(
        `UPDATE trips SET seats_taken = MAX(0, seats_taken - ?),
          status = CASE WHEN status = 'full' THEN 'open' ELSE status END
         WHERE id = ?`,
      )
        .bind(booking.seats, existing.trip_id)
        .run();
    }
  }

  await audit(c.env.DB, orderId, "status_change", body.status);
  return c.json({ ok: true });
});

app.get("/api/admin/settings", async (c) => {
  const denied = await adminGuard(c);
  if (denied) return denied;
  return c.json({ settings: await getSettings(c.env.DB) });
});

app.put("/api/admin/settings", async (c) => {
  const denied = await adminGuard(c);
  if (denied) return denied;
  const body = await readJson<Record<string, string>>(c.req.raw);
  if (!body) return error("Invalid body");
  for (const [key, value] of Object.entries(body)) {
    if (typeof value === "string") await setSetting(c.env.DB, key, value);
  }
  return c.json({ ok: true });
});

app.post("/api/admin/settings/qr", async (c) => {
  const denied = await adminGuard(c);
  if (denied) return denied;
  const form = await c.req.parseBody();
  const method = String(form.method ?? "");
  if (!["venmo", "zelle", "cashapp"].includes(method)) {
    return error("method must be venmo, zelle, or cashapp");
  }
  const file = form.qr;
  if (!file || typeof file !== "object" || !("arrayBuffer" in file)) {
    return error("qr file required");
  }
  const f = file as File;
  const key = `qr/${method}_${Date.now()}`;
  await c.env.FILES.put(key, await f.arrayBuffer(), {
    metadata: { contentType: f.type || "image/png" },
  });
  await setSetting(c.env.DB, `${method}_qr_key`, key);
  return c.json({ ok: true, key });
});

app.post("/api/admin/pantry/weeks", async (c) => {
  const denied = await adminGuard(c);
  if (denied) return denied;
  const body = await readJson<{
    label: string;
    cutoff_at: string;
    deliver_date: string;
    notes?: string;
  }>(c.req.raw);
  if (!body?.label || !body.cutoff_at || !body.deliver_date) {
    return error("label, cutoff_at, deliver_date required");
  }
  const wid = id("pw");
  await c.env.DB.prepare(
    `INSERT INTO pantry_weeks (id, label, status, cutoff_at, deliver_date, notes)
     VALUES (?, ?, 'open', ?, ?, ?)`,
  )
    .bind(wid, body.label, body.cutoff_at, body.deliver_date, body.notes ?? null)
    .run();
  return c.json({ id: wid }, 201);
});

app.patch("/api/admin/pantry/weeks/:id", async (c) => {
  const denied = await adminGuard(c);
  if (denied) return denied;
  const body = await readJson<{ status: "open" | "closed" }>(c.req.raw);
  if (!body?.status) return error("status required");
  await c.env.DB.prepare("UPDATE pantry_weeks SET status = ? WHERE id = ?")
    .bind(body.status, c.req.param("id"))
    .run();
  return c.json({ ok: true });
});

app.get("/api/admin/pantry/weeks/:id/shopping-list", async (c) => {
  const denied = await adminGuard(c);
  if (denied) return denied;
  const { results } = await c.env.DB.prepare(
    `SELECT oi.title, oi.notes, SUM(oi.qty) as qty, c.name as customer_name, o.code
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     JOIN customers c ON c.id = o.customer_id
     WHERE o.pantry_week_id = ? AND o.type = 'pantry'
       AND o.status IN ('paid', 'in_progress', 'payment_submitted')
     GROUP BY oi.title, oi.notes, c.name, o.code
     ORDER BY oi.title`,
  )
    .bind(c.req.param("id"))
    .all();
  return c.json({ items: results ?? [] });
});

app.post("/api/admin/trips", async (c) => {
  const denied = await adminGuard(c);
  if (denied) return denied;
  const body = await readJson<{
    direction: "warren_to_aa" | "aa_to_warren";
    depart_at: string;
    seats_total?: number;
    price_cents?: number;
    notes?: string;
  }>(c.req.raw);
  if (!body?.direction || !body.depart_at) {
    return error("direction and depart_at required");
  }
  const tid = id("trip");
  await c.env.DB.prepare(
    `INSERT INTO trips (id, direction, depart_at, seats_total, price_cents, notes)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      tid,
      body.direction,
      body.depart_at,
      body.seats_total ?? 3,
      body.price_cents ?? 1500,
      body.notes ?? null,
    )
    .run();
  return c.json({ id: tid }, 201);
});

app.patch("/api/admin/trips/:id", async (c) => {
  const denied = await adminGuard(c);
  if (denied) return denied;
  const body = await readJson<{
    status?: string;
    seats_total?: number;
    price_cents?: number;
    notes?: string;
    depart_at?: string;
  }>(c.req.raw);
  if (!body) return error("Invalid body");
  const trip = await c.env.DB.prepare("SELECT * FROM trips WHERE id = ?")
    .bind(c.req.param("id"))
    .first();
  if (!trip) return error("Not found", 404);

  await c.env.DB.prepare(
    `UPDATE trips SET
      status = COALESCE(?, status),
      seats_total = COALESCE(?, seats_total),
      price_cents = COALESCE(?, price_cents),
      notes = COALESCE(?, notes),
      depart_at = COALESCE(?, depart_at)
     WHERE id = ?`,
  )
    .bind(
      body.status ?? null,
      body.seats_total ?? null,
      body.price_cents ?? null,
      body.notes ?? null,
      body.depart_at ?? null,
      c.req.param("id"),
    )
    .run();
  return c.json({ ok: true });
});

app.notFound((c) => {
  if (c.req.path.startsWith("/api/")) {
    return c.json({ error: "Not found" }, 404);
  }
  return c.text("Not found", 404);
});

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    return app.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
