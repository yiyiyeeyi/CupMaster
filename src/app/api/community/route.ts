import { getServerServices } from "@/lib/auth";
import { listSharedCups } from "@/infrastructure/cloud/shared-brews";

/** 大家在沖：公開的幾杯，任何人都能看。 */
export async function GET() {
  const services = getServerServices();
  if (!services) return Response.json({ ok: false, cups: [] }, { status: 503 });
  try {
    const cups = await listSharedCups(services.database);
    return Response.json({ ok: true, cups }, { headers: { "Cache-Control": "public, max-age=30" } });
  } catch {
    return Response.json({ ok: false, cups: [] }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
