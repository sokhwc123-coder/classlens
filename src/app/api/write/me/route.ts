import { handler, json } from "@/lib/http";
import { writeStudentAuth } from "@/lib/write/auth";
import { studentState } from "@/lib/write/service";

export const dynamic = "force-dynamic";

/** 학생 자신의 상태 (자기 글과 자기 AI 내역만) */
export const GET = handler(async (req: Request) => {
  const { student, task } = await writeStudentAuth(req);
  return json(await studentState(task, student));
});
