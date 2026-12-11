import { after } from "next/server";
import { prepareAnalysis } from "@/lib/analysisService";
import { teacherAuth } from "@/lib/auth";
import { applyPrecomputed } from "@/lib/demo/service";
import { handler, json, readJson, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import * as repo from "@/lib/repo";
import { z } from "zod";

export const dynamic = "force-dynamic";
// AI 분석은 응답 후 백그라운드(after)로 진행된다. 플랫폼 최대 실행 시간 안에서 끝나야 한다.
export const maxDuration = 300;
type Ctx = { params: Promise<{ lessonId: string; checkId: string }> };

const body = z.object({ mode: z.enum(["ai", "precomputed"]).default("ai") });

export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { lessonId, checkId } = await params;
  const lesson = await teacherAuth(req, lessonId);
  const rl = rateLimit(`analyze:${lessonId}`, 10, 10 * 60_000);
  if (!rl.ok) throw tooMany(rl.retryAfterSec);
  const check = await repo.getCheck(lessonId, checkId);
  const { mode } = body.parse(await readJson(req));

  if (mode === "precomputed") {
    const runId = await applyPrecomputed(lesson, check);
    return json({ runId, status: "done" }, 201);
  }
  const { runId, run } = await prepareAnalysis(lesson, check);
  after(run);
  return json({ runId, status: "running" }, 202);
});
