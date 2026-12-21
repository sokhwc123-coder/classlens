import { z } from "zod";

const trimmed = (max: number, label: string) =>
  z
    .string({ message: `${label}을(를) 입력해 주세요.` })
    .transform((s) => s.trim())
    .pipe(z.string().max(max, `${label}은(는) ${max}자 이내로 입력해 주세요.`));

const required = (max: number, label: string) =>
  trimmed(max, label).pipe(z.string().min(1, `${label}을(를) 입력해 주세요.`));

export const criteriaInput = z
  .array(trimmed(300, "평가 기준"))
  .transform((arr) => arr.filter((s) => s.length > 0))
  .pipe(z.array(z.string()).min(1, "평가 기준을 1개 이상 입력해 주세요.").max(6, "평가 기준은 최대 6개까지 입력할 수 있습니다."));

export const misconceptionsInput = z
  .array(trimmed(200, "예상 오개념"))
  .transform((arr) => arr.filter((s) => s.length > 0))
  .pipe(z.array(z.string()).max(8, "예상 오개념은 최대 8개까지 입력할 수 있습니다."))
  .default([]);

export const checkInput = z.object({
  prompt: required(1500, "질문"),
  criteria: criteriaInput,
  expectedMisconceptions: misconceptionsInput,
  askConfidence: z.boolean().default(true),
});

export const createLessonInput = z.object({
  title: required(100, "수업 제목"),
  subject: trimmed(40, "교과").default("영어"),
  gradeLabel: trimmed(40, "대상").default(""),
  learningGoal: required(500, "학습 목표"),
  check: checkInput,
  accessCode: z.string().max(100).optional(),
});

export const createReassessmentInput = checkInput.extend({
  linkedCheckId: z.string().uuid("연결할 진단을 찾을 수 없습니다.").nullable().default(null),
  /** 학생별 재평가: 1차 결과에 따라 덧붙일 한 줄 (null 이면 모든 학생에게 같은 질문) */
  personalization: z
    .object({ support: trimmed(200, "생각할 거리"), challenge: trimmed(200, "도전 과제") })
    .nullable()
    .default(null),
  openNow: z.boolean().default(true),
});

export const updateCheckInput = z.object({
  status: z.enum(["draft", "open", "closed"]).optional(),
});

export const updateLessonInput = z.object({
  joinOpen: z.boolean().optional(),
  title: required(100, "수업 제목").optional(),
});

export const joinInput = z.object({
  code: z
    .string()
    .transform((s) => s.replace(/\D/g, ""))
    .pipe(z.string().length(6, "참여 코드는 6자리 숫자입니다.")),
  nickname: required(20, "이름(별명)"),
});

export const submitResponseInput = z.object({
  checkId: z.string().uuid("질문을 찾을 수 없습니다."),
  text: required(1000, "답변"),
  confidence: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable().default(null),
});

export const overrideInput = z.object({
  teacherCategory: z.enum(["understood", "partial", "misconception", "insufficient"]).nullable(),
  teacherNote: trimmed(500, "메모").nullable().optional(),
});

export const recommendationStatusInput = z.object({
  status: z.enum(["suggested", "selected", "dismissed"]),
});
