import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ContactFields, Field, Shell } from "../components/ui";
import { api, directionLabel, formatWhen, type Trip } from "../lib/api";

const emptyContact = { name: "", email: "", phone: "", uniqname: "" };

export function HaulPage() {
  const nav = useNavigate();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState("");
  const [pickup, setPickup] = useState("");
  const [dropoff, setDropoff] = useState("");
  const [description, setDescription] = useState("");
  const [contact, setContact] = useState(emptyContact);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.trips().then((t) => {
      setTrips(t.trips);
      if (t.trips[0]) setTripId(t.trips[0].id);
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
        <h1>Marketplace item request</h1>
        <p className="section-lede">
          A limited, case-by-case add-on for small items that safely fit an existing run.
          Submit the details for review; this is not a general hauling service.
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
          {error && <p className="error">{error}</p>}
          <button className="btn primary" disabled={busy || !tripId}>
            {busy ? "Sending…" : "Request case-by-case review"}
          </button>
        </form>
      </section>
    </Shell>
  );
}
