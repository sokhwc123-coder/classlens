import { handler, json } from "@/lib/http";
import { writeTeacherAuth } from "@/lib/write/auth";
import { generateViva } from "@/lib/write/service";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
type Ctx = { params: Promise<{ taskId: string; studentId: string }> };

/** 구술 확인 질문 3개 생성 (AI 가 있으면 AI + 가드, 없거나 실패하면 규칙 기반). 결과는 리뷰에 저장된다. */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { taskId, studentId } = await params;
  const task = await writeTeacherAuth(req, taskId);
  const review = await generateViva(task, studentId);
  return json({ review });
});
