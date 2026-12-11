import { teacherAuth } from "@/lib/auth";
import { handler, json, readJson } from "@/lib/http";
import * as repo from "@/lib/repo";
import { createReassessmentInput } from "@/lib/validation";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ lessonId: string }> };

/** 새 질문 추가 (주로 재평가: linkedCheckId 로 최초 진단과 연결) */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { lessonId } = await params;
  await teacherAuth(req, lessonId);
  const input = createReassessmentInput.parse(await readJson(req));
  const check = await repo.addCheck(lessonId, input);
  return json({ check }, 201);
});
