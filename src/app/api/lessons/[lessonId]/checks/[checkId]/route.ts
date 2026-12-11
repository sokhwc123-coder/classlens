import { teacherAuth } from "@/lib/auth";
import { handler, json, readJson } from "@/lib/http";
import * as repo from "@/lib/repo";
import { updateCheckInput } from "@/lib/validation";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ lessonId: string; checkId: string }> };

/** 질문 열기(응답 받기)/마감 */
export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { lessonId, checkId } = await params;
  await teacherAuth(req, lessonId);
  await repo.getCheck(lessonId, checkId);
  const input = updateCheckInput.parse(await readJson(req));
  if (input.status) await repo.setCheckStatus(lessonId, checkId, input.status);
  return json({ check: await repo.getCheck(lessonId, checkId) });
});
