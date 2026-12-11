import { handler, json, readJson, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import * as repo from "@/lib/repo";
import { clientIp } from "@/lib/security";
import { joinInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** 학생 참여: 6자리 코드 + 이름(별명). 회원가입·이메일 없음. */
export const POST = handler(async (req: Request) => {
  // 한 교실이 같은 공인 IP를 공유할 수 있으므로 넉넉하게, 코드 무작위 대입은 막을 정도로 제한한다.
  const rl = rateLimit(`join:${clientIp(req)}`, 120, 10 * 60_000);
  if (!rl.ok) throw tooMany(rl.retryAfterSec);
  const { code, nickname } = joinInput.parse(await readJson(req));
  const joined = await repo.joinLesson(code, nickname);
  return json(joined, 201);
});
