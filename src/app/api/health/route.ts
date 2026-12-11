import { aiAvailable } from "@/lib/analysisService";
import { getDb } from "@/lib/db";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    await db.query("SELECT 1");
    return json({ ok: true, db: db.kind, ai: aiAvailable() });
  } catch {
    return json({ ok: false }, 503);
  }
}
