import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ContactFields, Field, Shell } from "../components/ui";
import { api, directionLabel, formatWhen, money, type Trip } from "../lib/api";

const emptyContact = { name: "", email: "", phone: "", uniqname: "" };

export function HaulPage() {
  const nav = useNavigate();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState("");
  const [feeDollars, setFeeDollars] = useState("30");
  const [pickup, setPickup] = useState("");
  const [dropoff, setDropoff] = useState("");
  const [description, setDescription] = useState("");
  const [contact, setContact] = useState(emptyContact);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.trips(), api.settings()]).then(([t, s]) => {
      setTrips(t.trips);
      if (t.trips[0]) setTripId(t.trips[0].id);
      setFeeDollars(String(s.haul_fee_cents / 100));
    });
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api.createHaul({
        ...contact,
        trip_id: tripId,
        pickup_address: pickup,
        dropoff_address: dropoff,
        description,
        fee_dollars: Number(feeDollars),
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
        <h1>Marketplace Haul</h1>
        <p className="section-lede">
          FB Marketplace pickups, mini-fridges, bikes, and packages along the commute corridor.
        </p>
        <form className="panel" onSubmit={onSubmit}>
          <ContactFields values={contact} onChange={setContact} />
          <Field label="Attach to trip">
            <select required value={tripId} onChange={(e) => setTripId(e.target.value)}>
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {directionLabel(t.direction)} · {formatWhen(t.depart_at)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Pickup address / listing link">
            <textarea required rows={2} value={pickup} onChange={(e) => setPickup(e.target.value)} />
          </Field>
          <Field label="Dropoff address">
            <textarea
              required
              rows={2}
              value={dropoff}
              onChange={(e) => setDropoff(e.target.value)}
            />
          </Field>
          <Field label="What are we hauling?">
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Field label="Agreed fee (USD)">
            <input
              required
              value={feeDollars}
              onChange={(e) => setFeeDollars(e.target.value)}
            />
          </Field>
          <p className="total-line">
            Total <strong>{money(Math.round(Number(feeDollars || 0) * 100))}</strong>
          </p>
          {error && <p className="error">{error}</p>}
          <button className="btn primary" disabled={busy || !tripId}>
            {busy ? "Creating…" : "Continue to pay"}
          </button>
        </form>
      </section>
    </Shell>
  );
}
