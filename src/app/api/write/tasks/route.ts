import { handler, HttpError, json, readJson, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import { cleanupExpired } from "@/lib/repo";
import { clientIp } from "@/lib/security";
import * as repo from "@/lib/write/repo";
import { writeAiAvailable } from "@/lib/write/service";
import { createTaskInput } from "@/lib/write/validation";

export const dynamic = "force-dynamic";

/** 새 쓰기 평가 만들기. 교사 계정 없이 관리 키를 발급한다 (ClassLens 와 같은 방식). */
export const POST = handler(async (req: Request) => {
  const rl = rateLimit(`wtcreate:${clientIp(req)}`, 20, 60 * 60_000);
  if (!rl.ok) throw tooMany(rl.retryAfterSec);
  const input = createTaskInput.parse(await readJson(req));
  const required = process.env.TEACHER_ACCESS_CODE;
  if (required && input.accessCode?.trim() !== required) {
    throw new HttpError(403, "교사 접근 코드가 올바르지 않습니다. (베타 기간에는 접근 코드가 필요합니다)", "bad_access_code");
  }
  await cleanupExpired().catch(() => 0);
  const { accessCode: _ignored, ...task } = input;
  void _ignored;
  const created = await repo.createTask(task);
  return json({ ...created, aiAvailable: writeAiAvailable() }, 201);
});

export const GET = handler(async () => {
  return json({ requiresAccessCode: Boolean(process.env.TEACHER_ACCESS_CODE), aiAvailable: writeAiAvailable() });
});
