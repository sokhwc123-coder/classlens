import { describe, expect, it } from "vitest";
import { buildDemoClass } from "@/lib/write/demo";
import { aiFollowUps, computeMetrics, findCheckpoints } from "@/lib/write/process";
import { buildSummary } from "@/lib/write/summary";
import { getTemplate } from "@/lib/write/templates";
import type { StudentReport, TaskDTO } from "@/lib/write/types";

const tpl = getTemplate("email-principal")!;
const task: TaskDTO = {
  id: "t1",
  joinCode: "ABC123",
  title: tpl.title,
  prompt: tpl.prompt,
  gradeLabel: tpl.gradeLabel,
  minWords: tpl.minWords,
  maxWords: tpl.maxWords,
  timeLimitMin: tpl.timeLimitMin,
  rubric: tpl.rubric,
  policy: tpl.policy,
  status: "closed",
  currentStage: 4,
  isDemo: true,
  createdAt: "2026-12-01T00:00:00.000Z",
  openedAt: "2026-12-01T00:00:00.000Z",
  closedAt: null,
};

function reports(aiDuringWriting = true): StudentReport[] {
  return buildDemoClass(undefined, { aiDuringWriting }).map((s, i): StudentReport => {
    const input = { snapshots: s.snapshots, events: s.events, draftText: s.draftText, finalText: s.finalText, submittedAtMs: s.submittedAtMs };
    const checkpoints = findCheckpoints({ ...input, policy: task.policy });
    return {
      task,
      student: {
        id: `s${i}`,
        nickname: s.nickname,
        isSimulated: true,
        consented: true,
        stage: 4,
        words: 0,
        lastActiveAt: null,
        submitted: s.submitted,
        aiCount: 0,
        awayCount: 0,
        pasteCount: 0,
        checkpointCount: checkpoints.length,
      },
      planText: s.planText,
      draftText: s.draftText,
      finalText: s.finalText,
      reflection: s.reflection,
      submittedAt: s.submitted ? "2026-12-01T00:30:00.000Z" : null,
      snapshots: s.snapshots,
      events: s.events,
      metrics: computeMetrics(input),
      checkpoints,
      followUps: aiFollowUps(s.events, s.finalText, { snapshots: s.snapshots, draftText: s.draftText }),
      review: {
        viva: i === 0 ? [{ quote: "x", question: "q", lookFor: "", result: "explained", note: "" }] : null,
        vivaSource: null,
        rubricScores: (i < 2 ? { c1: 3, c2: 2, c3: (i + 1) as 1 | 2 } : {}) as Record<string, 1 | 2 | 3>,
        teacherNote: "",
        feedback: s.review?.feedback ?? null,
        updatedAt: null,
      },
    };
  });
}

describe("buildSummary", () => {
  const rs = reports();
  const sum = buildSummary(task, rs);

  it("counts students, submissions, viva and rubric", () => {
    expect(sum.studentCount).toBe(24);
    expect(sum.submittedCount).toBe(23);
    expect(sum.vivaDone).toBe(1);
    expect(sum.rubric.find((r) => r.criterionId === "c1")?.counts).toEqual({ "1": 0, "2": 0, "3": 2 });
    expect(sum.rubric.find((r) => r.criterionId === "c3")?.counts).toEqual({ "1": 1, "2": 1, "3": 0 });
  });
  it("AI use per stage matches events", () => {
    const total = rs.flatMap((r) => r.events).filter((e) => e.data.kind === "ai").length;
    expect(sum.aiUse.reduce((a, b) => a + b.requests, 0)).toBe(total);
    const stage3 = sum.aiUse.find((a) => a.stage === "3")!;
    expect(stage3.students).toBe(rs.filter((r) => r.events.some((e) => e.data.kind === "ai" && e.stage === 3)).length);
  });
  it("feedback types sorted by items, grammar first in the demo", () => {
    expect(sum.feedbackTypes[0].type).toBe("grammar");
    for (let i = 1; i < sum.feedbackTypes.length; i++) expect(sum.feedbackTypes[i - 1].items).toBeGreaterThanOrEqual(sum.feedbackTypes[i].items);
  });
  it("follow-up totals and checkpoint students", () => {
    const n = rs.flatMap((r) => r.followUps).length;
    expect(Object.values(sum.followUps).reduce((a, b) => a + b, 0)).toBe(n);
    const cp = Object.fromEntries(sum.checkpoints.map((c) => [c.kind, c.students]));
    expect(cp).toEqual({ burst_after_away: 2, large_paste: 0, paste_blocked_repeated: 1, final_unlike_draft: 1 });
  });
  it("2–4 Korean next steps, no AI labelling or verdict words", () => {
    expect(sum.nextSteps.length).toBeGreaterThanOrEqual(2);
    expect(sum.nextSteps.length).toBeLessThanOrEqual(4);
    for (const s of sum.nextSteps) {
      expect(s).toMatch(/[가-힣]/);
      expect(s).not.toMatch(/AI 추천|AI가 제안|부정행위|의심/);
    }
    expect(sum.nextSteps[0]).toContain("'문법' 쪽에서 다시 볼 곳이 가장 많았습니다");
    expect(sum.nextSteps.some((s) => s.includes("확인할 지점이 있는 학생이 4명"))).toBe(true);
  });
  it("empty class still yields 2 next steps", () => {
    const e = buildSummary(task, []);
    expect(e.studentCount).toBe(0);
    expect(e.nextSteps.length).toBe(2);
    expect(e.feedbackTypes).toEqual([]);
  });
  it("AI 없이 쓴 반: feedback types come from the post-submission feedback drafts", () => {
    const t2 = {
      ...task,
      policy: {
        stages: { "1": { modes: [], maxRequests: 0 }, "2": { modes: [], maxRequests: 0 }, "3": { modes: [], maxRequests: 0 } },
        paste: "block" as const,
      },
    };
    const r2 = reports(false).map((r) => ({ ...r, task: t2 }));
    const s2 = buildSummary(t2, r2);
    expect(s2.aiDuringWriting).toBe(false);
    expect(s2.aiUse.every((a) => a.requests === 0)).toBe(true);
    expect(s2.feedback).toEqual({ drafted: 23, released: 0 });
    expect(s2.feedbackTypes.length).toBeGreaterThan(2);
    expect(s2.nextSteps.length).toBeGreaterThanOrEqual(2);
    expect(s2.nextSteps[0]).toMatch(/다시 볼 곳이 가장 많았습니다/);
  });
});
