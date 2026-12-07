import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { getGoogleOAuthConfig } from "@/lib/auth";
import "./auth.css";
export const metadata: Metadata = { title: "Account" };
export default function AuthPage() { return <Suspense fallback={<main className="route-loading"><p>Preparing account options…</p></main>}><AuthForm googleEnabled={Boolean(getGoogleOAuthConfig())} /></Suspense>; }
