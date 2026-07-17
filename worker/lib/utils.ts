export type OrderType = "tech" | "pantry" | "ride" | "haul" | "roadside";
export type OrderStatus =
  | "awaiting_confirm"
  | "pending_payment"
  | "payment_submitted"
  | "paid"
  | "in_progress"
  | "delivered"
  | "cancelled";

export function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export function error(message: string, status = 400) {
  return json({ error: message }, status);
}

export function id(prefix: string) {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

export function orderCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "MM-";
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out;
}

export async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

export async function getSettings(db: D1Database): Promise<Record<string, string>> {
  const { results } = await db.prepare("SELECT key, value FROM settings").all<{
    key: string;
    value: string;
  }>();
  const map: Record<string, string> = {};
  for (const row of results ?? []) map[row.key] = row.value;
  return map;
}

export async function setSetting(db: D1Database, key: string, value: string) {
  await db
    .prepare(
      "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    )
    .bind(key, value)
    .run();
}

export async function audit(
  db: D1Database,
  orderId: string | null,
  action: string,
  detail?: string,
) {
  await db
    .prepare(
      "INSERT INTO audit_log (id, order_id, actor, action, detail) VALUES (?, ?, 'admin', ?, ?)",
    )
    .bind(id("aud"), orderId, action, detail ?? null)
    .run();
}

export function cents(n: number) {
  return Math.round(n);
}

export function dollarsToCents(n: number) {
  return Math.round(n * 100);
}
