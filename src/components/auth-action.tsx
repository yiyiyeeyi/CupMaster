"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { authError } from "@/auth/auth-errors";
import { configureFirebase, firebaseCheckResetCode, firebaseConfirmReset, firebaseVerifyEmail } from "@/auth/firebase-identity";
import { resetPassword } from "@/auth/password-reset";
import type { AuthResult } from "@/auth/auth-types";
import type { FirebaseWebConfig } from "@/lib/firebase-config";

type Stage = "checking" | "form" | "saved" | "verified" | "invalid";

/**
 * 信裡的連結：
 * - Firebase：?mode=resetPassword|verifyEmail&oobCode=…
 * - Better Auth（以後換回自己寄信時）：?token=… 或 ?error=INVALID_TOKEN
 */
export function AuthAction({ firebase }: { firebase?: FirebaseWebConfig }) {
  useState(() => configureFirebase(firebase));
  const params = useSearchParams(); const router = useRouter();
  const mode = params.get("mode"), oobCode = params.get("oobCode"), token = params.get("token");
  const [stage, setStage] = useState<Stage>(() => oobCode && (mode === "resetPassword" || mode === "verifyEmail") ? "checking" : token && !params.get("error") ? "form" : "invalid");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null); const [saving, setSaving] = useState(false);
  const first = useRef<HTMLInputElement>(null), body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!oobCode || stage !== "checking") return;
    let live = true;
    const run = mode === "verifyEmail" ? firebaseVerifyEmail(oobCode).then((r) => r.ok ? "verified" as const : "invalid" as const) : firebaseCheckResetCode(oobCode).then((r) => { if (r.ok) setEmail(r.value); return r.ok ? "form" as const : "invalid" as const; });
    run.then((next) => { if (live) setStage(next); });
    return () => { live = false; };
  }, [mode, oobCode, stage]);
  useEffect(() => { if (stage === "form") window.setTimeout(() => first.current?.focus(), 400); }, [stage]);
  /* 鍵盤跳出來：表單跟著往上，不被蓋住（同登入頁） */
  useEffect(() => {
    const viewport = window.visualViewport; if (!viewport) return;
    const lift = () => { const keyboard = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop); if (body.current) body.current.style.transform = keyboard ? `translateY(${-keyboard}px)` : ""; };
    viewport.addEventListener("resize", lift); return () => viewport.removeEventListener("resize", lift);
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (saving) return;
    if (password.length < 8) { setError(authError("weak_password").message); return; }
    if (password !== confirm) { setError(authError("password_mismatch").message); return; }
    setSaving(true); setError(null);
    const result: AuthResult<null> = oobCode ? await firebaseConfirmReset(oobCode, password) : token ? await resetPassword(token, password, confirm) : { ok: false, error: authError("reset_link_invalid") };
    setSaving(false);
    if (result.ok) { setStage("saved"); return; }
    if (result.error.code === "reset_link_invalid") { setStage("invalid"); return; }
    setError(result.error.message);
  }
  return <main className="auth-page cm-lgn">
    <div className="cm-lgn-ph" aria-hidden="true"><Image src="/images/prepare-cover.jpg" alt="" fill priority unoptimized sizes="440px" /></div>
    <button className="cm-lgn-x" type="button" aria-label="關閉" onClick={() => router.replace("/")}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg></button>
    <p className="cm-lgn-br">CUPMASTER</p>
    <div className="cm-lgn-bd" ref={body}>
      {stage === "checking" ? <div className="cm-lgn-sent" role="status" aria-live="polite"><h1>稍等一下…</h1></div>
      : stage === "form" ? <form onSubmit={submit}>
        <h1>設定新密碼</h1>
        {email && <p className="cm-lgn-sub"><strong className="cm-lgn-who">{email}</strong></p>}
        {email && <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />}
        <label className="cm-lgn-fld"><span className="cm-sr">新密碼</span><input ref={first} autoComplete="new-password" minLength={8} placeholder="新密碼（至少 8 個字）" enterKeyHint="next" required type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <label className="cm-lgn-fld"><span className="cm-sr">確認新密碼</span><input autoComplete="new-password" minLength={8} placeholder="再輸入一次" enterKeyHint="go" required type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>
        <p className="cm-lgn-err" role="alert">{error ?? ""}</p>
        <button className="cm-lgn-bt e" disabled={saving} type="submit">{saving ? "儲存中…" : "儲存新密碼"}</button>
      </form>
      : stage === "saved" ? <div className="cm-lgn-sent" role="status" aria-live="polite">
        <h1>密碼改好了</h1>
        <Link className="cm-lgn-bt e cm-lgn-done" href="/auth?view=email" replace>去登入</Link>
      </div>
      : stage === "verified" ? <div className="cm-lgn-sent" role="status" aria-live="polite">
        <h1>Email 驗證好了</h1>
        <Link className="cm-lgn-bt e cm-lgn-done" href="/" replace>回到 CupMaster</Link>
      </div>
      : <div className="cm-lgn-sent" role="status" aria-live="polite">
        <h1>連結失效了</h1>
        <p className="cm-lgn-sub">{authError("reset_link_invalid").message}</p>
        <Link className="cm-lgn-bt e cm-lgn-done" href="/auth?view=email" replace>回到登入</Link>
      </div>}
    </div>
  </main>;
}
