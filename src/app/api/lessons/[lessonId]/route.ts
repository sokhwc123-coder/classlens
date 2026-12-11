import { aiAvailable } from "@/lib/analysisService";
import { teacherAuth } from "@/lib/auth";
import { handler, json, readJson } from "@/lib/http";
import * as repo from "@/lib/repo";
import type { TeacherLessonState } from "@/lib/types";
import { updateLessonInput } from "@/lib/validation";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ lessonId: string }> };

export const GET = handler(async (req: Request, { params }: Ctx) => {
  const { lessonId } = await params;
  await teacherAuth(req, lessonId);
  const state = await repo.getTeacherState(lessonId);
  const body: TeacherLessonState = { ...state, aiAvailable: aiAvailable(), serverTime: new Date().toISOString() };
  return json(body);
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { lessonId } = await params;
  await teacherAuth(req, lessonId);
  const input = updateLessonInput.parse(await readJson(req));
  await repo.updateLesson(lessonId, input);
  return json({ ok: true });
});

/** 수업과 모든 학생 응답·분석 결과를 영구 삭제한다. */
export const DELETE = handler(async (req: Request, { params }: Ctx) => {
  const { lessonId } = await params;
  await teacherAuth(req, lessonId);
  await repo.deleteLesson(lessonId);
  return json({ ok: true });
});
