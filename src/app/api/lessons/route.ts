import { aiAvailable } from "@/lib/analysisService";
import { handler, HttpError, json, readJson, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import * as repo from "@/lib/repo";
import { clientIp } from "@/lib/security";
import { createLessonInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** 새 수업 만들기. 교사 회원가입 없이 관리 키를 발급한다 (docs/DECISIONS.md D-05). */
export const POST = handler(async (req: Request) => {
  const rl = rateLimit(`create:${clientIp(req)}`, 20, 60 * 60_000);
  if (!rl.ok) throw tooMany(rl.retryAfterSec);
  const input = createLessonInput.parse(await readJson(req));
  const required = process.env.TEACHER_ACCESS_CODE;
  if (required && input.accessCode?.trim() !== required) {
    throw new HttpError(403, "교사 접근 코드가 올바르지 않습니다. (베타 기간에는 접근 코드가 필요합니다)", "bad_access_code");
  }
  // 보존 기한이 지난 수업 정리 (실패해도 수업 생성은 계속)
  await repo.cleanupExpired().catch(() => 0);
  const { lesson, teacherKey, checkId } = await repo.createLesson({
    title: input.title,
    subject: input.subject,
    gradeLabel: input.gradeLabel,
    learningGoal: input.learningGoal,
    check: input.check,
  });
  return json({ lesson, teacherKey, checkId, aiAvailable: aiAvailable() }, 201);
});

export const GET = handler(async () => {
  // 수업 목록은 교사 브라우저(localStorage)에만 보관한다. 서버는 목록을 노출하지 않는다.
  return json({ requiresAccessCode: Boolean(process.env.TEACHER_ACCESS_CODE), aiAvailable: aiAvailable() });
});
