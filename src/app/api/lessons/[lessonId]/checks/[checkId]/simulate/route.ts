import { teacherAuth } from "@/lib/auth";
import { simulateResponses } from "@/lib/demo/service";
import { handler, json, readJson } from "@/lib/http";
import * as repo from "@/lib/repo";
import { z } from "zod";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ lessonId: string; checkId: string }> };

/** 데모 전용: 가상 학생 응답 추가 */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { lessonId, checkId } = await params;
  const lesson = await teacherAuth(req, lessonId);
  const check = await repo.getCheck(lessonId, checkId);
  const { count } = z.object({ count: z.number().int().min(1).max(30).default(3) }).parse(await readJson(req));
  return json(await simulateResponses(lesson, check, count));
});
