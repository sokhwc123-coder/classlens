import { teacherAuth } from "@/lib/auth";
import { handler, json, readJson } from "@/lib/http";
import * as repo from "@/lib/repo";
import { recommendationStatusInput } from "@/lib/validation";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ lessonId: string; runId: string; recId: string }> };

/** 추천 교수 활동 선택/제외 */
export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { lessonId, runId, recId } = await params;
  await teacherAuth(req, lessonId);
  const { status } = recommendationStatusInput.parse(await readJson(req));
  const summary = await repo.setRecommendationStatus(lessonId, runId, recId, status);
  return json({ summary });
});
