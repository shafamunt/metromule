import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Field, Shell, StatusPill } from "../components/ui";
import {
  api,
  directionLabel,
  formatWhen,
  money,
  type Order,
  type PantryWeek,
  type Trip,
} from "../lib/api";

export function AdminLoginPage() {
  const nav = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.adminMe().then((r) => {
      if (r.authenticated) nav("/admin");
    });
  }, [nav]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api.adminLogin(password);
      nav("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    }
  }

  return (
    <Shell>
      <section className="page narrow">
        <h1>Admin</h1>
        <form className="panel" onSubmit={onSubmit}>
          <Field label="Password">
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          {error && <p className="error">{error}</p>}
          <button className="btn primary">Sign in</button>
        </form>
      </section>
    </Shell>
  );
}

export function AdminPage() {
  const nav = useNavigate();
  const [tab, setTab] = useState<"inbox" | "orders" | "pantry" | "trips" | "settings">(
    "inbox",
  );
  const [queue, setQueue] = useState<Order[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [weeks, setWeeks] = useState<PantryWeek[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [shopping, setShopping] = useState<
    Array<{ title: string; qty: number; notes: string; customer_name: string; code: string }>
  >([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  async function refresh() {
    const d = await api.adminDashboard();
    setQueue(d.payment_queue);
    setOrders(d.orders);
    setTrips(d.trips);
    setWeeks(d.pantry_weeks);
  }

  useEffect(() => {
    api
      .adminMe()
      .then(async (r) => {
        if (!r.authenticated) {
          nav("/admin/login");
          return;
        }
        await refresh();
        const s = await api.adminSettings();
        setSettings(s.settings);
      })
      .catch(() => nav("/admin/login"));
  }, [nav]);

  async function setStatus(id: string, status: string) {
    setError("");
    try {
      await api.adminSetStatus(id, status);
      setMsg(`Updated to ${status}`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  }

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    await api.adminSaveSettings(settings);
    setMsg("Settings saved");
  }

  async function createWeek(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.adminCreateWeek({
      label: String(fd.get("label")),
      cutoff_at: String(fd.get("cutoff_at")).replace("T", " "),
      deliver_date: String(fd.get("deliver_date")),
      notes: String(fd.get("notes") || ""),
    });
    e.currentTarget.reset();
    await refresh();
    setMsg("Pantry week opened");
  }

  async function createTrip(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.adminCreateTrip({
      direction: String(fd.get("direction")),
      depart_at: String(fd.get("depart_at")).replace("T", " "),
      seats_total: Number(fd.get("seats_total") || 3),
      price_cents: Math.round(Number(fd.get("price_dollars") || 15) * 100),
      notes: String(fd.get("notes") || ""),
    });
    e.currentTarget.reset();
    await refresh();
    setMsg("Trip created");
  }

  return (
    <Shell>
      <section className="page admin">
        <div className="row-between">
          <h1>Ops desk</h1>
          <button
            className="btn ghost"
            onClick={async () => {
              await api.adminLogout();
              nav("/admin/login");
            }}
          >
            Log out
          </button>
        </div>
        <div className="tabs">
          {(
            [
              ["inbox", "Payments"],
              ["orders", "Orders"],
              ["pantry", "Pantry"],
              ["trips", "Trips"],
              ["settings", "Settings"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              className={tab === id ? "tab active" : "tab"}
              onClick={() => setTab(id)}
            >
              {label}
              {id === "inbox" && queue.length > 0 ? ` (${queue.length})` : ""}
            </button>
          ))}
        </div>
        {msg && <p className="callout">{msg}</p>}
        {error && <p className="error">{error}</p>}

        {tab === "inbox" && (
          <div className="stack">
            {queue.length === 0 && <p className="muted">No payments waiting.</p>}
            {queue.map((o) => (
              <article className="panel" key={o.id}>
                <div className="row-between">
                  <div>
                    <p className="mono">{o.code}</p>
                    <p>
                      {o.customer_name} · {o.type} · {money(o.total_cents)} via{" "}
                      {o.payment_method}
                    </p>
                  </div>
                  <StatusPill status={o.status} />
                </div>
                {o.payment_proof_key && (
                  <a href={`/api/files/${o.payment_proof_key}`} target="_blank" rel="noreferrer">
                    View proof
                  </a>
                )}
                <div className="btn-row">
                  <button className="btn primary" onClick={() => setStatus(o.id, "paid")}>
                    Confirm paid
                  </button>
                  <button className="btn ghost" onClick={() => setStatus(o.id, "pending_payment")}>
                    Reject
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {tab === "orders" && (
          <div className="stack">
            {orders.map((o) => (
              <article className="panel compact" key={o.id}>
                <div className="row-between">
                  <div>
                    <span className="mono">{o.code}</span> · {o.type} · {o.customer_name} ·{" "}
                    {money(o.total_cents)}
                  </div>
                  <StatusPill status={o.status} />
                </div>
                <div className="btn-row">
                  {o.status === "awaiting_confirm" && (
                    <>
                      <button
                        className="btn primary"
                        onClick={() => setStatus(o.id, "in_progress")}
                      >
                        Confirmed / en route
                      </button>
                      <button
                        className="btn ghost"
                        onClick={() => setStatus(o.id, "pending_payment")}
                      >
                        Quote → pay
                      </button>
                    </>
                  )}
                  {o.status === "paid" && (
                    <button className="btn ghost" onClick={() => setStatus(o.id, "in_progress")}>
                      Start
                    </button>
                  )}
                  {["paid", "in_progress"].includes(o.status) && (
                    <button className="btn primary" onClick={() => setStatus(o.id, "delivered")}>
                      Delivered
                    </button>
                  )}
                  {o.status !== "cancelled" && o.status !== "delivered" && (
                    <button className="btn ghost" onClick={() => setStatus(o.id, "cancelled")}>
                      Cancel
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {tab === "pantry" && (
          <div className="stack">
            <form className="panel" onSubmit={createWeek}>
              <h2>Open a pantry week</h2>
              <div className="grid-2">
                <Field label="Label">
                  <input name="label" required placeholder="Week of Sep 5" />
                </Field>
                <Field label="Deliver date">
                  <input name="deliver_date" type="date" required />
                </Field>
                <Field label="Cutoff">
                  <input name="cutoff_at" type="datetime-local" required />
                </Field>
                <Field label="Notes">
                  <input name="notes" placeholder="Al-Aqsa + Patel" />
                </Field>
              </div>
              <button className="btn primary">Open week</button>
            </form>
            {weeks.map((w) => (
              <article className="panel" key={w.id}>
                <div className="row-between">
                  <div>
                    <strong>{w.label}</strong>
                    <p className="muted">
                      {w.status} · cutoff {w.cutoff_at} · deliver {w.deliver_date}
                    </p>
                  </div>
                  <button
                    className="btn ghost"
                    onClick={async () => {
                      await api.adminPatchWeek(
                        w.id,
                        w.status === "open" ? "closed" : "open",
                      );
                      await refresh();
                    }}
                  >
                    {w.status === "open" ? "Close" : "Reopen"}
                  </button>
                </div>
                <button
                  className="btn ghost"
                  onClick={async () => {
                    const r = await api.adminShoppingList(w.id);
                    setShopping(r.items);
                  }}
                >
                  Shopping list
                </button>
              </article>
            ))}
            {shopping.length > 0 && (
              <div className="panel">
                <h2>Shopping list</h2>
                <ul className="plain-list">
                  {shopping.map((it, i) => (
                    <li key={i}>
                      {it.qty}× {it.title}
                      {it.notes ? ` (${it.notes})` : ""} — {it.customer_name} [{it.code}]
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {tab === "trips" && (
          <div className="stack">
            <form className="panel" onSubmit={createTrip}>
              <h2>Create trip</h2>
              <div className="grid-2">
                <Field label="Direction">
                  <select name="direction" required>
                    <option value="warren_to_aa">Warren → Ann Arbor</option>
                    <option value="aa_to_warren">Ann Arbor → Warren</option>
                  </select>
                </Field>
                <Field label="Depart">
                  <input name="depart_at" type="datetime-local" required />
                </Field>
                <Field label="Seats">
                  <input name="seats_total" type="number" defaultValue={3} min={1} />
                </Field>
                <Field label="Price (USD)">
                  <input name="price_dollars" type="number" defaultValue={15} step="0.01" />
                </Field>
              </div>
              <Field label="Notes">
                <input name="notes" />
              </Field>
              <button className="btn primary">Add trip</button>
            </form>
            {trips.map((t) => (
              <article className="panel compact" key={t.id}>
                <div className="row-between">
                  <div>
                    {directionLabel(t.direction)} · {formatWhen(t.depart_at)} ·{" "}
                    {money(t.price_cents)} · {t.seats_taken}/{t.seats_total} seats
                  </div>
                  <StatusPill status={t.status} />
                </div>
                {t.status !== "cancelled" && (
                  <button
                    className="btn ghost"
                    onClick={async () => {
                      await api.adminPatchTrip(t.id, { status: "cancelled" });
                      await refresh();
                    }}
                  >
                    Cancel trip
                  </button>
                )}
              </article>
            ))}
          </div>
        )}

        {tab === "settings" && (
          <form className="panel" onSubmit={saveSettings}>
            <h2>Payment handles & fees</h2>
            {(
              [
                ["contact_phone", "Roadside / ops phone (shown on site)"],
                ["venmo_handle", "Venmo"],
                ["zelle_handle", "Zelle"],
                ["cashapp_handle", "Cash App"],
                ["tech_fee_cents", "Tech fee (cents)"],
                ["pantry_markup_bps", "Pantry markup (bps, 1000=10%)"],
                ["pantry_handling_cents", "Pantry handling (cents)"],
                ["haul_fee_cents", "Default haul fee (cents)"],
                ["contact_note", "Pay screen note"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label}>
                <input
                  value={settings[key] ?? ""}
                  onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                />
              </Field>
            ))}
            <button className="btn primary">Save settings</button>
            <h2>Upload QR codes</h2>
            {(["venmo", "zelle", "cashapp"] as const).map((m) => (
              <Field key={m} label={`${m} QR image`}>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    await api.adminUploadQr(m, f);
                    const s = await api.adminSettings();
                    setSettings(s.settings);
                    setMsg(`${m} QR uploaded`);
                  }}
                />
              </Field>
            ))}
          </form>
        )}
      </section>
    </Shell>
  );
}
