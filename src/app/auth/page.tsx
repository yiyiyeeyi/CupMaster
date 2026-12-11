import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { getGoogleOAuthConfig, isPasswordResetEnabled } from "@/lib/auth";
import { getFirebaseWebConfig } from "@/lib/firebase-config";
import "./auth.css";
export const metadata: Metadata = { title: "Account" };
// 讀伺服器設定決定要不要顯示 Google 鈕、忘記密碼：每次請求才讀，不在建置時寫死。
export const dynamic = "force-dynamic";
export default function AuthPage() { return <Suspense fallback={<main className="route-loading"><p>Preparing account options…</p></main>}><AuthForm googleEnabled={Boolean(getGoogleOAuthConfig())} resetEnabled={isPasswordResetEnabled()} firebase={getFirebaseWebConfig()} /></Suspense>; }
