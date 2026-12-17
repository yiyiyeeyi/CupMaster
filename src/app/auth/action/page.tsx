import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthAction } from "@/components/auth-action";
import { getFirebaseWebConfig } from "@/lib/firebase-config";
import "../auth.css";
export const metadata: Metadata = { title: "CupMaster" };
export const dynamic = "force-dynamic";
/** 信裡的連結都回到這裡：設新密碼、驗證 Email。 */
export default function AuthActionPage() { return <Suspense fallback={<main className="route-loading" />}><AuthAction firebase={getFirebaseWebConfig()} /></Suspense>; }
