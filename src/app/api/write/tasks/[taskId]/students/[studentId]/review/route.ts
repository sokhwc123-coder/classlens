import { handler, json, readJson } from "@/lib/http";
import { writeTeacherAuth } from "@/lib/write/auth";
import { saveReview } from "@/lib/write/service";
import { reviewInput } from "@/lib/write/validation";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ taskId: string; studentId: string }> };

/** 교사 확인 결과·루브릭 채점·메모 저장 (보낸 항목만 바뀐다) */
export const PUT = handler(async (req: Request, { params }: Ctx) => {
  const { taskId, studentId } = await params;
  const task = await writeTeacherAuth(req, taskId);
  const input = reviewInput.parse(await readJson(req));
  const review = await saveReview(task, studentId, input);
  return json({ review });
});
