import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet } from "jose";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: () => undefined }));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => { throw new Error("no context"); } }));

/** 需要一個已跑過 migration 的測試資料庫：CUPMASTER_TEST_DATABASE_URL=postgres://… */
const url = process.env.CUPMASTER_TEST_DATABASE_URL;
const projectId = "demo-cupmaster";
const base = "http://localhost:3000";

describe.skipIf(!url)("Firebase → CupMaster session bridge", () => {
  let pool: Pool; let auth: Awaited<ReturnType<typeof import("./auth")["buildAuth"]>>;
  let sign: (claims: Record<string, unknown>, issuer?: string) => Promise<string>;
  const stamp = Date.now();
  const post = (path: string, body: unknown, cookie?: string) => auth.handler(new Request(`${base}/api/auth${path}`, { method: "POST", headers: { origin: base, "content-type": "application/json", ...(cookie && { cookie }) }, body: JSON.stringify(body) }));
  beforeAll(async () => {
    const { buildAuth } = await import("./auth");
    const { privateKey, publicKey } = await generateKeyPair("RS256");
    const jwk = { ...(await exportJWK(publicKey)), kid: "test", alg: "RS256" };
    sign = (claims, issuer = `https://securetoken.google.com/${projectId}`) => new SignJWT({ auth_time: Math.floor(Date.now() / 1000), ...claims }).setProtectedHeader({ alg: "RS256", kid: "test" }).setIssuer(issuer).setAudience(projectId).setIssuedAt().setExpirationTime("1h").sign(privateKey);
    pool = new Pool({ connectionString: url });
    auth = buildAuth(pool, "test-secret-test-secret-test-secret-1234", base, undefined, undefined, projectId, createLocalJWKSet({ keys: [jwk] }));
  });
  afterAll(async () => { await pool?.query(`delete from "user" where email like '%@bridge-${stamp}.test'`); await pool?.end(); });

  it("rejects a token that is not signed by Firebase for this project", async () => {
    expect((await post("/firebase/session", { idToken: "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJl" })).status).toBe(401);
    const wrongProject = await sign({ sub: "u0", email: `x@bridge-${stamp}.test` }, "https://securetoken.google.com/other");
    expect((await post("/firebase/session", { idToken: wrongProject })).status).toBe(401);
  });

  it("creates the user in Neon on first sign-in and returns a working session cookie", async () => {
    const email = `new@bridge-${stamp}.test`;
    const response = await post("/firebase/session", { idToken: await sign({ sub: "fb-new", email, email_verified: false }), name: "小杯" });
    expect(response.status).toBe(200);
    const cookie = response.headers.get("set-cookie")!.split(";")[0];
    const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
    expect(session?.user.email).toBe(email);
    expect(session?.user.name).toBe("小杯");
    const again = await post("/firebase/session", { idToken: await sign({ sub: "fb-new", email }) });
    expect(again.status).toBe(200);
    const { rows } = await pool.query(`select count(*)::int as n from "user" where email = $1`, [email]);
    expect(rows[0].n).toBe(1);
  });

  it("links to an existing account only after the email is verified", async () => {
    const email = `google@bridge-${stamp}.test`;
    const ctx = await auth.$context;
    const user = await ctx.internalAdapter.createUser({ email, emailVerified: true, name: "G" }, { method: "oauth" });
    await ctx.internalAdapter.createAccount({ userId: user.id, providerId: "google", accountId: "g-1" });
    const unverified = await post("/firebase/session", { idToken: await sign({ sub: "fb-g", email, email_verified: false }) });
    expect(unverified.status).toBe(403);
    expect((await unverified.json()).code).toBe("ACCOUNT_NOT_LINKED");
    const verified = await post("/firebase/session", { idToken: await sign({ sub: "fb-g", email, email_verified: true }) });
    expect(verified.status).toBe(200);
    expect((await verified.json()).user.id).toBe(user.id);
  });

  it("turns off Better Auth's own password sign-in while Firebase handles passwords", async () => {
    const response = await post("/sign-in/email", { email: `new@bridge-${stamp}.test`, password: "12345678" });
    expect(response.status).toBeGreaterThanOrEqual(400);
  });
});
