export type AppUser = { id: string; email?: string; name?: string };
export type AppSession = { user: AppUser };
export type AuthEvent = "SIGNED_IN" | "SIGNED_OUT";

export type AuthModeStatus = "loading" | "local" | "authenticated" | "error";
export type AuthErrorCode = "invalid_email" | "weak_password" | "password_mismatch" | "invalid_credentials" | "email_not_confirmed" | "email_already_registered" | "rate_limited" | "network_error" | "cloud_unavailable" | "session_unavailable" | "profile_bootstrap_failed" | "confirmation_resend_failed" | "google_unavailable" | "google_account_not_linked" | "google_sign_in_failed" | "reset_link_invalid" | "reset_unavailable" | "password_account_not_linked" | "unknown_auth_error";
export type AuthError = { code: AuthErrorCode; message: string };
export type AuthResult<T> = { ok: true; value: T } | { ok: false; error: AuthError };
export type AuthCredentials = { email: string; password: string };
export type SignUpCredentials = AuthCredentials & { confirmPassword: string; displayName?: string };
export type SignUpOutcome = { user: AppUser | null; session: AppSession | null; needsEmailConfirmation: boolean };
export type AuthState = { status: AuthModeStatus; user: AppUser | null; session: AppSession | null; error: AuthError | null; notice: string | null; profileBootstrap: "idle" | "ready" | "missing" | "error" };
export const initialAuthState: AuthState = { status: "loading", user: null, session: null, error: null, notice: null, profileBootstrap: "idle" };
