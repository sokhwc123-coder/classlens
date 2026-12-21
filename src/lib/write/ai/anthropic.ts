import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import type { CoachReply } from "../types";
import { buildCoachUser, buildVivaUser, coachSystem, VIVA_SYSTEM } from "./prompt";
import { WriteAiError, type CoachContext, type WriteAiProvider, type WriteUsage } from "./provider";
import { AskOutputSchema, LocateOutputSchema, VivaOutputSchema, WordsOutputSchema } from "./schemas";

type Effort = "low" | "medium" | "high" | "xhigh" | "max";

/**
 * 쓰기 발자국 Claude 공급자 (서버 전용, ANTHROPIC_API_KEY 는 브라우저로 가지 않는다).
 * - 모델: WRITE_MODEL → ANALYSIS_MODEL → claude-opus-5-5
 * - coach: effort low (학생이 기다리는 중), viva: effort medium
 * - Structured Outputs + 서버측 fallback (src/lib/ai/anthropic.ts 와 같은 방식)
 */
export class AnthropicWriteProvider implements WriteAiProvider {
  readonly name = "ai" as const;
  readonly model: string;
  private client: Anthropic;

  constructor(opts: { apiKey?: string; model?: string } = {}) {
    this.model = opts.model ?? process.env.WRITE_MODEL ?? process.env.ANALYSIS_MODEL ?? "claude-opus-5-5";
    this.client = new Anthropic({ apiKey: opts.apiKey ?? process.env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 60_000 });
  }

  private async call<S extends z.ZodType>(system: string, user: string, schema: S, maxTokens: number, effort: Effort): Promise<{ output: z.infer<S>; usage: WriteUsage }> {
    let res;
    try {
      res = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: maxTokens,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system,
        messages: [{ role: "user", content: user }],
        output_config: { effort, format: zodOutputFormat(schema) },
      });
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) throw new WriteAiError(`auth: ${e.message}`, "AI 서비스 인증에 실패했습니다. 선생님께 알려 주세요.");
      if (e instanceof Anthropic.RateLimitError) throw new WriteAiError(`rate: ${e.message}`, "AI 사용량이 많아 잠시 후 다시 시도해야 합니다.");
      if (e instanceof Anthropic.APIError) throw new WriteAiError(`api ${e.status}: ${e.message}`, "AI 도움을 받는 중 오류가 났습니다. 잠시 후 다시 시도해 주세요.");
      throw new WriteAiError(`network: ${(e as Error).message}`, "AI 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    }
    if (res.stop_reason === "refusal") throw new WriteAiError("refusal", "AI가 이 요청에 답하지 않았습니다. 질문을 바꿔 보세요.");
    if (res.stop_reason === "max_tokens") throw new WriteAiError("max_tokens", "AI 응답이 중간에 끊겼습니다. 다시 시도해 주세요.");
    const parsed = res.parsed_output as z.infer<S> | null;
    if (!parsed) throw new WriteAiError("parse_failed", "AI 응답 형식을 해석하지 못했습니다. 다시 시도해 주세요.");
    return { output: parsed, usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens } };
  }

  async coach(ctx: CoachContext): Promise<{ reply: CoachReply; usage: WriteUsage }> {
    const system = coachSystem(ctx.mode);
    const user = buildCoachUser(ctx);
    if (ctx.mode === "ask") {
      const { output, usage } = await this.call(system, user, AskOutputSchema, 4000, "low");
      return { reply: { mode: "ask", questions: output.questions.slice(0, 3) }, usage };
    }
    if (ctx.mode === "locate") {
      const { output, usage } = await this.call(system, user, LocateOutputSchema, 6000, "low");
      return { reply: { mode: "locate", items: output.items.slice(0, 4), strength: output.strength }, usage };
    }
    const { output, usage } = await this.call(system, user, WordsOutputSchema, 4000, "low");
    return { reply: { mode: "words", items: output.items.slice(0, 3) }, usage };
  }

  async viva(ctx: Parameters<WriteAiProvider["viva"]>[0]) {
    const { output, usage } = await this.call(VIVA_SYSTEM, buildVivaUser(ctx), VivaOutputSchema, 8000, "medium");
    return { questions: output.questions.slice(0, 3).map((q) => ({ quote: q.quote, question: q.question, lookFor: q.look_for })), usage };
  }
}
