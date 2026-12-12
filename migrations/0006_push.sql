-- Also bootstrapped automatically by the API on existing deployments.
-- The private signing key remains in D1, never in the manifest or frontend.
CREATE TABLE IF NOT EXISTS push_config (
  id INTEGER PRIMARY KEY CHECK(id=1),
  public_key TEXT NOT NULL,
  private_jwk TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  language TEXT NOT NULL,
  owner TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
