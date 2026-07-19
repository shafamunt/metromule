import { Link, NavLink } from "react-router-dom";
import type { ReactNode } from "react";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <header className="topnav">
        <Link to="/" className="brand-mark">
          MetroMule
        </Link>
        <nav>
          <NavLink to="/tech">Tech</NavLink>
          <NavLink to="/pantry">Pantry</NavLink>
          <NavLink to="/rides">Rides</NavLink>
          <NavLink to="/haul">Haul</NavLink>
          <NavLink to="/track">Track</NavLink>
        </nav>
      </header>
      <main>{children}</main>
      <footer className="site-footer">
        <p>
          Limited Fri–Sun purchasing and delivery agency. Item costs are reimbursed at actual
          cost; service fees are disclosed before payment.
        </p>
      </footer>
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function ContactFields({
  values,
  onChange,
}: {
  values: { name: string; email: string; phone: string; uniqname: string };
  onChange: (v: { name: string; email: string; phone: string; uniqname: string }) => void;
}) {
  return (
    <div className="grid-2">
      <Field label="Name">
        <input
          required
          value={values.name}
          onChange={(e) => onChange({ ...values, name: e.target.value })}
        />
      </Field>
      <Field label="Email">
        <input
          required
          type="email"
          value={values.email}
          onChange={(e) => onChange({ ...values, email: e.target.value })}
        />
      </Field>
      <Field label="Phone">
        <input
          required
          value={values.phone}
          onChange={(e) => onChange({ ...values, phone: e.target.value })}
        />
      </Field>
      <Field label="UM uniqname (optional)">
        <input
          value={values.uniqname}
          onChange={(e) => onChange({ ...values, uniqname: e.target.value })}
        />
      </Field>
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  return <span className={`pill status-${status}`}>{status.replaceAll("_", " ")}</span>;
}
