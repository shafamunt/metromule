export type PublicSettings = {
  venmo_handle: string;
  zelle_handle: string;
  cashapp_handle: string;
  venmo_qr_url: string | null;
  zelle_qr_url: string | null;
  cashapp_qr_url: string | null;
  tech_fee_cents: number;
  pantry_markup_bps: number;
  pantry_handling_cents: number;
  haul_fee_cents: number;
  contact_phone: string;
  contact_note: string;
};

export type Trip = {
  id: string;
  direction: "warren_to_aa" | "aa_to_warren";
  depart_at: string;
  seats_total: number;
  seats_taken: number;
  price_cents: number;
  status: string;
  notes: string | null;
};

export type PantryWeek = {
  id: string;
  label: string;
  status: string;
  cutoff_at: string;
  deliver_date: string;
  notes: string | null;
};

export type Order = {
  id: string;
  code: string;
  type: string;
  status: string;
  item_subtotal_cents: number;
  fee_cents: number;
  total_cents: number;
  payment_method: string | null;
  payment_note: string | null;
  payment_proof_key: string | null;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  pickup_address?: string | null;
  dropoff_address?: string | null;
  description?: string | null;
  trip_id?: string | null;
  pantry_week_id?: string | null;
  admin_note?: string | null;
  created_at?: string;
  updated_at?: string;
};

async function parse<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || res.statusText);
  }
  return data as T;
}

export function money(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function formatWhen(iso: string) {
  const d = new Date(iso.includes("T") || iso.includes("Z") ? iso : iso.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function directionLabel(d: string) {
  return d === "warren_to_aa" ? "Warren → Ann Arbor" : "Ann Arbor → Warren";
}

export const api = {
  settings: () => fetch("/api/settings/public").then((r) => parse<PublicSettings>(r)),
  pantryCurrent: () =>
    fetch("/api/pantry/current").then((r) => parse<{ week: PantryWeek | null }>(r)),
  trips: () => fetch("/api/trips").then((r) => parse<{ trips: Trip[] }>(r)),
  createTech: (body: unknown) =>
    fetch("/api/orders/tech", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => parse<{ id: string; code: string; total_cents: number }>(r)),
  createPantry: (body: unknown) =>
    fetch("/api/orders/pantry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => parse<{ id: string; code: string; total_cents: number }>(r)),
  createRide: (body: unknown) =>
    fetch("/api/orders/ride", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => parse<{ id: string; code: string; total_cents: number }>(r)),
  createHaul: (body: unknown) =>
    fetch("/api/orders/haul", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => parse<{ id: string; code: string; total_cents: number }>(r)),
  createRoadside: (body: unknown) =>
    fetch("/api/orders/roadside", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) =>
      parse<{ id: string; code: string; total_cents: number; status: string }>(r),
    ),
  lookup: (code: string, email: string) =>
    fetch(`/api/orders/lookup?code=${encodeURIComponent(code)}&email=${encodeURIComponent(email)}`).then(
      (r) => parse<{ order: Order; items: unknown[] }>(r),
    ),
  submitPayment: async (code: string, form: FormData) => {
    const res = await fetch(`/api/orders/${encodeURIComponent(code)}/payment`, {
      method: "POST",
      body: form,
    });
    return parse<{ ok: boolean; status: string }>(res);
  },
  adminLogin: (password: string) =>
    fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
      credentials: "include",
    }).then((r) => parse<{ ok: boolean }>(r)),
  adminLogout: () =>
    fetch("/api/admin/logout", { method: "POST", credentials: "include" }).then((r) =>
      parse<{ ok: boolean }>(r),
    ),
  adminMe: () =>
    fetch("/api/admin/me", { credentials: "include" }).then((r) =>
      parse<{ authenticated: boolean }>(r),
    ),
  adminDashboard: () =>
    fetch("/api/admin/dashboard", { credentials: "include" }).then((r) =>
      parse<{
        payment_queue: Order[];
        orders: Order[];
        trips: Trip[];
        pantry_weeks: PantryWeek[];
      }>(r),
    ),
  adminOrder: (id: string) =>
    fetch(`/api/admin/orders/${id}`, { credentials: "include" }).then((r) =>
      parse<{ order: Order; items: unknown[]; booking: unknown }>(r),
    ),
  adminSetStatus: (id: string, status: string, admin_note?: string) =>
    fetch(`/api/admin/orders/${id}/status`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, admin_note }),
    }).then((r) => parse<{ ok: boolean }>(r)),
  adminSettings: () =>
    fetch("/api/admin/settings", { credentials: "include" }).then((r) =>
      parse<{ settings: Record<string, string> }>(r),
    ),
  adminSaveSettings: (settings: Record<string, string>) =>
    fetch("/api/admin/settings", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    }).then((r) => parse<{ ok: boolean }>(r)),
  adminUploadQr: (method: string, file: File) => {
    const fd = new FormData();
    fd.set("method", method);
    fd.set("qr", file);
    return fetch("/api/admin/settings/qr", {
      method: "POST",
      credentials: "include",
      body: fd,
    }).then((r) => parse<{ ok: boolean; key: string }>(r));
  },
  adminCreateWeek: (body: unknown) =>
    fetch("/api/admin/pantry/weeks", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => parse<{ id: string }>(r)),
  adminPatchWeek: (id: string, status: "open" | "closed") =>
    fetch(`/api/admin/pantry/weeks/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).then((r) => parse<{ ok: boolean }>(r)),
  adminShoppingList: (id: string) =>
    fetch(`/api/admin/pantry/weeks/${id}/shopping-list`, { credentials: "include" }).then((r) =>
      parse<{ items: Array<{ title: string; qty: number; notes: string; customer_name: string; code: string }> }>(r),
    ),
  adminCreateTrip: (body: unknown) =>
    fetch("/api/admin/trips", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => parse<{ id: string }>(r)),
  adminPatchTrip: (id: string, body: unknown) =>
    fetch(`/api/admin/trips/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => parse<{ ok: boolean }>(r)),
};
