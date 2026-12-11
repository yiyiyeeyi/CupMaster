/**
 * Firebase 只負責 Email＋密碼：登入、驗證信、忘記密碼信。帳號和資料仍存在 Neon。
 * 三個設定都在伺服器上（Worker 變數），頁面在每次請求時讀，不在建置時寫死。
 * 沒設 FIREBASE_PROJECT_ID / FIREBASE_API_KEY 時，Email 登入回到 Better Auth 自己的密碼（之後有網域可換回去）。
 */
export type FirebaseWebConfig = { apiKey: string; authDomain: string; projectId: string };

export function getFirebaseWebConfig(env: Record<string, string | undefined> = process.env): FirebaseWebConfig | undefined {
  const projectId = env.FIREBASE_PROJECT_ID?.trim();
  const apiKey = env.FIREBASE_API_KEY?.trim();
  if (!projectId || !apiKey) return undefined;
  return { apiKey, projectId, authDomain: env.FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com` };
}
