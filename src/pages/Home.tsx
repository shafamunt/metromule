import { Link } from "react-router-dom";
import { Shell } from "../components/ui";

export function HomePage() {
  return (
    <Shell>
      <section className="home-layout">
        <div className="hero-plane">
          <div className="hero-route" aria-hidden="true">
            <span className="node warren">Warren</span>
            <svg className="route-line" viewBox="0 0 400 40" preserveAspectRatio="none">
              <path
                d="M0 20 C 100 0, 300 40, 400 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle r="4" cx="0" cy="20" fill="currentColor" />
              <circle r="4" cx="400" cy="20" fill="currentColor" />
            </svg>
            <span className="node aa">Ann Arbor</span>
          </div>
          <p className="brand-hero">MetroMule</p>
          <p className="pilot-label">Fall 2026 pilot · limited weekend capacity</p>
          <h1>Your Friday–Sunday corridor, stocked and seated.</h1>
          <p className="lede">
            Micro Center gear, Warren pantry runs, corridor seats, and Marketplace packages —
            booked ahead on the weekly Warren ↔ Ann Arbor commute.
          </p>
          <div className="cta-row">
            <Link className="btn primary" to="/pantry">
              Order pantry
            </Link>
            <Link className="btn ghost" to="/rides">
              Book a seat
            </Link>
          </div>
        </div>

        <aside className="services-strip" aria-label="Available services">
          <h2>Corridor services</h2>
          <p className="section-lede">
            Purchase and delivery agency for pantry and tech, plus seats and packages on existing
            Fri–Sun runs. Fees are disclosed before payment.
          </p>
          <div className="service-links">
            <Link to="/tech">
              <strong>Tech Conduit</strong>
              <span>Micro Center open-box and clearance, delivered to campus</span>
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
          </div>
        </aside>
      </section>
    </Shell>
  );
}
