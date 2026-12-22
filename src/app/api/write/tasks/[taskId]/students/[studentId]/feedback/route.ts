import { handler, json } from "@/lib/http";
import { writeTeacherAuth } from "@/lib/write/auth";
import { generateFeedback } from "@/lib/write/service";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ taskId: string; studentId: string }> };

/** 제출 후 피드백 초안 만들기 (AI 또는 데모 체험용 규칙). 학생에게는 교사가 보내야 보인다. */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { taskId, studentId } = await params;
  const task = await writeTeacherAuth(req, taskId);
  const review = await generateFeedback(task, studentId);
  return json({ review });
});
