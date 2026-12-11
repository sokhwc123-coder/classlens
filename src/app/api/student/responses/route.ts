import { studentAuth } from "@/lib/auth";
import { handler, json, readJson, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import * as repo from "@/lib/repo";
import { submitResponseInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** 답변 제출(같은 질문에 다시 제출하면 수정). 질문이 열려 있을 때만 가능. */
export const POST = handler(async (req: Request) => {
  const { participant, lessonId } = await studentAuth(req);
  const rl = rateLimit(`resp:${participant.id}`, 30, 60_000);
  if (!rl.ok) throw tooMany(rl.retryAfterSec);
  const input = submitResponseInput.parse(await readJson(req));
  const response = await repo.upsertResponse(participant.id, lessonId, input.checkId, input.text, input.confidence);
  return json({ ok: true, updatedAt: response.updatedAt }, 201);
});
