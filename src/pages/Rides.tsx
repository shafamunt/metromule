import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ContactFields, Field, Shell } from "../components/ui";
import { api, directionLabel, formatWhen, money, type Trip } from "../lib/api";

const emptyContact = { name: "", email: "", phone: "", uniqname: "" };

export function RidesPage() {
  const nav = useNavigate();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState("");
  const [seats, setSeats] = useState(1);
  const [contact, setContact] = useState(emptyContact);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.trips().then((r) => {
      setTrips(r.trips);
      if (r.trips[0]) setTripId(r.trips[0].id);
    });
  }, []);

  const selected = trips.find((t) => t.id === tripId);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api.createRide({ ...contact, trip_id: tripId, seats });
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
        <h1>Peer Express</h1>
        <p className="section-lede">
          Book a seat on the Friday Warren → AA or Sunday AA → Warren run.
        </p>
        <form className="panel" onSubmit={onSubmit}>
          <ContactFields values={contact} onChange={setContact} />
          <Field label="Trip">
            <select required value={tripId} onChange={(e) => setTripId(e.target.value)}>
              {trips.length === 0 && <option value="">No upcoming trips</option>}
              {trips.map((t) => (
                <option key={t.id} value={t.id} disabled={t.status === "full"}>
                  {directionLabel(t.direction)} · {formatWhen(t.depart_at)} ·{" "}
                  {money(t.price_cents)} · {t.seats_total - t.seats_taken} seats left
                </option>
              ))}
            </select>
          </Field>
          <Field label="Seats">
            <input
              type="number"
              min={1}
              max={3}
              value={seats}
              onChange={(e) => setSeats(Number(e.target.value))}
            />
          </Field>
          {selected && (
            <p className="total-line">
              Total <strong>{money(selected.price_cents * seats)}</strong>
            </p>
          )}
          {error && <p className="error">{error}</p>}
          <button className="btn primary" disabled={busy || !tripId}>
            {busy ? "Booking…" : "Continue to pay"}
          </button>
        </form>
      </section>
    </Shell>
  );
}
