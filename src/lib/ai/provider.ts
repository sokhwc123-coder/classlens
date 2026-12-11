import type { ClassifyOutput, SynthesisOutput } from "./schemas";
import type { AnalysisContext, AnalysisResponseInput } from "./prompt";

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  calls: number;
}

/** 분석 공급자: 실제 Claude API 또는 테스트용 규칙 기반 모의 공급자 */
export interface AnalysisProvider {
  readonly name: "ai" | "mock";
  readonly model: string;
  classify(ctx: AnalysisContext, responses: AnalysisResponseInput[]): Promise<{ output: ClassifyOutput; usage: Usage }>;
  synthesize(
    ctx: AnalysisContext,
    responses: AnalysisResponseInput[],
    classified: { id: string; category: string; pattern_hint: string; rationale: string; flags: string[] }[],
    counts: Record<string, number>,
  ): Promise<{ output: SynthesisOutput; usage: Usage }>;
}

export class AnalysisError extends Error {
  constructor(
    message: string,
    public userMessage: string,
  ) {
    super(message);
  }
}
