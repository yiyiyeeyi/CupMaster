import type { AuthError, AuthErrorCode } from "./auth-types";
const messages: Record<AuthErrorCode, string> = {
  invalid_email: "Enter a valid email address.", weak_password: "Use a password with at least 8 characters.", password_mismatch: "The passwords do not match.", invalid_credentials: "The email or password is incorrect.", email_not_confirmed: "Confirm your email before signing in.", email_already_registered: "An account may already use this email. Try signing in instead.", rate_limited: "Too many attempts. Wait a moment and try again.", network_error: "Cloud authentication could not be reached. You can keep using CupMaster locally.", cloud_unavailable: "Cloud authentication is not configured. Local mode is still available.", session_unavailable: "The cloud session is unavailable. Local mode is still available.", profile_bootstrap_failed: "Your account is connected, but the cloud profile could not be prepared yet.", confirmation_resend_failed: "The confirmation email could not be resent. Try again shortly.", google_unavailable: "Google 登入還沒設定好，請先用 Email 登入。", google_account_not_linked: "這個 Email 已用密碼註冊過。請用 Email 和密碼登入。", google_sign_in_failed: "Google 登入沒有完成，請再試一次。", reset_link_invalid: "這個連結已經用過或過期了，請再寄一封。", reset_unavailable: "現在還不能寄重設信，請稍後再試。", password_account_not_linked: "這個 Email 已經用 Google 登入過。請先到信箱按驗證連結，或改用 Google 登入。", unknown_auth_error: "Authentication could not be completed. Try again or continue locally.",
};
export function authError(code: AuthErrorCode): AuthError { return { code, message: messages[code] }; }
export function mapBetterAuthError(error: { message?: string; status?: number; code?: string }): AuthError {
  const codes: Record<string, AuthErrorCode> = {
    CLOUD_UNAVAILABLE: "cloud_unavailable",
    INVALID_EMAIL: "invalid_email",
    INVALID_EMAIL_OR_PASSWORD: "invalid_credentials",
    PASSWORD_TOO_SHORT: "weak_password",
    USER_ALREADY_EXISTS: "email_already_registered",
    USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "email_already_registered",
    EMAIL_NOT_VERIFIED: "email_not_confirmed",
    FAILED_TO_GET_SESSION: "session_unavailable",
    PROVIDER_NOT_FOUND: "google_unavailable",
    INVALID_TOKEN: "reset_link_invalid",
    RESET_PASSWORD_DISABLED: "reset_unavailable",
  };
  return authError(codes[error.code ?? ""] ?? mapAuthErrorFallback(error).code);
}
/** Maps the ?error= code Better Auth adds when the Google redirect comes back with a failure. */
export function mapOAuthCallbackError(code: string | null | undefined): AuthError | null {
  if (!code) return null;
  if (code === "account_not_linked" || code === "email_doesn't_match" || code === "email_does_not_match") return authError("google_account_not_linked");
  if (code === "oauth_provider_not_found") return authError("google_unavailable");
  return authError("google_sign_in_failed");
}
function mapAuthErrorFallback(error: { message?: string; status?: number; code?: string } | null): AuthError { const text = `${error?.code ?? ""} ${error?.message ?? ""}`.toLowerCase(); if (error?.status === 429 || text.includes("rate limit")) return authError("rate_limited"); if (text.includes("email not confirmed")) return authError("email_not_confirmed"); if (text.includes("invalid login") || text.includes("invalid credential")) return authError("invalid_credentials"); if (text.includes("already registered") || text.includes("user already exists")) return authError("email_already_registered"); if (text.includes("weak password") || text.includes("password should")) return authError("weak_password"); if (text.includes("fetch") || text.includes("network") || text.includes("offline")) return authError("network_error"); return authError("unknown_auth_error"); }
