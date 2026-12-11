import { studentAuth } from "@/lib/auth";
import { handler, json } from "@/lib/http";
import * as repo from "@/lib/repo";

export const dynamic = "force-dynamic";

/** 학생 화면 상태: 현재 질문과 내 답변만. 다른 학생 정보·평가 기준·분석 결과는 포함하지 않는다. */
export const GET = handler(async (req: Request) => {
  const { participant, lessonId } = await studentAuth(req);
  return json(await repo.getStudentState(participant, lessonId));
});
