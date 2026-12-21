import { handler, json } from "@/lib/http";
import { writeStudentAuth } from "@/lib/write/auth";
import * as repo from "@/lib/write/repo";

export const dynamic = "force-dynamic";

/** 기록 안내 동의 (입력 과정·붙여넣기·화면 이탈·AI 대화). 동의 전에는 기록을 받지 않는다. */
export const POST = handler(async (req: Request) => {
  const { student } = await writeStudentAuth(req);
  await repo.consent(student.id);
  return json({ ok: true });
});
