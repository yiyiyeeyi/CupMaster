import "server-only";
import { betterAuth } from "better-auth";
import { Pool } from "pg";

export type GoogleOAuthConfig = { clientId: string; clientSecret: string };

/** Google sign-in is optional: it is on only when both server-side variables are set. */
export function getGoogleOAuthConfig(env: Record<string, string | undefined> = process.env): GoogleOAuthConfig | undefined {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}

export function buildAuth(database: Pool, secret: string, baseURL: string, google = getGoogleOAuthConfig()) {
  return betterAuth({
    database,
    secret,
    baseURL,
    advanced: { database: { generateId: "uuid" } },
    emailAndPassword: { enabled: true, requireEmailVerification: false },
    // Google accounts link to an existing email account only when that account's email is verified
    // (Better Auth default requireLocalEmailVerified). Otherwise the callback returns error=account_not_linked.
    socialProviders: google ? { google: { clientId: google.clientId, clientSecret: google.clientSecret, prompt: "select_account" } } : {},
  });
}

let services: { auth: ReturnType<typeof buildAuth>; database: Pool } | undefined;

export function getServerServices() {
  if (services) return services;
  const { DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL } = process.env;
  if (!DATABASE_URL || !BETTER_AUTH_SECRET || !BETTER_AUTH_URL) return undefined;
  const database = new Pool({ connectionString: DATABASE_URL, max: 5, connectionTimeoutMillis: 5000 });
  services = { database, auth: buildAuth(database, BETTER_AUTH_SECRET, BETTER_AUTH_URL) };
  return services;
}
