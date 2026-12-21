import { handler, json, readJson } from "@/lib/http";
import { writeStudentAuth } from "@/lib/write/auth";
import { coach } from "@/lib/write/service";
import { coachInput } from "@/lib/write/validation";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** AI 도움 요청 (교사가 정한 단계별 수준과 횟수 안에서만). 응답은 서버 가드를 통과한 것만 돌려준다. */
export const POST = handler(async (req: Request) => {
  const { student, task } = await writeStudentAuth(req);
  const input = coachInput.parse(await readJson(req));
  return json(await coach(task, student, input));
});
