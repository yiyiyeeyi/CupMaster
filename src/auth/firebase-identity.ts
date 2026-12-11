"use client";

import type { Auth, User } from "firebase/auth";
import type { FirebaseWebConfig } from "@/lib/firebase-config";
import { authError, mapBetterAuthError } from "./auth-errors";
import type { AuthError, AuthErrorCode, AuthResult } from "./auth-types";

/** 頁面從伺服器拿到設定後交給這裡；沒有設定就代表 Email 登入走 Better Auth 自己的密碼。 */
let config: FirebaseWebConfig | undefined;
let instance: Promise<Auth> | undefined;
export function configureFirebase(next: FirebaseWebConfig | undefined) { if (next) config = next; }
export function firebaseEnabled() { return Boolean(config); }

/** 只在真的要登入時才載入 Firebase；登入狀態只放在記憶體，換完 CupMaster 的登入就丟掉。 */
function getFirebaseAuth(): Promise<Auth> {
  if (!config) return Promise.reject(new Error("Firebase is not configured"));
  const current = config;
  return instance ??= (async () => {
    const [{ getApps, initializeApp }, { initializeAuth, inMemoryPersistence }] = await Promise.all([import("firebase/app"), import("firebase/auth")]);
    const app = getApps()[0] ?? initializeApp(current);
    const auth = initializeAuth(app, { persistence: inMemoryPersistence });
    auth.languageCode = "zh-TW";
    return auth;
  })();
}

const firebaseCodes: Record<string, AuthErrorCode> = {
  "auth/invalid-credential": "invalid_credentials", "auth/invalid-login-credentials": "invalid_credentials", "auth/wrong-password": "invalid_credentials", "auth/user-not-found": "invalid_credentials", "auth/user-disabled": "invalid_credentials",
  "auth/email-already-in-use": "email_already_registered", "auth/invalid-email": "invalid_email", "auth/missing-email": "invalid_email", "auth/weak-password": "weak_password", "auth/missing-password": "weak_password", "auth/password-does-not-meet-requirements": "weak_password",
  "auth/too-many-requests": "rate_limited", "auth/network-request-failed": "network_error",
  "auth/expired-action-code": "reset_link_invalid", "auth/invalid-action-code": "reset_link_invalid",
  "auth/operation-not-allowed": "cloud_unavailable", "auth/configuration-not-found": "cloud_unavailable", "auth/invalid-api-key": "cloud_unavailable", "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "cloud_unavailable",
};
export function mapFirebaseError(error: unknown): AuthError {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "";
  return authError(firebaseCodes[code] ?? "unknown_auth_error");
}

class ExchangeError extends Error { constructor(readonly error: AuthError) { super(error.message); } }

async function attempt<T>(run: (auth: Auth) => Promise<T>): Promise<AuthResult<T>> {
  try { return { ok: true, value: await run(await getFirebaseAuth()) }; }
  catch (error) { return { ok: false, error: error instanceof ExchangeError ? error.error : mapFirebaseError(error) }; }
}

/** 拿 Firebase 的 ID token 跟伺服器換成 CupMaster 的登入（cookie）。 */
async function exchange(auth: Auth, user: User, name?: string) {
  try {
    const response = await fetch("/api/auth/firebase/session", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken: await user.getIdToken(), ...(name && { name }) }) });
    if (!response.ok) {
      const body = await response.json().catch(() => ({})) as { code?: string; message?: string };
      throw new ExchangeError(body.code === "ACCOUNT_NOT_LINKED" ? authError("password_account_not_linked") : mapBetterAuthError({ ...body, status: response.status }));
    }
  } finally {
    const { signOut } = await import("firebase/auth");
    await signOut(auth).catch(() => undefined);
  }
}

export function firebaseSignIn(email: string, password: string) {
  return attempt(async (auth) => {
    const { signInWithEmailAndPassword } = await import("firebase/auth");
    const credential = await signInWithEmailAndPassword(auth, email, password);
    await exchange(auth, credential.user);
    return null;
  });
}

/** 註冊：建立帳號、寄驗證信（寄不出去也不擋註冊）、登入。 */
export function firebaseSignUp(email: string, password: string, name?: string) {
  return attempt(async (auth) => {
    const { createUserWithEmailAndPassword, sendEmailVerification } = await import("firebase/auth");
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await sendEmailVerification(credential.user, { url: `${window.location.origin}/auth?view=email` }).catch(() => undefined);
    await exchange(auth, credential.user, name);
    return null;
  });
}

export function firebaseSendReset(email: string) {
  return attempt(async (auth) => {
    const { sendPasswordResetEmail } = await import("firebase/auth");
    await sendPasswordResetEmail(auth, email, { url: `${window.location.origin}/auth?view=email` }).catch((error: { code?: string }) => {
      // 不讓別人用這裡查出某個 Email 有沒有註冊。
      if (error?.code === "auth/user-not-found") return; throw error;
    });
    return null;
  });
}

/** 信裡的連結（mode=resetPassword）：先確認連結還有效，拿到是哪個 Email。 */
export function firebaseCheckResetCode(oobCode: string) {
  return attempt(async (auth) => { const { verifyPasswordResetCode } = await import("firebase/auth"); return verifyPasswordResetCode(auth, oobCode); });
}
export function firebaseConfirmReset(oobCode: string, newPassword: string) {
  return attempt(async (auth) => { const { confirmPasswordReset } = await import("firebase/auth"); await confirmPasswordReset(auth, oobCode, newPassword); return null; });
}
/** 信裡的連結（mode=verifyEmail）。 */
export function firebaseVerifyEmail(oobCode: string) {
  return attempt(async (auth) => { const { applyActionCode } = await import("firebase/auth"); await applyActionCode(auth, oobCode); return null; });
}
