import { Suspense } from "react";
import { DiscoveryPreferencesProvider } from "@/components/discovery-preferences-provider";
import { PreparationMigration } from "@/components/preparation-migration";
import type { Metadata, Viewport } from "next";
import { BottomNavigation } from "@/components/bottom-navigation";
import { TouchActive } from "@/components/touch-active";
import { PageTransition } from "@/components/page-transition";
import { EdgeSwipeBack } from "@/components/edge-swipe-back";
import { KeyboardState } from "@/components/keyboard-state";
import { OpeningSplash, OPENING_SCRIPT } from "@/components/opening-splash";
import { ProfileProvider } from "@/components/profile-provider";
import { AuthProvider } from "@/components/auth-provider";
import { CloudSyncRunner } from "@/components/cloud-sync-runner";
import "../../design/base-ui/tokens.css";
import "../../design/base-ui/components.css";
import "./fonts.css";
import "./globals.css";
import "./theme-dark.css";
import "./press.css";
export const metadata: Metadata = { title: { default: "CupMaster", template: "%s · CupMaster" }, description: "AI 手沖咖啡教練 PWA", icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }, { url: "/favicon.ico", sizes: "any" }], apple: "/apple-touch-icon-180.png" }, appleWebApp: { capable: true, title: "CupMaster", statusBarStyle: "default" } };
// interactiveWidget：Android 鍵盤打開時把版面縮小，底部按鈕不會被蓋住（iPhone 不支援，靠 KeyboardState）
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="zh-Hant" suppressHydrationWarning><head><link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
{/* eslint-disable-next-line @next/next/no-page-custom-font -- App Router root layout applies to every page; CJK fonts rely on Google unicode-range slicing. */}
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=Inter:wght@300;400;500&family=Instrument+Sans:wght@400;500;600&family=Noto+Sans+TC:wght@300;400;500;600&family=Noto+Serif+TC:wght@400;500&family=Reenie+Beanie&display=swap" /><script dangerouslySetInnerHTML={{ __html: `try{var t=(JSON.parse(localStorage.getItem("cupmaster:prefs")||"{}")||{}).theme;if(t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("cm-dark")}catch(e){}` }} /><script dangerouslySetInnerHTML={{ __html: OPENING_SCRIPT }} /></head><body><AuthProvider><ProfileProvider><DiscoveryPreferencesProvider><OpeningSplash /><div className="app-shell"><PreparationMigration /><CloudSyncRunner />{children}<Suspense fallback={null}><BottomNavigation /><TouchActive /><PageTransition /><EdgeSwipeBack /><KeyboardState /></Suspense></div></DiscoveryPreferencesProvider></ProfileProvider></AuthProvider></body></html>; }
