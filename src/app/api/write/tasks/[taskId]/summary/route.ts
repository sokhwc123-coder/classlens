import { handler, json } from "@/lib/http";
import { writeTeacherAuth } from "@/lib/write/auth";
import { classSummary } from "@/lib/write/service";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ taskId: string }> };

export const GET = handler(async (req: Request, { params }: Ctx) => {
  const { taskId } = await params;
  const task = await writeTeacherAuth(req, taskId);
  return json(await classSummary(task));
});
