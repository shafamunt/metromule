-- Seed sample trips for the upcoming Fri/Sun cycle (relative placeholders updated by seed script if needed)
INSERT OR IGNORE INTO pantry_weeks (id, label, status, cutoff_at, deliver_date, notes)
VALUES (
  'pw_seed_1',
  'Week of launch',
  'open',
  datetime('now', '+5 days'),
  date('now', '+7 days'),
  'Al-Aqsa + Patel Brothers run. List exact items and preferred brands.'
);

INSERT OR IGNORE INTO trips (id, direction, depart_at, seats_total, seats_taken, price_cents, status, notes)
VALUES
  ('trip_fri_1', 'warren_to_aa', datetime('now', 'weekday 5', '+18 hours'), 3, 0, 1500, 'open', 'Friday evening Warren → Ann Arbor'),
  ('trip_sun_1', 'aa_to_warren', datetime('now', 'weekday 0', '+19 hours'), 3, 0, 1500, 'open', 'Sunday night Ann Arbor → Warren');
