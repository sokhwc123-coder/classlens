// 분석 파이프라인 (DB와 독립적). API 라우트와 eval 스크립트가 함께 사용한다.
//  1단계: 응답을 작은 묶음으로 나눠 병렬 분류 (지연 시간 단축)
//  2단계: 결정론적 검증 (guards.ts)
//  3단계: 학급 수준 종합 — 패턴·교수 활동 추천·재평가 초안
//  4단계: 종합 결과 검증
import type { Category } from "../types";
import { guardClassifications, guardSynthesis, type GuardedClassification, type GuardedSynthesis } from "./guards";
import type { AnalysisContext, AnalysisResponseInput } from "./prompt";
import type { AnalysisProvider, Usage } from "./provider";
import type { ClassifyOutput } from "./schemas";

export interface PipelineResult {
  classifications: (GuardedClassification & { patternKeys: string[] })[];
  synthesis: GuardedSynthesis;
  counts: Record<Category, number>;
  usage: Usage;
  timings: { classifyMs: number; synthesizeMs: number; totalMs: number };
}

export const DEFAULT_CHUNK_SIZE = Number(process.env.ANALYSIS_CHUNK_SIZE ?? 6);

export async function runPipeline(
  provider: AnalysisProvider,
  ctx: AnalysisContext,
  responses: AnalysisResponseInput[],
  opts: { chunkSize?: number; skipSynthesis?: boolean } = {},
): Promise<PipelineResult> {
  const t0 = Date.now();
  const chunkSize = Math.max(1, opts.chunkSize ?? DEFAULT_CHUNK_SIZE);
  const chunks: AnalysisResponseInput[][] = [];
  for (let i = 0; i < responses.length; i += chunkSize) chunks.push(responses.slice(i, i + chunkSize));

  const usage: Usage = { inputTokens: 0, outputTokens: 0, calls: 0 };
  const add = (u: Usage) => {
    usage.inputTokens += u.inputTokens;
    usage.outputTokens += u.outputTokens;
    usage.calls += u.calls;
  };

  const classifyResults = await Promise.all(chunks.map((c) => provider.classify(ctx, c)));
  const merged: ClassifyOutput = { results: classifyResults.flatMap((r) => r.output.results) };
  classifyResults.forEach((r) => add(r.usage));
  const t1 = Date.now();

  const criteriaIds = ctx.criteria.map((c) => c.id);
  const guarded = guardClassifications(merged, responses, criteriaIds);

  const counts: Record<Category, number> = { understood: 0, partial: 0, misconception: 0, insufficient: 0 };
  for (const g of guarded) counts[g.category]++;

  let synthesis: GuardedSynthesis = { classSummary: "", patterns: [], recommendations: [], reassessmentDraft: null };
  if (!opts.skipSynthesis && responses.length > 0) {
    const syn = await provider.synthesize(
      ctx,
      responses,
      guarded.map((g) => ({ id: g.responseKey, category: g.category, pattern_hint: g.patternHint, rationale: g.rationale, flags: g.flags })),
      counts,
    );
    add(syn.usage);
    synthesis = guardSynthesis(
      syn.output,
      new Map(guarded.map((g) => [g.responseKey, g.category])),
      (ctx.priorPatterns ?? []).map((p) => p.key),
    );
  }
  const t2 = Date.now();

  // 패턴 소속을 개별 분류에 반영
  const patternByKey = new Map<string, string[]>();
  for (const p of synthesis.patterns) for (const k of p.responseKeys) patternByKey.set(k, [...(patternByKey.get(k) ?? []), p.key]);

  return {
    classifications: guarded.map((g) => ({ ...g, patternKeys: patternByKey.get(g.responseKey) ?? [] })),
    synthesis,
    counts,
    usage,
    timings: { classifyMs: t1 - t0, synthesizeMs: t2 - t1, totalMs: t2 - t0 },
  };
}
