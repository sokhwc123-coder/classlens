import { handler, json, readJson } from "@/lib/http";
import { writeStudentAuth } from "@/lib/write/auth";
import * as repo from "@/lib/write/repo";
import { submitInput } from "@/lib/write/validation";

export const dynamic = "force-dynamic";

/** 제출 (한 줄 성찰 포함). 제출 후에는 글을 고칠 수 없다. */
export const POST = handler(async (req: Request) => {
  const { student, task } = await writeStudentAuth(req);
  const { reflection } = submitInput.parse(await readJson(req));
  await repo.submit(task, student, reflection);
  return json({ ok: true });
});
