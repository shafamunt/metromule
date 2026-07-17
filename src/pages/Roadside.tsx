import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ContactFields, Field, Shell } from "../components/ui";
import { api } from "../lib/api";

const emptyContact = { name: "", email: "", phone: "", uniqname: "" };

const SERVICES = [
  {
    id: "lockout" as const,
    title: "Lockout help",
    blurb: "Keys locked in the car — local assistance when we can get to you.",
  },
  {
    id: "jumpstart" as const,
    title: "Jumpstarts",
    blurb: "Dead battery boost so you can get moving again.",
  },
  {
    id: "flat_tire" as const,
    title: "Flat tire changes",
    blurb: "Swap to your spare so you’re not stuck on the shoulder.",
  },
];

export function RoadsidePage() {
  const nav = useNavigate();
  const [contactPhone, setContactPhone] = useState("");
  const [contact, setContact] = useState(emptyContact);
  const [service, setService] = useState<"lockout" | "jumpstart" | "flat_tire">(
    "lockout",
  );
  const [location, setLocation] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.settings().then((s) => setContactPhone(s.contact_phone || "")).catch(() => {});
  }, []);

  const telHref = contactPhone
    ? `tel:${contactPhone.replace(/[^\d+]/g, "")}`
    : undefined;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api.createRoadside({
        ...contact,
        service,
        location,
        vehicle: vehicle || undefined,
        notes: notes || undefined,
      });
      nav(`/track?code=${res.code}&email=${encodeURIComponent(contact.email)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <section className="page">
        <h1>Roadside assist</h1>
        <p className="section-lede">
          Lockouts, jumpstarts, and flat tire changes —{" "}
          <strong>explicitly local</strong> (Metro Detroit / Ann Arbor area). Not a
          national dispatch network.
        </p>

        <div className="callout warn">
          <p>
            <strong>Call to confirm.</strong> Availability is pending — we may be on a
            Warren↔Ann Arbor run, in class, or out of range. Do not assume someone is
            already rolling out until you hear back.
          </p>
          {telHref ? (
            <p className="cta-row" style={{ marginTop: "0.75rem" }}>
              <a className="btn primary" href={telHref}>
                Call {contactPhone}
              </a>
            </p>
          ) : (
            <p className="muted" style={{ marginTop: "0.5rem" }}>
              Phone number is being posted — leave a request below and we’ll call you, or
              check back shortly.
            </p>
          )}
        </div>

        <div className="service-links roadside-grid">
          {SERVICES.map((s) => (
            <div key={s.id}>
              <strong>{s.title}</strong>
              <span>{s.blurb}</span>
            </div>
          ))}
        </div>

        <form className="panel" onSubmit={onSubmit}>
          <h2>Request a callback</h2>
          <p className="muted">
            Leaves a ticket for us. Still call if it’s urgent — this does not guarantee
            availability.
          </p>
          <ContactFields values={contact} onChange={setContact} />
          <Field label="Help needed">
            <select
              required
              value={service}
              onChange={(e) =>
                setService(e.target.value as "lockout" | "jumpstart" | "flat_tire")
              }
            >
              <option value="lockout">Lockout help</option>
              <option value="jumpstart">Jumpstart</option>
              <option value="flat_tire">Flat tire change</option>
            </select>
          </Field>
          <Field label="Where are you? (local address / cross streets / pin)">
            <textarea
              required
              rows={2}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Must be local Metro Detroit or Ann Arbor area"
            />
          </Field>
          <Field label="Vehicle (optional)">
            <input
              value={vehicle}
              onChange={(e) => setVehicle(e.target.value)}
              placeholder="e.g. gray Honda Civic"
            />
          </Field>
          <Field label="Notes">
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          {error && <p className="error">{error}</p>}
          <div className="btn-row">
            {telHref && (
              <a className="btn ghost" href={telHref}>
                Call first
              </a>
            )}
            <button className="btn primary" disabled={busy}>
              {busy ? "Sending…" : "Request callback"}
            </button>
          </div>
          <p className="muted">
            Prefer tracking an existing ticket? <Link to="/track">Look it up</Link>.
          </p>
        </form>
      </section>
    </Shell>
  );
}
