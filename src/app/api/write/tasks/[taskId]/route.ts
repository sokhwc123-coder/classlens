import { handler, json, readJson } from "@/lib/http";
import { writeTeacherAuth } from "@/lib/write/auth";
import * as repo from "@/lib/write/repo";
import { teacherState } from "@/lib/write/service";
import { updateTaskInput } from "@/lib/write/validation";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ taskId: string }> };

export const GET = handler(async (req: Request, { params }: Ctx) => {
  const { taskId } = await params;
  const task = await writeTeacherAuth(req, taskId);
  return json(await teacherState(task));
});

/** 시작(status=open), 단계 열기(currentStage), 마감(status=closed) */
export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { taskId } = await params;
  const task = await writeTeacherAuth(req, taskId);
  const input = updateTaskInput.parse(await readJson(req));
  const updated = await repo.updateTask(task, input);
  return json({ ok: true, task: updated });
});

/** 과제와 모든 학생 글·기록·채점을 영구 삭제한다 */
export const DELETE = handler(async (req: Request, { params }: Ctx) => {
  const { taskId } = await params;
  await writeTeacherAuth(req, taskId);
  await repo.deleteTask(taskId);
  return json({ ok: true });
});
