import "server-only";
import { runPipeline } from "./ai/analyze";
import { AnthropicProvider } from "./ai/anthropic";
import { MockProvider } from "./ai/mock";
import { PROMPT_VERSION, type AnalysisContext } from "./ai/prompt";
import { AnalysisError, type AnalysisProvider } from "./ai/provider";
import { HttpError } from "./http";
import * as repo from "./repo";
import type { AnalysisSummary, CheckDTO, LessonDTO, RecommendationDTO } from "./types";

export function getProvider(): AnalysisProvider | null {
  if (process.env.AI_PROVIDER === "mock") return new MockProvider();
  if (process.env.ANTHROPIC_API_KEY) return new AnthropicProvider();
  return null;
}

export function aiAvailable(): boolean {
  return getProvider() !== null;
}

/** 비용 보호 한도 (DB 기반이라 서버 인스턴스가 여러 개여도 적용됨) */
async function enforceQuota(lesson: LessonDTO) {
  const perLesson = Number(process.env.AI_RUNS_PER_LESSON ?? 20);
  const perDay = Number(process.env.AI_RUNS_PER_DAY ?? 150);
  if ((await repo.countRuns({ lessonId: lesson.id, source: "ai" })) >= perLesson) {
    throw new HttpError(429, `이 수업의 AI 분석 횟수 한도(${perLesson}회)에 도달했습니다.`, "quota_lesson");
  }
  if ((await repo.countRuns({ sinceHours: 24, source: "ai" })) >= perDay) {
    throw new HttpError(429, "오늘 서비스 전체의 AI 분석 한도에 도달했습니다. 내일 다시 시도하거나 관리자에게 문의해 주세요.", "quota_day");
  }
}

/**
 * 분석을 시작하고 runId를 즉시 반환한다. 실제 분석은 run() 콜백에서 진행한다 (라우트가 after()로 실행).
 */
export async function prepareAnalysis(lesson: LessonDTO, check: CheckDTO): Promise<{ runId: string; run: () => Promise<void> }> {
  const provider = getProvider();
  if (!provider) {
    throw new HttpError(503, "AI 분석이 아직 연결되지 않았습니다. (관리자: ANTHROPIC_API_KEY 설정 필요)", "ai_unavailable");
  }
  if (lesson.isDemo && provider.name === "ai" && process.env.DEMO_ALLOW_AI !== "true") {
    throw new HttpError(403, "데모 수업에서는 실제 AI 분석이 비활성화되어 있습니다.", "demo_ai_disabled");
  }
  const responses = await repo.getResponsesForCheck(check.id);
  if (responses.length === 0) throw new HttpError(400, "분석할 답변이 아직 없습니다.", "no_responses");
  if (await repo.hasRunningRun(check.id)) throw new HttpError(409, "이미 분석이 진행 중입니다. 잠시만 기다려 주세요.", "already_running");
  if (provider.name === "ai") await enforceQuota(lesson);

  // 재평가: 연결된 진단의 패턴을 넘겨 같은 패턴을 추적한다
  let priorPatterns: AnalysisContext["priorPatterns"];
  if (check.linkedCheckId) {
    const runs = await repo.getLatestRuns(lesson.id);
    const prior = runs.find((r) => r.checkId === check.linkedCheckId && r.status === "done");
    priorPatterns = prior?.summary?.patterns.map((p) => ({ key: p.key, kind: p.kind, label: p.label, description: p.description }));
  }

  const runId = await repo.startRun(lesson.id, check.id, provider.name, provider.model, PROMPT_VERSION, responses.length);

  const run = async () => {
    const t0 = Date.now();
    try {
      // 학생 이름·DB ID는 AI에 보내지 않는다. 짧은 임시 ID(r1..)만 사용한다.
      const keyed = responses.map((r, i) => ({ key: `r${i + 1}`, r }));
      const ctx: AnalysisContext = {
        subject: lesson.subject,
        gradeLabel: lesson.gradeLabel,
        learningGoal: lesson.learningGoal,
        prompt: check.prompt,
        criteria: check.criteria,
        expectedMisconceptions: check.expectedMisconceptions,
        priorPatterns,
        personalization: check.personalization ? { support: check.personalization.support, challenge: check.personalization.challenge } : null,
      };
      const result = await runPipeline(provider, ctx, keyed.map((k) => ({ id: k.key, text: k.r.text })));
      const idByKey = new Map(keyed.map((k) => [k.key, k.r.id]));
      const summary: AnalysisSummary = {
        classSummary: result.synthesis.classSummary,
        patterns: result.synthesis.patterns.map((p) => ({
          key: p.key,
          kind: p.kind,
          label: p.label,
          description: p.description,
          responseIds: p.responseKeys.map((k) => idByKey.get(k)!).filter(Boolean),
          priorKey: p.priorKey,
        })),
        recommendations: result.synthesis.recommendations.map(
          (r, i): RecommendationDTO => ({ id: `rec${i + 1}`, ...r, status: "suggested" }),
        ),
        reassessmentDraft: result.synthesis.reassessmentDraft,
      };
      await repo.finishRun(
        runId,
        check.id,
        summary,
        result.classifications.map((c) => {
          const resp = keyed.find((k) => k.key === c.responseKey)!.r;
          return {
            responseId: resp.id,
            responseUpdatedAt: resp.updatedAt,
            aiCategory: c.category,
            aiConfidence: c.confidence,
            criteria: c.criteria,
            evidence: c.evidence,
            rationale: c.rationale + (c.guardNotes.length ? ` [검증: ${c.guardNotes.join(" ")}]` : ""),
            flags: c.flags,
            patternKeys: c.patternKeys,
          };
        }),
        { ...result.usage, timings: result.timings },
        Date.now() - t0,
      );
    } catch (e) {
      const msg = e instanceof AnalysisError ? e.userMessage : "분석 중 예상하지 못한 오류가 발생했습니다. 다시 시도해 주세요.";
      console.error("[classlens] analysis failed", e);
      await repo.failRun(runId, msg, Date.now() - t0);
    }
  };
  return { runId, run };
}
