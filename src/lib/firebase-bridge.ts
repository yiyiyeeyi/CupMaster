import "server-only";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import * as z from "zod";

const FIREBASE_KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

export type FirebaseClaims = { uid: string; email: string; emailVerified: boolean };

/** 驗證 Firebase ID token（Google 的公開金鑰、發行者、對象都要對）。 */
export async function verifyFirebaseIdToken(idToken: string, projectId: string, keys: JWTVerifyGetKey = FIREBASE_KEYS): Promise<FirebaseClaims> {
  const { payload } = await jwtVerify(idToken, keys, { issuer: `https://securetoken.google.com/${projectId}`, audience: projectId, algorithms: ["RS256"] });
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!payload.sub || !email) throw new Error("Firebase token has no user or email");
  if (typeof payload.auth_time === "number" && payload.auth_time * 1000 > Date.now() + 60_000) throw new Error("Firebase token auth_time is in the future");
  return { uid: payload.sub, email, emailVerified: payload.email_verified === true };
}

/**
 * 用 Firebase 登入成功後，換成 CupMaster 自己的登入狀態（Better Auth session，存在 Neon）。
 * 使用者表、資料、Google 登入都不變；Firebase 只是「確認密碼」和「寄信」的地方。
 */
/** keys 只給測試換成本機金鑰；正式環境一律用 Google 的公開金鑰。 */
export function firebaseBridge(projectId: string, keys: JWTVerifyGetKey = FIREBASE_KEYS) {
  return {
    id: "firebase-bridge",
    endpoints: {
      firebaseSession: createAuthEndpoint("/firebase/session", {
        method: "POST",
        body: z.object({ idToken: z.string().min(20).max(4096), name: z.string().trim().max(40).optional() }),
      }, async (ctx) => {
        let claims: FirebaseClaims;
        try { claims = await verifyFirebaseIdToken(ctx.body.idToken, projectId, keys); }
        catch { throw APIError.from("UNAUTHORIZED", { message: "Invalid Firebase token", code: "INVALID_FIREBASE_TOKEN" }); }
        const adapter = ctx.context.internalAdapter;
        const found = await adapter.findUserByEmail(claims.email, { includeAccounts: true });
        let user = found?.user;
        if (!user) {
          user = await adapter.createUser({ email: claims.email, emailVerified: claims.emailVerified, name: ctx.body.name ?? "" }, { method: "firebase" });
          await adapter.createAccount({ userId: user.id, providerId: "firebase", accountId: claims.uid });
        } else {
          const linked = found!.accounts.find((account) => account.providerId === "firebase");
          // 同一個 Email 已經有帳號（例如先用 Google 登入過）：Email 驗證過才接上，免得別人用沒驗證的 Email 冒用。
          if (!linked || linked.accountId !== claims.uid) {
            if (!claims.emailVerified) throw APIError.from("FORBIDDEN", { message: "Verify this email before linking it", code: "ACCOUNT_NOT_LINKED" });
            if (linked) await adapter.updateAccount(linked.id, { accountId: claims.uid });
            else await adapter.linkAccount({ userId: user.id, providerId: "firebase", accountId: claims.uid });
          }
          if (claims.emailVerified && !user.emailVerified) user = (await adapter.updateUser(user.id, { emailVerified: true })) ?? user;
        }
        const session = await adapter.createSession(user.id);
        await setSessionCookie(ctx, { session, user });
        return ctx.json({ user: { id: user.id, email: user.email, name: user.name } });
      }),
    },
  } satisfies BetterAuthPlugin;
}
