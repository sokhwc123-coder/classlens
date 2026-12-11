import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { AnalysisError, type AnalysisProvider, type Usage } from "./provider";
import { buildClassifyUser, buildSynthesisUser, CLASSIFY_SYSTEM, SYNTHESIS_SYSTEM } from "./prompt";
import { ClassifyOutputSchema, SynthesisOutputSchema } from "./schemas";
import type { z } from "zod";

type Effort = "low" | "medium" | "high" | "xhigh" | "max";

/**
 * Claude API 공급자. 서버에서만 사용한다 (API 키는 환경 변수 ANTHROPIC_API_KEY, 브라우저로 절대 전달되지 않음).
 * - 모델: ANALYSIS_MODEL (기본 claude-opus-5-5)
 * - effort: ANALYSIS_EFFORT (기본 medium) — 정확도/지연/비용 균형. eval 결과로 조정 (docs/AI_EVALUATION.md)
 * - Structured Outputs 로 JSON 형식을 강제하고, 서버 측 fallback 을 켜서 안전 분류기 거절 시 다른 모델로 재시도한다.
 */
export class AnthropicProvider implements AnalysisProvider {
  readonly name = "ai" as const;
  readonly model: string;
  private client: Anthropic;
  private effort: Effort;

  constructor(opts: { apiKey?: string; model?: string; effort?: Effort } = {}) {
    this.model = opts.model ?? process.env.ANALYSIS_MODEL ?? "claude-opus-5-5";
    this.effort = opts.effort ?? ((process.env.ANALYSIS_EFFORT as Effort) || "medium");
    this.client = new Anthropic({ apiKey: opts.apiKey ?? process.env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 120_000 });
  }

  private async call<S extends z.ZodType>(system: string, user: string, schema: S, maxTokens: number): Promise<{ output: z.infer<S>; usage: Usage }> {
    let res;
    try {
      res = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: maxTokens,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system,
        messages: [{ role: "user", content: user }],
        output_config: { effort: this.effort, format: zodOutputFormat(schema) },
      });
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) throw new AnalysisError(`auth: ${e.message}`, "AI 서비스 인증에 실패했습니다. 관리자에게 API 키 설정을 확인해 달라고 요청해 주세요.");
      if (e instanceof Anthropic.RateLimitError) throw new AnalysisError(`rate: ${e.message}`, "AI 서비스 사용량이 많아 잠시 후 다시 시도해야 합니다.");
      if (e instanceof Anthropic.APIError) throw new AnalysisError(`api ${e.status}: ${e.message}`, "AI 분석 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
      throw new AnalysisError(`network: ${(e as Error).message}`, "AI 서비스에 연결하지 못했습니다. 네트워크를 확인하고 다시 시도해 주세요.");
    }
    if (res.stop_reason === "refusal") {
      throw new AnalysisError("refusal", "AI가 이 요청을 처리하지 않았습니다. 답변 원문을 직접 확인해 주세요.");
    }
    if (res.stop_reason === "max_tokens") {
      throw new AnalysisError("max_tokens", "응답이 너무 길어 분석이 중단되었습니다. 다시 시도해 주세요.");
    }
    const parsed = res.parsed_output as z.infer<S> | null;
    if (!parsed) throw new AnalysisError("parse_failed", "AI 응답 형식을 해석하지 못했습니다. 다시 시도해 주세요.");
    return {
      output: parsed,
      usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens, calls: 1 },
    };
  }

  classify: AnalysisProvider["classify"] = (ctx, responses) =>
    this.call(CLASSIFY_SYSTEM, buildClassifyUser(ctx, responses), ClassifyOutputSchema, 16000);

  synthesize: AnalysisProvider["synthesize"] = (ctx, responses, classified, counts) =>
    this.call(SYNTHESIS_SYSTEM, buildSynthesisUser(ctx, responses, classified, counts), SynthesisOutputSchema, 16000);
}
