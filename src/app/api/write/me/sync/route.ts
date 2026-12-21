import { handler, json, readJson, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import { writeStudentAuth } from "@/lib/write/auth";
import * as repo from "@/lib/write/repo";
import { syncInput } from "@/lib/write/validation";

export const dynamic = "force-dynamic";

/** 글 저장 + 스냅숏 + 사건 기록 (몇 초마다) */
export const POST = handler(async (req: Request) => {
  const { student, task } = await writeStudentAuth(req);
  const rl = rateLimit(`wtsync:${student.id}`, 60, 60_000);
  if (!rl.ok) throw tooMany(rl.retryAfterSec);
  const input = syncInput.parse(await readJson(req, 256 * 1024));
  const r = await repo.sync(task, student, input);
  return json({ ok: true, stage: r.stage, currentStage: task.currentStage, status: task.status, snapshotStored: r.snapshotStored, eventsStored: r.eventsStored, serverNow: new Date().toISOString() });
});
