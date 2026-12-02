export type Env = {
  TOKENS: KVNamespace;
  CACHE: KVNamespace;
  // The phone app's documents (days, tasks, settings) — SQLite-backed Durable Object.
  APPSTORE: DurableObjectNamespace;
  // Fitbit creds retained while the legacy provider still compiles.
  FITBIT_CLIENT_ID: string;
  FITBIT_CLIENT_SECRET: string;
  // Google Health API v4 OAuth credentials (set via `wrangler secret put`).
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  MCP_SHARED_SECRET: string;
  ALLOWED_CIDRS: string;
  // Optional: lets the phone app ask Claude directly (weigh-in comment, analysis).
  ANTHROPIC_API_KEY?: string;
};
