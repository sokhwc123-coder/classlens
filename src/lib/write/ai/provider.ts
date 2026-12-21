import type { AiMode, CoachReply, Stage } from "../types";

/** AI 에 보내는 맥락. 학생 이름·DB ID 는 절대 넣지 않는다. */
export interface CoachContext {
  mode: Exclude<AiMode, "off">;
  stage: Stage;
  gradeLabel: string;
  taskPrompt: string;
  minWords: number;
  maxWords: number;
  /** 현재 단계의 학생 글 (1 = 구상 메모, 2 = 초안, 3 = 최종) */
  studentText: string;
  /** 학생이 입력한 질문 (ask/words). locate 는 빈 문자열 */
  question: string;
}

export interface VivaContext {
  taskPrompt: string;
  gradeLabel: string;
  finalText: string;
  draftText: string;
}

export interface VivaDraft {
  quote: string;
  question: string;
  lookFor: string;
}

export interface WriteUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface WriteAiProvider {
  readonly name: "ai" | "mock";
  readonly model: string;
  coach(ctx: CoachContext): Promise<{ reply: CoachReply; usage: WriteUsage }>;
  viva(ctx: VivaContext): Promise<{ questions: VivaDraft[]; usage: WriteUsage }>;
}

export class WriteAiError extends Error {
  constructor(
    message: string,
    public userMessage: string,
  ) {
    super(message);
  }
}
