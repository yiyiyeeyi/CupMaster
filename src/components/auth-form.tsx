"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { mapOAuthCallbackError } from "@/auth/auth-errors";
import { getSafeNextRoute } from "@/auth/safe-next-route";
import { getResendErrorMessage, initialAuthFormState, toConfirmationSent, toResendError, toResendSent, toResendSubmitting, toSignIn, toSignUp, type AuthFormState } from "@/auth/auth-form-state";
import { NicknameForm } from "./nickname-form";
import { nicknameSchema } from "@/auth/profile-nickname";
import { useAuth } from "./auth-provider";
import { requestPasswordReset } from "@/auth/password-reset";
import { configureFirebase } from "@/auth/firebase-identity";
import type { FirebaseWebConfig } from "@/lib/firebase-config";

export function AuthForm({ googleEnabled = false, resetEnabled = false, firebase }: { googleEnabled?: boolean; resetEnabled?: boolean; firebase?: FirebaseWebConfig }) {
  useState(() => configureFirebase(firebase));
  const auth = useAuth(); const router = useRouter(); const params = useSearchParams();
  const [nickname, setNickname] = useState("");
  const [state, setState] = useState<AuthFormState>(initialAuthFormState); const [submitting, setSubmitting] = useState(false);
  const confirmationHeading = useRef<HTMLHeadingElement>(null); const emailInput = useRef<HTMLInputElement>(null); const resendInFlight = useRef(false);
  const [googlePending, setGooglePending] = useState(false);
  const [view, setView] = useState<"home" | "email" | "forgot" | "sent">(() => params.get("view") === "email" ? "email" : "home");
  const [resetSending, setResetSending] = useState(false); const [resetError, setResetError] = useState<string | null>(null); const [resent, setResent] = useState(false);
  const sheet = useRef<HTMLElement>(null), body = useRef<HTMLDivElement>(null), drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  /* 鍵盤跳出來：表單跟著往上，不被蓋住 */
  useEffect(() => {
    const viewport = window.visualViewport; if (!viewport) return;
    const lift = () => { const keyboard = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop); if (body.current) body.current.style.transform = keyboard ? `translateY(${-keyboard}px)` : ""; };
    viewport.addEventListener("resize", lift); return () => viewport.removeEventListener("resize", lift);
  }, []);
  function openEmail() { setView("email"); window.setTimeout(() => emailInput.current?.focus(), 60); }
  const [googleError, setGoogleError] = useState<string | null>(() => mapOAuthCallbackError(params.get("error"))?.message ?? null);
  async function continueWithGoogle() {
    if (googlePending) return; setGooglePending(true); setGoogleError(null);
    const result = await auth.signInWithGoogle(getSafeNextRoute(params.get("next")));
    // On success the browser is already leaving for Google; only failures come back here.
    if (!result.ok) { setGooglePending(false); setGoogleError(result.error.message); }
  }
  useEffect(() => { if (state.type === "confirmation_sent") confirmationHeading.current?.focus(); }, [state.type]);
  function updateEmail(email: string) { setState((current) => current.type === "confirmation_sent" ? current : { ...current, email }); }
  function updatePassword(password: string) { setState((current) => current.type === "sign_in" || current.type === "sign_up" ? { ...current, password } : current); }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (state.type === "sign_up" && !nicknameSchema.safeParse(nickname).success) { setState({ ...state, error: "暱稱需為 2–40 個字" }); return; } if (submitting || state.type === "confirmation_sent") return; setSubmitting(true);
    const submitted = state.type === "sign_in" ? await auth.signIn({ email: state.email.trim(), password: state.password }) : await auth.signUp({ email: state.email.trim(), password: state.password, confirmPassword: state.confirmPassword, displayName: nickname.trim() });
    setSubmitting(false);
    if (!submitted.ok) { setState((current) => current.type === "confirmation_sent" ? current : { ...current, error: submitted.error.message }); return; }
    if (state.type === "sign_up" && "needsEmailConfirmation" in submitted.value && submitted.value.needsEmailConfirmation) { setState(toConfirmationSent(state.email)); return; }
    await auth.refreshSession();
  }
  async function resend() {
    if (state.type !== "confirmation_sent" || resendInFlight.current) return; resendInFlight.current = true; const pending = toResendSubmitting(state); setState(pending);
    const result = await auth.resendSignupConfirmation(state.email); resendInFlight.current = false;
    setState(result.ok ? toResendSent(pending) : toResendError(pending, result.error.code, getResendErrorMessage(result.error)));
  }
  function openForgot() { setResetError(null); setView("forgot"); window.setTimeout(() => emailInput.current?.focus(), 60); }
  async function sendReset(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault(); if (resetSending || state.type === "confirmation_sent") return;
    setResetSending(true); setResetError(null);
    const result = await requestPasswordReset(state.email);
    setResetSending(false);
    if (!result.ok) { setResetError(result.error.message); return; }
    if (view === "sent") setResent(true); else { setResent(false); setView("sent"); }
  }
  function switchToSignIn() { setState((current) => toSignIn(current)); window.setTimeout(() => emailInput.current?.focus(), 0); }
  function switchToSignUp() { setState((current) => toSignUp(current)); window.setTimeout(() => emailInput.current?.focus(), 0); }
  if (auth.status === "authenticated") return <NicknameForm key={auth.user?.id} next={getSafeNextRoute(params.get("next"))} />;
  if (state.type === "confirmation_sent") return <main className="auth-page confirmation-page"><Link className="wordmark" href="/">CupMaster</Link><section className="confirmation-card" aria-live="polite" role="status"><span aria-hidden="true" className="confirmation-mark">✓</span><p className="eyebrow">Account created</p><h1 ref={confirmationHeading} tabIndex={-1}>Check your email</h1><p>We sent a confirmation link to:</p><strong className="confirmation-email">{state.email}</strong><p className="lead">Open the email and click the confirmation link. After confirming your account, return here and sign in.</p>{state.resendMessage && <p className={state.resendStatus === "error" ? "field-error" : "notice"} role={state.resendStatus === "error" ? "alert" : "status"}>{state.resendMessage}</p>}<div className="confirmation-actions"><button className="primary-button" onClick={switchToSignIn} type="button">Back to Sign in</button><button className="secondary-button" disabled={state.resendStatus === "submitting"} onClick={() => void resend()} type="button">{state.resendStatus === "submitting" ? "Resending…" : "Resend confirmation email"}</button><button className="text-button" onClick={switchToSignUp} type="button">Change email</button><button className="text-button" onClick={() => { auth.continueLocally(); router.replace("/"); }} type="button">Continue locally</button></div></section><p className="auth-boundary">Cloud sync is not enabled yet. Local mode remains fully available.</p></main>;
  const isSignIn = state.type === "sign_in";
  const leaveLocally = () => { auth.continueLocally(); router.replace("/"); };
  const busy = auth.status === "loading" || auth.status === "error";
  function leave() { if (window.history.length > 1) router.back(); else router.replace("/"); }
  /** 收回去：整頁往下滑出去再離開（原型 me.js login close）。 */
  function slideAway(velocity = 0) {
    const page = sheet.current; if (!page || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { leave(); return; }
    const from = page.style.transform || "translateY(0)";
    page.animate([{ transform: from }, { transform: "translateY(100%)" }], { duration: Math.max(220, 420 - velocity * 120), easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" }).finished.then(leave, leave);
  }
  /** 照片那一半可以往下拉收回。 */
  function dragStart(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return; drag.current = { y: event.clientY, t: performance.now(), dy: 0 }; event.currentTarget.setPointerCapture(event.pointerId);
  }
  function dragMove(event: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current, page = sheet.current; if (!d || !page) return;
    d.dy = Math.max(0, event.clientY - d.y); page.style.transform = `translateY(${d.dy}px)`;
  }
  function dragEnd() {
    const d = drag.current, page = sheet.current; drag.current = null; if (!d || !page) return;
    const velocity = d.dy / Math.max(16, performance.now() - d.t);
    if (d.dy > page.offsetHeight * .25 || velocity > 1.2) { slideAway(velocity); return; }
    page.animate([{ transform: `translateY(${d.dy}px)` }, { transform: "translateY(0)" }], { duration: 380, easing: "cubic-bezier(.2,.9,.25,1.2)" });
    page.style.transform = "";
  }
  return <main className="auth-page cm-lgn" ref={sheet}>
    <div className="cm-lgn-ph" aria-hidden="true" onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}><Image src="/images/prepare-cover.jpg" alt="" fill priority unoptimized sizes="440px" /></div>
    <button className="cm-lgn-x" type="button" aria-label="關閉" onClick={() => slideAway()}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg></button>
    <p className="cm-lgn-br">CUPMASTER</p>
    <div className="cm-lgn-bd" ref={body}>
      {view === "home" ? <>
        <h1>慢慢沖，<br />好好記。</h1>
        <p className="cm-lgn-sub">登入後，你的日誌、配方和豆櫃會跟著你。</p>
        {auth.status === "error" && <p className="cm-lgn-err" role="status">現在連不上帳號服務，可以先不登入。</p>}
        {googleEnabled && <button className="cm-lgn-bt g" disabled={googlePending || busy} onClick={() => void continueWithGoogle()} type="button"><svg aria-hidden="true" viewBox="0 0 48 48"><path d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" fill="#FFC107"/><path d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" fill="#FF3D00"/><path d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" fill="#4CAF50"/><path d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" fill="#1976D2"/></svg>{googlePending ? "前往 Google…" : "用 Google 繼續"}</button>}
        {googleError && <p className="cm-lgn-err" role="alert">{googleError}</p>}
        <button className={`cm-lgn-bt e${googleEnabled ? "" : " first"}`} type="button" onClick={openEmail}>用 Email 繼續</button>
        <button className="cm-lgn-later" type="button" onClick={leaveLocally}>先不登入，紀錄只存在這支手機</button>
      </> : view === "forgot" ? <form onSubmit={sendReset}>
        <h1>重設密碼</h1>
        <label className="cm-lgn-fld"><span className="cm-sr">Email</span><input autoComplete="email" inputMode="email" enterKeyHint="send" placeholder="you@example.com" onChange={(event) => updateEmail(event.target.value)} ref={emailInput} required type="email" value={state.email} /></label>
        <p className="cm-lgn-err" role="alert">{resetError ?? ""}</p>
        <button className="cm-lgn-bt e" disabled={resetSending} type="submit">{resetSending ? "寄送中…" : "寄重設連結"}</button>
        <button className="cm-lgn-back" type="button" onClick={() => setView("email")}>‹ 回到登入</button>
      </form> : view === "sent" ? <div className="cm-lgn-sent" role="status" aria-live="polite">
        <h1>去收信</h1>
        <p className="cm-lgn-sub">重設連結寄到 <strong>{state.email.trim()}</strong></p>
        <p className="cm-lgn-err" role="alert">{resetError ?? ""}</p>
        <button className="cm-lgn-bt e" type="button" onClick={() => setView("email")}>回到登入</button>
        <button className="cm-lgn-later" type="button" disabled={resetSending || resent} onClick={() => void sendReset()}>{resetSending ? "寄送中…" : resent ? "已經再寄一封了" : "沒收到？再寄一次"}</button>
      </div> : <form onSubmit={submit} noValidate={false}>
        <h1>{isSignIn ? "用 Email" : "建立帳號"}</h1>
        <p className="cm-lgn-sub">{isSignIn ? "還沒有帳號？" : "已經有帳號了？"}<button type="button" className="cm-lgn-sw" onClick={isSignIn ? switchToSignUp : switchToSignIn}>{isSignIn ? "註冊一個" : "改成登入"}</button></p>
        {!isSignIn && <label className="cm-lgn-fld"><span className="cm-sr">暱稱</span><input autoComplete="nickname" required minLength={2} maxLength={40} placeholder="暱稱" value={nickname} onChange={event => setNickname(event.target.value)} /></label>}
        <label className="cm-lgn-fld"><span className="cm-sr">Email</span><input autoComplete="email" inputMode="email" enterKeyHint="next" placeholder="you@example.com" onChange={(event) => updateEmail(event.target.value)} ref={emailInput} required type="email" value={state.email} /></label>
        <label className="cm-lgn-fld"><span className="cm-sr">密碼</span><input autoComplete={isSignIn ? "current-password" : "new-password"} minLength={8} placeholder={isSignIn ? "密碼" : "密碼（至少 8 個字）"} enterKeyHint={isSignIn ? "go" : "next"} onChange={(event) => updatePassword(event.target.value)} required type="password" value={state.password} /></label>
        {isSignIn && resetEnabled && <button type="button" className="cm-lgn-fg" onClick={openForgot}>忘記密碼？</button>}
        {state.type === "sign_up" && <label className="cm-lgn-fld"><span className="cm-sr">確認密碼</span><input autoComplete="new-password" minLength={8} placeholder="再輸入一次密碼" enterKeyHint="go" onChange={(event) => setState((current) => current.type === "sign_up" ? { ...current, confirmPassword: event.target.value } : current)} required type="password" value={state.confirmPassword} /></label>}
        <p className="cm-lgn-err" role="alert">{state.error ?? ""}</p>
        <button className="cm-lgn-bt e" disabled={submitting || busy} type="submit">{submitting ? "處理中…" : isSignIn ? "登入" : "註冊"}</button>
        <button className="cm-lgn-back" type="button" onClick={() => setView("home")}>‹ 其他方式</button>
      </form>}
    </div>
  </main>;
}
