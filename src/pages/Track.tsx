import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Field, Shell, StatusPill } from "../components/ui";
import { api, money, type Order } from "../lib/api";

export function TrackPage() {
  const [params] = useSearchParams();
  const [code, setCode] = useState(params.get("code") ?? "");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<Array<{ title: string; qty: number; unit_price_cents: number }>>(
    [],
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (params.get("code") && params.get("email")) {
      void lookup();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function lookup(e?: FormEvent) {
    e?.preventDefault();
    setError("");
    try {
      const r = await api.lookup(code, email);
      setOrder(r.order);
      setItems(r.items as Array<{ title: string; qty: number; unit_price_cents: number }>);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : "Not found");
    }
  }

  return (
    <Shell>
      <section className="page">
        <h1>Track an order</h1>
        <form className="panel" onSubmit={lookup}>
          <div className="grid-2">
            <Field label="Order code">
              <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            </Field>
            <Field label="Email">
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
          </div>
          {error && <p className="error">{error}</p>}
          <button className="btn primary">Look up</button>
        </form>

        {order && (
          <div className="panel">
            <div className="row-between">
              <div>
                <p className="mono">{order.code}</p>
                <p className="muted">{order.type}</p>
              </div>
              <StatusPill status={order.status} />
            </div>
            <p>
              {order.type === "roadside" && order.total_cents === 0
                ? "Fee TBD after we confirm we can help"
                : `Total ${money(order.total_cents)} · fee ${money(order.fee_cents)}`}
            </p>
            {order.type === "roadside" && (
              <p className="callout warn">
                Local roadside only. Availability is pending — call to confirm before
                assuming help is on the way.
                {order.pickup_address ? ` Location on file: ${order.pickup_address}` : ""}
              </p>
            )}
            {order.description && <p className="muted">{order.description}</p>}
            {items.length > 0 && (
              <ul className="plain-list">
                {items.map((it, i) => (
                  <li key={i}>
                    {it.qty}× {it.title} — {money(it.unit_price_cents * it.qty)}
                  </li>
                ))}
              </ul>
            )}
            {order.status === "awaiting_confirm" && (
              <p className="callout">
                Request received. We will confirm whether it safely fits an existing run before
                asking for payment.
              </p>
            )}
            {order.status === "pending_payment" && (
              <Link
                className="btn primary"
                to={`/pay/${order.code}?email=${encodeURIComponent(email)}`}
              >
                Pay now
              </Link>
            )}
          </div>
        )}
      </section>
    </Shell>
  );
}
