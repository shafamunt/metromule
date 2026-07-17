// Augment wrangler-generated Env with secrets from .dev.vars / wrangler secret
interface Env {
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
}
