"use client";
import Link from "next/link";
import { useAuth } from "./auth-provider";
import { DiscoveryPreferencesCard } from "./discovery-preferences-card";
import "./me-v46.css";

/** 設定：帳號、資料搬移、探索偏好。帳號狀態照實說：登入不等於同步。 */
export function MeSettings() {
  const auth = useAuth();
  const signedIn = auth.status === "authenticated";
  return <main className="cm-set">
    <nav className="cm-set-top"><Link href="/me">‹ 我</Link></nav>
    <h1>設定</h1>

    <section className="cm-set-sec" aria-labelledby="cm-set-acc">
      <h2 id="cm-set-acc">帳號</h2>
      <div className="cm-set-rows">
        {auth.status === "loading" ? <p role="status">正在確認帳號…</p>
          : signedIn ? <>
            <div><span>已登入<small>{auth.user?.email}</small></span></div>
            {auth.profileBootstrap === "error" && <p className="is-danger">雲端資料還沒準備好，之後可以再試一次；你仍然是登入狀態。</p>}
            <Link href={auth.profileBootstrap === "ready" ? "/migration" : "/auth?next=/me/settings"}><span>{auth.profileBootstrap === "ready" ? "把這台裝置的紀錄搬上去" : "填暱稱／重試"}<small>{auth.profileBootstrap === "ready" ? "先看一遍要搬哪些，再決定。" : "完成之後就能搬資料。"}</small></span><span aria-hidden="true">›</span></Link>
            <button type="button" className="is-danger" onClick={() => void auth.signOut()}>登出</button>
          </> : <Link href="/auth?next=/me/settings"><span>登入或註冊<small>換了手機，日誌和配方都還在。</small></span><span aria-hidden="true">›</span></Link>}
      </div>
      <p className="cm-set-note">{signedIn ? "目前紀錄仍存在這台裝置；自動同步還在做。" : "沒登入也能用，紀錄只存在這台裝置。"}</p>
    </section>

    <section className="cm-set-sec" aria-label="探索偏好"><DiscoveryPreferencesCard /></section>
  </main>;
}
