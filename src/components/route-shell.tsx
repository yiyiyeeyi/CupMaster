import "./route-shell.css";

/**
 * 換頁時先出現的頁殼（給各路由的 loading.tsx 用）。
 *
 * 原生 App 是手指一放開新頁就開始滑，內容晚一點才填進來；網頁如果等伺服器資料回來才滑，
 * 慢網路下畫面會凍結將近一秒。有了這個頁殼，Next.js 可以立刻換到這一頁，轉場馬上開始，
 * 資料到了再原地換成真的內容（位置跟真頁面對齊：左上圓鈕、小字、大標題、數字列）。
 *
 * tone="dark"：沖煮頁本來就是深底，頁殼也用深底，免得閃一下白。
 */
export function RouteShell({ tone, label = "載入中" }: { tone?: "dark"; label?: string }) {
  return <main className="cm-shell" data-tone={tone} aria-busy="true" aria-label={label}>
    <div className="cm-shell-tb" aria-hidden="true"><i /></div>
    {tone !== "dark" && <div className="cm-shell-body" aria-hidden="true">
      <b className="cm-shell-eyebrow" />
      <b className="cm-shell-title" />
      <b className="cm-shell-sub" />
      <div className="cm-shell-row"><b /><b /><b /><b /></div>
    </div>}
  </main>;
}
