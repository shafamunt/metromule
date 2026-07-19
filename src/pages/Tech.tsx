import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ContactFields, Field, Shell } from "../components/ui";
import { api, money } from "../lib/api";

type Item = { title: string; url: string; qty: number; unit_price_dollars: string; notes: string };

const emptyContact = { name: "", email: "", phone: "", uniqname: "" };

export function TechPage() {
  const nav = useNavigate();
  const [contact, setContact] = useState(emptyContact);
  const [feeCents, setFeeCents] = useState(2000);
  const [items, setItems] = useState<Item[]>([
    { title: "", url: "", qty: 1, unit_price_dollars: "", notes: "" },
  ]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.settings().then((s) => setFeeCents(s.tech_fee_cents)).catch(() => {});
  }, []);

  const subtotal = items.reduce(
    (sum, i) => sum + (Number(i.unit_price_dollars) || 0) * (i.qty || 1),
    0,
  );
  const totalCents = Math.round(subtotal * 100) + feeCents;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api.createTech({
        ...contact,
        items: items.map((i) => ({
          title: i.title,
          url: i.url || undefined,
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
        <h1>Tech Conduit</h1>
        <p className="section-lede">
          Send exact Micro Center links (open-box or clearance). MetroMule buys as your agent;
          you reimburse the item receipt total plus the disclosed service fee before pickup.
        </p>
        <form className="panel" onSubmit={onSubmit}>
          <ContactFields values={contact} onChange={setContact} />
          {items.map((item, idx) => (
            <div className="item-block" key={idx}>
              <Field label="Item title">
                <input
                  required
                  value={item.title}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, title: e.target.value };
                    setItems(next);
                  }}
                />
              </Field>
              <Field label="Product URL">
                <input
                  type="url"
                  placeholder="https://www.microcenter.com/..."
                  value={item.url}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, url: e.target.value };
                    setItems(next);
                  }}
                />
              </Field>
              <div className="grid-2">
                <Field label="Qty">
                  <input
                    type="number"
                    min={1}
                    required
                    value={item.qty}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...item, qty: Number(e.target.value) };
                      setItems(next);
                    }}
                  />
                </Field>
                <Field label="Unit price (USD)">
                  <input
                    required
                    inputMode="decimal"
                    value={item.unit_price_dollars}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...item, unit_price_dollars: e.target.value };
                      setItems(next);
                    }}
                  />
                </Field>
              </div>
              <Field label="Notes">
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
              setItems([
                ...items,
                { title: "", url: "", qty: 1, unit_price_dollars: "", notes: "" },
              ])
            }
          >
            Add another item
          </button>
          <p className="total-line">
            Subtotal ~{money(Math.round(subtotal * 100))} + fee {money(feeCents)} ={" "}
            <strong>{money(totalCents)}</strong>
          </p>
          {error && <p className="error">{error}</p>}
          <button className="btn primary" disabled={busy}>
            {busy ? "Creating…" : "Continue to pay"}
          </button>
        </form>
      </section>
    </Shell>
  );
}
