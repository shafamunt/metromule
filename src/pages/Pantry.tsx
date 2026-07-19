import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ContactFields, Field, Shell } from "../components/ui";
import { api, money, type PantryWeek } from "../lib/api";

type Item = { title: string; qty: number; unit_price_dollars: string; notes: string };
const emptyContact = { name: "", email: "", phone: "", uniqname: "" };

export function PantryPage() {
  const nav = useNavigate();
  const [week, setWeek] = useState<PantryWeek | null>(null);
  const [serviceFeeBps, setServiceFeeBps] = useState(1000);
  const [handling, setHandling] = useState(500);
  const [contact, setContact] = useState(emptyContact);
  const [items, setItems] = useState<Item[]>([
    { title: "", qty: 1, unit_price_dollars: "", notes: "" },
  ]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.pantryCurrent(), api.settings()]).then(([p, s]) => {
      setWeek(p.week);
      setServiceFeeBps(s.pantry_markup_bps);
      setHandling(s.pantry_handling_cents);
    });
  }, []);

  const subtotal = items.reduce(
    (sum, i) => sum + (Number(i.unit_price_dollars) || 0) * (i.qty || 1),
    0,
  );
  const subCents = Math.round(subtotal * 100);
  const fee = Math.round((subCents * serviceFeeBps) / 10000) + handling;
  const total = subCents + fee;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api.createPantry({
        ...contact,
        items: items.map((i) => ({
          title: i.title,
          qty: i.qty,
          unit_price_dollars: Number(i.unit_price_dollars),
          notes: i.notes || undefined,
        })),
      });
      nav(`/pay/${res.code}?email=${encodeURIComponent(contact.email)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <section className="page">
        <h1>Pantry Pipeline</h1>
        <p className="section-lede">
          Weekly batch from Al-Aqsa, Patel Brothers, and nearby Warren hubs. MetroMule shops as
          your agent; the service fee is 10% of the estimated basket plus $5 handling.
        </p>
        {week ? (
          <p className="callout">
            Open week: <strong>{week.label}</strong> · cutoff{" "}
            {new Date(week.cutoff_at).toLocaleString()} · deliver {week.deliver_date}
            {week.notes ? ` — ${week.notes}` : ""}
          </p>
        ) : (
          <p className="callout warn">No open pantry week right now. Check back before Friday.</p>
        )}
        <form className="panel" onSubmit={onSubmit}>
          <ContactFields values={contact} onChange={setContact} />
          {items.map((item, idx) => (
            <div className="item-block" key={idx}>
              <Field label="Item">
                <input
                  required
                  placeholder="e.g. Basmati rice 10lb"
                  value={item.title}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, title: e.target.value };
                    setItems(next);
                  }}
                />
              </Field>
              <div className="grid-2">
                <Field label="Qty">
                  <input
                    type="number"
                    min={1}
                    value={item.qty}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...item, qty: Number(e.target.value) };
                      setItems(next);
                    }}
                  />
                </Field>
                <Field label="Est. unit price (USD)">
                  <input
                    required
                    value={item.unit_price_dollars}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...item, unit_price_dollars: e.target.value };
                      setItems(next);
                    }}
                  />
                </Field>
              </div>
              <Field label="Brand / notes">
                <input
                  value={item.notes}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, notes: e.target.value };
                    setItems(next);
                  }}
                />
              </Field>
            </div>
          ))}
          <button
            type="button"
            className="btn ghost"
            onClick={() =>
              setItems([...items, { title: "", qty: 1, unit_price_dollars: "", notes: "" }])
            }
          >
            Add item
          </button>
          <p className="total-line">
            Est. total <strong>{money(total)}</strong> (estimated items + service fee)
          </p>
          {error && <p className="error">{error}</p>}
          <button className="btn primary" disabled={busy || !week}>
            {busy ? "Creating…" : "Continue to pay"}
          </button>
        </form>
      </section>
    </Shell>
  );
}
