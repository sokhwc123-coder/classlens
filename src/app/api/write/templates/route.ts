import { handler, json } from "@/lib/http";
import { WRITE_TEMPLATES } from "@/lib/write/templates";

export const dynamic = "force-dynamic";

export const GET = handler(async () => json({ templates: WRITE_TEMPLATES }));
