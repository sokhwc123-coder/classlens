import { z } from "zod";

// 쓰기 발자국 AI 출력 스키마 (Structured Outputs). 서버는 파싱 후 guards.ts 로 다시 검사한다.

export const AskOutputSchema = z.object({
  questions: z.array(z.string().describe("학생이 스스로 생각하도록 돕는 한국어 질문 한 문장. 영어 문장·예시 문장 금지")).describe("1~3개"),
});

export const LocateOutputSchema = z.object({
  items: z
    .array(
      z.object({
        quote: z.string().describe("학생 글에서 글자 그대로 복사한 짧은 부분 (고치지 말 것)"),
        type: z.enum(["grammar", "vocabulary", "organization", "content", "mechanics"]),
        hint: z.string().describe("무엇을 다시 볼지 알려 주는 한국어 힌트 한두 문장. 고친 문장·정답 표현 금지"),
      }),
    )
    .describe("0~4개"),
  strength: z.string().describe("이 글에서 잘한 점 한 줄 (한국어)"),
});

export const WordsOutputSchema = z.object({
  items: z
    .array(
      z.object({
        word: z.string().describe("영어 단어 하나 또는 2~3단어 이내의 짧은 표현. 문장 금지"),
        pos: z.string().describe("품사 (한국어, 예: 형용사)"),
        meaning: z.string().describe("한국어 뜻과 다른 후보와의 쓰임 차이. 영어 예문 금지"),
      }),
    )
    .describe("0~3개"),
});

export const VivaOutputSchema = z.object({
  questions: z
    .array(
      z.object({
        quote: z.string().describe("학생 최종 글에서 글자 그대로 복사한 문장 또는 구절"),
        question: z.string().describe("학생에게 물을 질문 (한국어, 필요하면 쉬운 영어 짧게)"),
        look_for: z.string().describe("교사가 학생 대답에서 들어 볼 포인트 (한국어)"),
      }),
    )
    .describe("정확히 3개"),
});

export type AskOutput = z.infer<typeof AskOutputSchema>;
export type LocateOutput = z.infer<typeof LocateOutputSchema>;
export type WordsOutput = z.infer<typeof WordsOutputSchema>;
export type VivaOutput = z.infer<typeof VivaOutputSchema>;
