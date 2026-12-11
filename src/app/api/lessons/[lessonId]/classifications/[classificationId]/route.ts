import { teacherAuth } from "@/lib/auth";
import { handler, json, readJson } from "@/lib/http";
import * as repo from "@/lib/repo";
import { overrideInput } from "@/lib/validation";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ lessonId: string; classificationId: string }> };

/** 교사가 AI 분류를 수정(또는 null로 되돌림) */
export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { lessonId, classificationId } = await params;
  await teacherAuth(req, lessonId);
  const input = overrideInput.parse(await readJson(req));
  const classification = await repo.overrideClassification(lessonId, classificationId, input.teacherCategory, input.teacherNote);
  return json({ classification });
});
