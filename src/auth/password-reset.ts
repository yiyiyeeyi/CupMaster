"use client";

import { createAuthClient } from "better-auth/client";
import { authError, mapBetterAuthError } from "./auth-errors";
import type { AuthResult } from "./auth-types";
import { firebaseEnabled, firebaseSendReset } from "./firebase-identity";

const client = createAuthClient();
const emailSchema = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 寄重設連結。不管這個 Email 有沒有註冊，成功時都回一樣的結果，不洩漏帳號是否存在。 */
export async function requestPasswordReset(email: string): Promise<AuthResult<null>> {
  const trimmed = email.trim();
  if (!emailSchema.test(trimmed)) return { ok: false, error: authError("invalid_email") };
  if (firebaseEnabled()) return firebaseSendReset(trimmed);
  try {
    const { error } = await client.requestPasswordReset({ email: trimmed, redirectTo: `${window.location.origin}/auth/action` });
    return error ? { ok: false, error: mapBetterAuthError(error) } : { ok: true, value: null };
  } catch {
    return { ok: false, error: authError("network_error") };
  }
}

export async function resetPassword(token: string, newPassword: string, confirmPassword: string): Promise<AuthResult<null>> {
  if (newPassword.length < 8) return { ok: false, error: authError("weak_password") };
  if (newPassword !== confirmPassword) return { ok: false, error: authError("password_mismatch") };
  try {
    const { error } = await client.resetPassword({ newPassword, token });
    return error ? { ok: false, error: mapBetterAuthError(error) } : { ok: true, value: null };
  } catch {
    return { ok: false, error: authError("network_error") };
  }
}
