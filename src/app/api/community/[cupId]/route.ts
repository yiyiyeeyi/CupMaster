import { getServerServices } from "@/lib/auth";
import { getSharedCup } from "@/infrastructure/cloud/shared-brews";

/** 一杯公開的內容。沒有或已取消公開就 404。 */
export async function GET(_request: Request, context: { params: Promise<{ cupId: string }> }) {
  const services = getServerServices();
  if (!services) return Response.json({ ok: false }, { status: 503 });
  try {
    const detail = await getSharedCup(services.database, (await context.params).cupId);
    return detail ? Response.json({ ok: true, ...detail }, { headers: { "Cache-Control": "public, max-age=30" } }) : Response.json({ ok: false }, { status: 404, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
