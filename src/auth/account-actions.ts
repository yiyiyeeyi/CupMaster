"use client";

import { createAuthClient } from "better-auth/client";

/** 設定裡的帳號動作：改密碼、刪除帳號。錯誤直接回中文一句話。 */
const client = createAuthClient();
export type AccountResult = { ok: true } | { ok: false; message: string };

const messageFor = (error: { code?: string; status?: number }): string => {
  switch (error.code) {
    case "INVALID_PASSWORD": return "密碼不對，再試一次。";
    case "PASSWORD_TOO_SHORT": return "新密碼至少 8 個字。";
    case "PASSWORD_TOO_LONG": return "新密碼太長了。";
    case "CREDENTIAL_ACCOUNT_NOT_FOUND": return "這個帳號是用 Google 登入的，沒有密碼。";
    case "SESSION_EXPIRED": return "為了安全，請先登出再登入一次，再來刪除。";
    default: return error.status === 429 ? "試太多次了，稍等一下再試。" : "現在連不上帳號服務，稍後再試。";
  }
};

/** 這個帳號有沒有密碼（用 Email 註冊的才有）；查不到就當作不知道。 */
export async function hasPassword(): Promise<boolean | null> {
  try {
    const { data, error } = await client.listAccounts();
    if (error || !data) return null;
    return data.some(account => account.providerId === "credential");
  } catch { return null; }
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<AccountResult> {
  if (newPassword.length < 8) return { ok: false, message: "新密碼至少 8 個字。" };
  try {
    const { error } = await client.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
    return error ? { ok: false, message: messageFor(error) } : { ok: true };
  } catch { return { ok: false, message: messageFor({}) }; }
}

/** 刪除帳號和雲端上的所有紀錄。用 Email 的帳號要輸入密碼；Google 帳號要是最近登入的。 */
export async function deleteAccount(password?: string): Promise<AccountResult> {
  try {
    const { error } = await client.deleteUser(password ? { password } : {});
    return error ? { ok: false, message: messageFor(error) } : { ok: true };
  } catch { return { ok: false, message: messageFor({}) }; }
}
