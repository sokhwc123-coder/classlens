import { handler, json, readJson, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import { clientIp } from "@/lib/security";
import * as repo from "@/lib/write/repo";
import { writeJoinInput } from "@/lib/write/validation";

export const dynamic = "force-dynamic";

/** 학생 참여: 6자리 코드 + 번호·별명 */
export const POST = handler(async (req: Request) => {
  const rl = rateLimit(`wtjoin:${clientIp(req)}`, 120, 10 * 60_000);
  if (!rl.ok) throw tooMany(rl.retryAfterSec);
  const { code, nickname } = writeJoinInput.parse(await readJson(req));
  return json(await repo.joinTask(code, nickname), 201);
});
