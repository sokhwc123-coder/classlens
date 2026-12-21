import { createDemoLesson } from "@/lib/demo/service";
import { handler, json, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import { clientIp } from "@/lib/security";

export const dynamic = "force-dynamic";

/** 데모 수업 생성 (가상 데이터, 24시간 후 자동 삭제) */
export const POST = handler(async (req: Request) => {
  const rl = rateLimit(`demo:${clientIp(req)}`, 30, 60 * 60_000);
  if (!rl.ok) throw tooMany(rl.retryAfterSec);
  const body = (await req.json().catch(() => ({}))) as { scenario?: unknown };
  const scenario = typeof body?.scenario === "string" ? body.scenario.slice(0, 64) : undefined;
  const { lesson, teacherKey, checkId } = await createDemoLesson(scenario);
  return json({ lesson, teacherKey, checkId }, 201);
});
