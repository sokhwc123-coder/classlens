import { afterEach, describe, expect, it } from "vitest";
import { prepareAnalysis } from "@/lib/analysisService";
import type { CheckDTO, LessonDTO } from "@/lib/types";

const lesson = { id: "00000000-0000-4000-8000-000000000000", isDemo: true } as LessonDTO;
const check = { id: "00000000-0000-4000-8000-000000000001" } as CheckDTO;
const saved = { ...process.env };
afterEach(() => { process.env = { ...saved }; });

describe("prepareAnalysis 비용·오해 방지 규칙", () => {
  it("API 키가 없으면 AI 분석을 거절한다 (가짜 결과를 만들지 않음)", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.AI_PROVIDER;
    await expect(prepareAnalysis(lesson, check)).rejects.toMatchObject({ status: 503 });
  });
  it("실제 AI가 연결돼 있어도 데모 수업에서는 기본적으로 AI 분석을 막는다", async () => {
    delete process.env.AI_PROVIDER;
    process.env.ANTHROPIC_API_KEY = "test-key-not-used";
    delete process.env.DEMO_ALLOW_AI;
    await expect(prepareAnalysis(lesson, check)).rejects.toMatchObject({ status: 403, code: "demo_ai_disabled" });
  });
});
