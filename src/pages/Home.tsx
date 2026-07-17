import { Link } from "react-router-dom";
import { Shell } from "../components/ui";

export function HomePage() {
  return (
    <Shell>
      <section className="hero-plane">
        <div className="hero-route" aria-hidden="true">
          <span className="node warren">Warren</span>
          <svg className="route-line" viewBox="0 0 400 40" preserveAspectRatio="none">
            <path d="M0 20 C 100 0, 300 40, 400 20" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle r="4" cx="0" cy="20" fill="currentColor" />
            <circle r="4" cx="400" cy="20" fill="currentColor" />
          </svg>
          <span className="node aa">Ann Arbor</span>
        </div>
        <p className="brand-hero">MetroMule</p>
        <h1>Your Friday–Sunday corridor, stocked and seated.</h1>
        <p className="lede">
          Micro Center gear, Warren pantry runs, campus rides, Marketplace hauls, and local
          roadside help — booked ahead on the weekly Warren ↔ Ann Arbor commute.
        </p>
        <div className="cta-row">
          <Link className="btn primary" to="/pantry">
            Order pantry
          </Link>
          <Link className="btn ghost" to="/roadside">
            Roadside help
          </Link>
        </div>
      </section>

      <section className="services-strip">
        <h2>Ways to ride the mule</h2>
        <p className="section-lede">Pick a service. Pay peer-to-peer when booking. Call to confirm roadside.</p>
        <div className="service-links">
          <Link to="/tech">
            <strong>Tech Conduit</strong>
            <span>Micro Center open-box & clearance, delivered to campus</span>
          </Link>
          <Link to="/pantry">
            <strong>Pantry Pipeline</strong>
            <span>Weekly halal & South Asian grocery from Warren hubs</span>
          </Link>
          <Link to="/rides">
            <strong>Peer Express</strong>
            <span>Fill empty seats on Friday and Sunday night runs</span>
          </Link>
          <Link to="/haul">
            <strong>Marketplace Haul</strong>
            <span>Mini-fridges, bikes, and packages along the route</span>
          </Link>
          <Link to="/roadside">
            <strong>Roadside Assist</strong>
            <span>Local lockouts, jumpstarts & flats — call to confirm availability</span>
          </Link>
        </div>
      </section>
    </Shell>
  );
}
