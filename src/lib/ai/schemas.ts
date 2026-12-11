import { z } from "zod";

// AI 출력 스키마 (Structured Outputs). 서버는 이 스키마로 파싱한 뒤 guards.ts 에서 다시 검증한다.

export const ClassifyItemSchema = z.object({
  response_id: z.string().describe("입력에 주어진 응답 ID (예: r3). 새로 만들지 말 것"),
  criteria: z
    .array(
      z.object({
        criterion_id: z.string().describe("평가 기준 ID (예: c1)"),
        rating: z.enum(["met", "partial", "not_evident", "contradicted"]),
        evidence_quote: z.string().describe("판단 근거가 된 학생 답변의 원문 일부를 글자 그대로 복사. 근거가 없으면 빈 문자열"),
      }),
    )
    .describe("모든 평가 기준에 대해 하나씩"),
  category: z.enum(["understood", "partial", "misconception", "insufficient"]),
  confidence: z.enum(["high", "medium", "low"]).describe("이 분류에 대한 확신 정도"),
  evidence_quotes: z.array(z.string()).describe("분류의 핵심 근거가 되는 학생 답변 원문 인용(글자 그대로) 0~3개"),
  pattern_hint: z.string().describe("답변에 드러난 이해/오개념 패턴을 6~20자 한국어로. 없으면 빈 문자열"),
  rationale: z.string().describe("교사가 읽을 한국어 판단 근거 1~2문장. 답변에 없는 내용을 추측하지 말 것"),
  flags: z
    .array(z.enum(["off_topic", "instruction_like_text", "too_short", "self_reported_uncertainty", "mixed_language", "form_only"]))
    .describe("해당되는 특이 사항"),
});

export const ClassifyOutputSchema = z.object({
  results: z.array(ClassifyItemSchema),
});
export type ClassifyOutput = z.infer<typeof ClassifyOutputSchema>;

export const SynthesisOutputSchema = z.object({
  class_summary: z.string().describe("학급 전체 이해 상태를 교사에게 설명하는 한국어 2~3문장. 숫자는 주어진 집계만 사용"),
  patterns: z.array(
    z.object({
      key: z.string().describe("p1, p2 ... 또는 이전 진단 패턴과 같다면 그 key를 그대로 사용"),
      kind: z.enum(["misconception", "gap"]).describe("misconception: 기준과 어긋나는 생각 / gap: 틀리진 않았지만 빠진 이해"),
      label: z.string().describe("교사가 한눈에 알아볼 짧은 이름 (한국어, 25자 이내)"),
      description: z.string().describe("이 패턴이 무엇이며 왜 문제인지 한국어 1~2문장"),
      response_ids: z.array(z.string()).describe("이 패턴이 드러난 응답 ID 목록"),
      prior_key: z.string().describe("이전 진단의 같은 패턴 key. 없으면 빈 문자열"),
    }),
  ),
  recommendations: z.array(
    z.object({
      title: z.string().describe("교수 활동 이름 (한국어)"),
      target_pattern_keys: z.array(z.string()),
      why: z.string().describe("이 활동이 해당 패턴에 왜 효과적인지 한국어 1~2문장"),
      minutes: z.number().describe("예상 소요 시간(분), 3~15"),
      steps: z.array(z.string()).describe("교사가 바로 실행할 수 있는 단계 2~5개"),
      examples: z.array(z.string()).describe("판서/제시할 예문이나 타임라인 설명 0~4개"),
      ccqs: z.array(z.string()).describe("개념 확인 질문(Concept Checking Questions)과 기대 답 0~4개"),
    }),
  ),
  reassessment_draft: z.object({
    prompt: z.string().describe("같은 학습 목표를 새로운 맥락에서 확인하는 재평가 질문 (학생에게 보일 문장)"),
    note: z.string().describe("교사용 메모: 무엇을 확인하려는 질문인지 한국어 1문장"),
  }),
});
export type SynthesisOutput = z.infer<typeof SynthesisOutputSchema>;
