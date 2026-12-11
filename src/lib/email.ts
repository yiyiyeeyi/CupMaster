import "server-only";

/**
 * 寄信：換供應商只改環境變數，不改程式。
 * EMAIL_PROVIDER = "resend" | "brevo"，EMAIL_API_KEY，EMAIL_FROM（例如 "CupMaster <hello@example.com>"）。
 * 三個都有才會寄；沒設好就當作「還不能寄信」，忘記密碼的入口會藏起來。
 */
export type EmailProvider = "resend" | "brevo";
export type EmailConfig = { provider: EmailProvider; apiKey: string; from: { name?: string; email: string } };
export type EmailMessage = { to: string; subject: string; html: string; text: string };

export function parseFrom(value: string): { name?: string; email: string } | undefined {
  const match = value.trim().match(/^(?:"?([^"<]*?)"?\s*)?<([^<>\s]+@[^<>\s]+)>$/) ?? value.trim().match(/^()([^<>\s]+@[^<>\s]+)$/);
  if (!match) return undefined;
  const name = match[1]?.trim();
  return name ? { name, email: match[2] } : { email: match[2] };
}

export function getEmailConfig(env: Record<string, string | undefined> = process.env): EmailConfig | undefined {
  const provider = env.EMAIL_PROVIDER?.trim().toLowerCase();
  const apiKey = env.EMAIL_API_KEY?.trim();
  const from = parseFrom(env.EMAIL_FROM ?? "");
  if ((provider !== "resend" && provider !== "brevo") || !apiKey || !from) return undefined;
  return { provider, apiKey, from };
}

export async function sendEmail(config: EmailConfig, message: EmailMessage): Promise<void> {
  const response = config.provider === "resend"
    ? await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${config.apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ from: config.from.name ? `${config.from.name} <${config.from.email}>` : config.from.email, to: [message.to], subject: message.subject, html: message.html, text: message.text }),
      })
    : await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": config.apiKey, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ sender: config.from, to: [{ email: message.to }], subject: message.subject, htmlContent: message.html, textContent: message.text }),
      });
  if (!response.ok) throw new Error(`Email send failed (${config.provider} ${response.status}): ${(await response.text()).slice(0, 300)}`);
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function passwordResetEmail(to: string, name: string | null | undefined, url: string): EmailMessage {
  const hello = name?.trim() ? `${name.trim()}，你好` : "你好";
  const text = `${hello}：\n\n有人要重設你 CupMaster 帳號的密碼。如果是你，請在一小時內打開這個連結設定新密碼：\n${url}\n\n如果不是你，不用理會這封信，密碼不會改變。\n\nCupMaster`;
  const html = `<!doctype html><html><body style="margin:0;background:#FAF8F5;font-family:-apple-system,'Helvetica Neue','PingFang TC','Noto Sans TC',sans-serif;color:#1A1714">
<div style="max-width:440px;margin:0 auto;padding:40px 28px">
<p style="font-size:12px;letter-spacing:.28em;margin:0 0 32px">CUPMASTER</p>
<p style="font-size:22px;line-height:1.4;margin:0 0 16px">重設密碼</p>
<p style="font-size:15px;line-height:1.7;margin:0 0 28px">${escapeHtml(hello)}：<br>有人要重設你 CupMaster 帳號的密碼。如果是你，請在一小時內按下面的按鈕。</p>
<a href="${escapeHtml(url)}" style="display:block;text-align:center;background:#1A1714;color:#fff;text-decoration:none;border-radius:27px;height:54px;line-height:54px;font-size:15.5px">設定新密碼</a>
<p style="font-size:13px;line-height:1.7;color:#7A736B;margin:28px 0 0">如果不是你，不用理會這封信，密碼不會改變。</p>
</div></body></html>`;
  return { to, subject: "重設你的 CupMaster 密碼", html, text };
}
