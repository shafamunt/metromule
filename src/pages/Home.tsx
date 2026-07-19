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
          <h1>Your Friday–Sunday corridor, stocked.</h1>
          <p className="lede">
            Micro Center gear and Warren pantry runs, delivered on an existing weekly
            Warren ↔ Ann Arbor commute. Orders are batched and availability stays intentionally
            limited.
          </p>
          <div className="cta-row">
            <Link className="btn primary" to="/pantry">
              Order pantry
            </Link>
            <Link className="btn ghost" to="/tech">
              Request tech
            </Link>
          </div>
        </div>

        <aside className="services-strip" aria-label="Available services">
          <h2>Two focused services</h2>
          <p className="section-lede">
            MetroMule purchases on your behalf. You reimburse the actual item cost and pay the
            disclosed service fee before fulfillment.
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
          </div>
          <p className="case-by-case">
            Already ordering? Small Marketplace items may fit the route{" "}
            <Link to="/haul">case by case</Link>. No passenger rides or roadside service.
          </p>
        </aside>
      </section>
    </Shell>
  );
}
