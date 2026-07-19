import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Field, Shell, StatusPill } from "../components/ui";
import { api, money, type Order, type PublicSettings } from "../lib/api";

export function PayPage() {
  const { code = "" } = useParams();
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [order, setOrder] = useState<Order | null>(null);
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [method, setMethod] = useState<"venmo" | "zelle" | "cashapp">("venmo");
  const [proof, setProof] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.settings().then(setSettings).catch(() => {});
  }, []);

  useEffect(() => {
    if (!code || !email) return;
    api
      .lookup(code, email)
      .then((r) => setOrder(r.order))
      .catch((err) => setError(err.message));
  }, [code, email]);

  async function loadOrder(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const r = await api.lookup(code, email);
      setOrder(r.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Not found");
    }
  }

  async function submitPayment(e: FormEvent) {
    e.preventDefault();
    if (!order) return;
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.set("payment_method", method);
      fd.set("email", email);
      if (proof) fd.set("proof", proof);
      await api.submitPayment(order.code, fd);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const handle =
    method === "venmo"
      ? settings?.venmo_handle
      : method === "zelle"
        ? settings?.zelle_handle
        : settings?.cashapp_handle;

  const qrUrl =
    method === "venmo"
      ? settings?.venmo_qr_url
      : method === "zelle"
        ? settings?.zelle_qr_url
        : settings?.cashapp_qr_url;

  return (
    <Shell>
      <section className="page">
        <h1>Fund your order</h1>
        <p className="section-lede">
          Send the displayed order total with your order code in the note. This covers the
          estimated item reimbursement and disclosed service fee; the receipt is reconciled
          after purchase.
        </p>

        {!order && (
          <form className="panel" onSubmit={loadOrder}>
            <Field label="Order code">
              <input value={code} readOnly />
            </Field>
            <Field label="Email used on the order">
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            {error && <p className="error">{error}</p>}
            <button className="btn primary">Load order</button>
          </form>
        )}

        {order && (
          <div className="panel">
            <div className="row-between">
              <div>
                <p className="mono">{order.code}</p>
                <p>
                  Total due <strong>{money(order.total_cents)}</strong>
                </p>
              </div>
              <StatusPill status={order.status} />
            </div>

            {done ||
            order.status === "payment_submitted" ||
            order.status === "paid" ||
            order.status === "in_progress" ||
            order.status === "delivered" ? (
              <div className="callout">
                <p>
                  {done
                    ? "Got it — payment marked as sent. We'll confirm and start fulfillment."
                    : `Current status: ${order.status.replaceAll("_", " ")}.`}
                </p>
                <Link
                  className="btn ghost"
                  to={`/track?code=${order.code}&email=${encodeURIComponent(email)}`}
                >
                  Track order
                </Link>
              </div>
            ) : (
              <form onSubmit={submitPayment}>
                <p className="callout">{settings?.contact_note}</p>
                <fieldset className="method-picks">
                  <legend>Pay with</legend>
                  {(["venmo", "zelle", "cashapp"] as const).map((m) => (
                    <label key={m}>
                      <input
                        type="radio"
                        name="method"
                        checked={method === m}
                        onChange={() => setMethod(m)}
                      />
                      {m}
                    </label>
                  ))}
                </fieldset>
                <p>
                  Send <strong>{money(order.total_cents)}</strong> to{" "}
                  <strong>{handle || "—"}</strong> with note{" "}
                  <code className="mono">{order.code}</code>
                </p>
                {qrUrl && <img className="qr" src={qrUrl} alt={`${method} QR code`} />}
                <Field label="Screenshot proof (optional but helpful)">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setProof(e.target.files?.[0] ?? null)}
                  />
                </Field>
                {error && <p className="error">{error}</p>}
                <button className="btn primary" disabled={busy}>
                  {busy ? "Submitting…" : "I sent it"}
                </button>
              </form>
            )}
          </div>
        )}
      </section>
    </Shell>
  );
}
