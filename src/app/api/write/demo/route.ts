import { handler, json, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import { cleanupExpired } from "@/lib/repo";
import { clientIp } from "@/lib/security";
import { createDemoTask } from "@/lib/write/service";

export const dynamic = "force-dynamic";

/** 가상 학급 쓰기 평가 (가상 학생 24명, 사전 작성 AI 응답·피드백 source=precomputed). 24시간 활동이 없으면 자동 삭제. */
export const POST = handler(async (req: Request) => {
  const rl = rateLimit(`wtdemo:${clientIp(req)}`, Number(process.env.WRITE_DEMO_PER_DAY ?? 30), 24 * 60 * 60_000);
  if (!rl.ok) throw tooMany(rl.retryAfterSec);
  const body = (await req.json().catch(() => ({}))) as { templateId?: unknown; variant?: unknown };
  const templateId = typeof body?.templateId === "string" ? body.templateId.slice(0, 64) : undefined;
  // no_ai(기본) = 쓰는 동안 AI 없이 쓴 반, guided = 단계별 AI 도움을 일부 허용한 반
  const variant = body?.variant === "guided" ? "guided" : "no_ai";
  await cleanupExpired().catch(() => 0);
  const { task, teacherKey } = await createDemoTask(templateId, variant);
  return json({ task, teacherKey }, 201);
});
