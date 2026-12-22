// 쓰기 발자국 입력 검증 (zod v4). 메시지는 화면에 그대로 보여 줄 수 있는 한국어.
import { z } from "zod";
import { MAX_AI_REQUESTS_PER_STAGE, MAX_TEXT_CHARS } from "./policy";

const trimmed = (max: number, label: string) =>
  z
    .string({ message: `${label}을(를) 입력해 주세요.` })
    .transform((s) => s.trim())
    .pipe(z.string().max(max, `${label}은(는) ${max}자 이내로 입력해 주세요.`));

const required = (max: number, label: string) => trimmed(max, label).pipe(z.string().min(1, `${label}을(를) 입력해 주세요.`));

const stageNum = z
  .number({ message: "단계 값이 올바르지 않습니다." })
  .int("단계 값이 올바르지 않습니다.")
  .min(1, "단계 값이 올바르지 않습니다.")
  .max(4, "단계 값이 올바르지 않습니다.") as unknown as z.ZodType<1 | 2 | 3 | 4>;

/** AI 도움 수준. '대신 써 주기(write)' 같은 값은 존재하지 않으므로 거절된다. */
export const aiModeInput = z.enum(["ask", "locate", "words"], {
  message: "AI 도움 수준은 '질문으로만', '문제 위치만', '단어 찾기' 중에서만 고를 수 있습니다. ('대신 써 주기'는 없습니다)",
});

const stagePolicyInput = z.object({
  modes: z
    .array(aiModeInput)
    .max(3, "AI 도움 수준이 너무 많습니다.")
    .refine((a) => new Set(a).size === a.length, "같은 AI 도움 수준이 두 번 들어 있습니다."),
  maxRequests: z
    .number({ message: "AI 요청 횟수를 숫자로 입력해 주세요." })
    .int("AI 요청 횟수는 정수여야 합니다.")
    .min(0, "AI 요청 횟수는 0 이상이어야 합니다.")
    .max(MAX_AI_REQUESTS_PER_STAGE, `AI 요청 횟수는 단계마다 최대 ${MAX_AI_REQUESTS_PER_STAGE}회입니다.`),
});

export const policyInput = z.object(
  {
    stages: z.object(
      { "1": stagePolicyInput, "2": stagePolicyInput, "3": stagePolicyInput },
      { message: "단계별 AI 설정(구상·초안·고쳐쓰기)이 모두 필요합니다." },
    ),
    paste: z.enum(["block", "allow"], { message: "붙여넣기 설정은 '막기' 또는 '허용하고 기록' 중 하나입니다." }),
  },
  { message: "AI 사용 규칙을 입력해 주세요." },
);

const levelInput = z.object({
  level: z.union([z.literal(1), z.literal(2), z.literal(3)], { message: "수준은 1, 2, 3 중 하나입니다." }),
  descriptor: required(300, "수준 설명"),
});

const criterionInput = z.object({
  id: z.string().max(20).optional(),
  name: required(60, "평가 기준 이름"),
  levels: z
    .array(levelInput, { message: "평가 기준마다 3단계 설명이 필요합니다." })
    .length(3, "평가 기준마다 정확히 3단계(잘함·보통·노력 필요) 설명이 필요합니다.")
    .refine((ls) => new Set(ls.map((l) => l.level)).size === 3, "평가 기준의 3단계는 3, 2, 1 수준이 하나씩 있어야 합니다."),
});

/** 루브릭: 1~5개 기준. id 는 서버가 c1, c2… 로 다시 붙인다. 수준은 3→1 순서로 정렬한다. */
export const rubricInput = z
  .array(criterionInput, { message: "루브릭을 입력해 주세요." })
  .min(1, "루브릭 기준을 1개 이상 입력해 주세요.")
  .max(5, "루브릭 기준은 최대 5개까지 만들 수 있습니다.")
  .transform((cs) =>
    cs.map((c, i) => ({
      id: `c${i + 1}`,
      name: c.name,
      levels: [...c.levels].sort((a, b) => b.level - a.level),
    })),
  );

const intIn = (label: string, min: number, max: number) =>
  z
    .number({ message: `${label}을(를) 숫자로 입력해 주세요.` })
    .int(`${label}은(는) 정수여야 합니다.`)
    .min(min, `${label}은(는) ${min} 이상이어야 합니다.`)
    .max(max, `${label}은(는) ${max} 이하여야 합니다.`);

export const createTaskInput = z
  .object({
    title: required(100, "과제 제목"),
    prompt: required(2000, "쓰기 과제"),
    gradeLabel: trimmed(40, "대상").default(""),
    minWords: intIn("최소 단어 수", 10, 1000),
    maxWords: intIn("최대 단어 수", 10, 1000),
    timeLimitMin: intIn("제한 시간(분)", 10, 90),
    rubric: rubricInput,
    policy: policyInput,
    accessCode: z.string().max(100).optional(),
  })
  .refine((v) => v.minWords < v.maxWords, { message: "최소 단어 수는 최대 단어 수보다 작아야 합니다.", path: ["minWords"] });

export const updateTaskInput = z
  .object({
    status: z.enum(["open", "closed"], { message: "과제 상태는 '시작(open)' 또는 '마감(closed)'만 바꿀 수 있습니다." }).optional(),
    currentStage: stageNum.optional(),
  })
  .refine((v) => v.status !== undefined || v.currentStage !== undefined, { message: "바꿀 내용이 없습니다." });

/** ClassLens joinInput 과 같은 규칙 */
export const writeJoinInput = z.object({
  code: z
    .string({ message: "참여 코드를 입력해 주세요." })
    .transform((s) => s.replace(/\D/g, ""))
    .pipe(z.string().length(6, "참여 코드는 6자리 숫자입니다.")),
  nickname: required(20, "이름(별명)"),
});

const text = (label: string) =>
  z.string({ message: `${label} 형식이 올바르지 않습니다.` }).max(MAX_TEXT_CHARS, `${label}은(는) ${MAX_TEXT_CHARS}자까지 쓸 수 있습니다.`);
const nonNegInt = (label: string, max: number) =>
  z
    .number({ message: `${label} 값이 올바르지 않습니다.` })
    .int(`${label} 값이 올바르지 않습니다.`)
    .min(0, `${label} 값이 올바르지 않습니다.`)
    .max(max, `${label} 값이 너무 큽니다.`);

const H3 = 3 * 60 * 60 * 1000;
const syncEventInput = z.object({
  tMs: nonNegInt("시각", H3),
  data: z.discriminatedUnion(
    "kind",
    [
      z.object({ kind: z.literal("paste"), chars: nonNegInt("붙여넣기 글자 수", 100_000), words: nonNegInt("붙여넣기 단어 수", 20_000) }),
      z.object({ kind: z.literal("paste_blocked"), chars: nonNegInt("붙여넣기 글자 수", 100_000) }),
      z.object({ kind: z.literal("away"), ms: nonNegInt("이탈 시간", H3) }),
      z.object({ kind: z.literal("stage"), from: stageNum, to: stageNum }),
    ],
    { message: "기록 종류가 올바르지 않습니다." },
  ),
});

export const syncInput = z.object({
  stage: stageNum,
  planText: text("구상 메모").optional(),
  draftText: text("초안").optional(),
  finalText: text("최종 글").optional(),
  snapshot: z.object({ tMs: nonNegInt("시각", H3), text: text("글") }).optional(),
  events: z.array(syncEventInput).max(50, "한 번에 보낼 수 있는 기록이 너무 많습니다.").default([]),
});

export const coachInput = z.object({
  mode: aiModeInput,
  question: trimmed(300, "질문").optional(),
});

export const submitInput = z.object({
  reflection: trimmed(500, "한 줄 성찰").default(""),
});

const vivaItemInput = z.object({
  quote: z.string().max(600),
  question: z.string().max(600),
  lookFor: z.string().max(600),
  result: z.enum(["explained", "partly", "not_explained"]).nullable().default(null),
  note: trimmed(500, "확인 메모").default(""),
});

const feedbackItemInput = z.object({
  quote: z.string().min(1).max(600),
  type: z.enum(["grammar", "vocabulary", "organization", "content", "mechanics"], { message: "피드백 유형이 올바르지 않습니다." }),
  hint: trimmed(400, "피드백 힌트"),
});

export const reviewInput = z.object({
  /** 제출 후 피드백: 교사가 고친 내용 (null = 초안 삭제) */
  feedback: z
    .object({ items: z.array(feedbackItemInput).max(6, "피드백 항목은 최대 6개입니다."), strength: trimmed(300, "잘한 점").default("") })
    .nullable()
    .optional(),
  /** true = 학생에게 보내기, false = 보내기 취소 */
  feedbackRelease: z.boolean().optional(),
  viva: z.array(vivaItemInput).max(6, "구술 질문은 최대 6개입니다.").nullable().optional(),
  rubricScores: z.record(z.string().max(20), z.union([z.literal(1), z.literal(2), z.literal(3)], { message: "채점 수준은 1, 2, 3 중 하나입니다." })).optional(),
  teacherNote: trimmed(2000, "교사 메모").optional(),
});
