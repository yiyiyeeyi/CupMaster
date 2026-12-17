import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { after } from "next/server";
import { betterAuth } from "better-auth";
import { Pool } from "pg";
import { getEmailConfig, passwordResetEmail, sendEmail, type EmailConfig } from "./email";
import { firebaseBridge } from "./firebase-bridge";
import { getFirebaseWebConfig } from "./firebase-config";

declare global {
  interface CloudflareEnv {
    HYPERDRIVE?: { connectionString: string };
  }
}

export type GoogleOAuthConfig = { clientId: string; clientSecret: string };

/** Google sign-in is optional: it is on only when both server-side variables are set. */
export function getGoogleOAuthConfig(env: Record<string, string | undefined> = process.env): GoogleOAuthConfig | undefined {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}

/** 忘記密碼：用 Firebase 時由 Firebase 寄信；否則要有自己的寄信服務才開。 */
export function isPasswordResetEnabled(env: Record<string, string | undefined> = process.env) {
  return Boolean(getFirebaseWebConfig(env) || getEmailConfig(env));
}

export function buildAuth(database: Pool, secret: string, baseURL: string, google = getGoogleOAuthConfig(), email: EmailConfig | undefined = getEmailConfig(), firebaseProjectId: string | undefined = getFirebaseWebConfig()?.projectId, firebaseKeys?: Parameters<typeof firebaseBridge>[1]) {
  return betterAuth({
    database,
    secret,
    baseURL,
    advanced: { database: { generateId: "uuid" } },
    emailAndPassword: {
      // 設了 Firebase：Email＋密碼交給 Firebase，這裡的密碼登入關掉。沒設：用回 Better Auth 自己的密碼。
      enabled: !firebaseProjectId,
      requireEmailVerification: false,
      // 改了密碼，其他裝置上的登入一起登出。
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      ...(email && { sendResetPassword: ({ user, url }) => sendEmail(email, passwordResetEmail(user.email, user.name, url)) }),
    },
    // 刪除帳號：使用者自己在設定裡做。資料表都對 "user" on delete cascade，雲端紀錄一起刪掉；這台裝置上的紀錄不動。
    user: { deleteUser: { enabled: true } },
    plugins: firebaseProjectId ? [firebaseBridge(firebaseProjectId, firebaseKeys)] : [],
    // Google accounts link to an existing email account only when that account's email is verified
    // (Better Auth default requireLocalEmailVerified). Otherwise the callback returns error=account_not_linked.
    socialProviders: google ? { google: { clientId: google.clientId, clientSecret: google.clientSecret, prompt: "select_account" } } : {},
  });
}

let services: { auth: ReturnType<typeof buildAuth>; database: Pool } | undefined;

function getHyperdriveConnectionString() {
  try {
    // OpenNext provides this context inside a Worker request.
    const { env } = getCloudflareContext();
    return env.HYPERDRIVE?.connectionString;
  } catch {
    // Plain Next.js (next dev / next start) has no Cloudflare request context.
    return undefined;
  }
}

export function getServerServices() {
  const hyperdrive = getHyperdriveConnectionString();
  if (!hyperdrive && services) return services;
  const { DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL } = process.env;
  const connectionString = hyperdrive ?? DATABASE_URL;
  if (!connectionString || !BETTER_AUTH_SECRET || !BETTER_AUTH_URL) return undefined;
  const database = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 5000 });
  const result = { database, auth: buildAuth(database, BETTER_AUTH_SECRET, BETTER_AUTH_URL) };
  // Worker sockets are scoped to the request. Hyperdrive pools the origin connections.
  if (hyperdrive) after(() => database.end());
  else services = result;
  return result;
}
