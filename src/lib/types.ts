import type { Personalization } from "./personalize";
// ClassLens 도메인 타입. 서버와 클라이언트가 공유한다.

/** 학생 응답에 대한 이해 증거 분류 (docs/PEDAGOGY.md 참고) */
export const CATEGORIES = ["understood", "partial", "misconception", "insufficient"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  understood: "개념 이해",
  partial: "부분 이해",
  misconception: "오개념 의심",
  insufficient: "판단 보류",
};

export const CATEGORY_HELP: Record<Category, string> = {
  understood: "평가 기준의 핵심을 자신의 말로 설명함",
  partial: "관련 있고 틀리지 않았지만 핵심 기준 일부가 빠짐 (예: 형태만 설명)",
  misconception: "기준과 어긋나는 구체적인 생각이 답변에 드러남 — 확정이 아닌 '의심'",
  insufficient: "증거가 부족해 판단하지 않음 (모름, 너무 짧음, 무관한 답 등)",
};

export const CRITERION_RATINGS = ["met", "partial", "not_evident", "contradicted"] as const;
export type CriterionRating = (typeof CRITERION_RATINGS)[number];

export const RATING_LABEL: Record<CriterionRating, string> = {
  met: "충족",
  partial: "일부",
  not_evident: "증거 없음",
  contradicted: "어긋남",
};

export type Confidence = 1 | 2 | 3; // 학생 자기 확신도: 1 잘 모르겠어요, 2 조금 헷갈려요, 3 확실해요
export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  1: "잘 모르겠어요",
  2: "조금 헷갈려요",
  3: "확실해요",
};

export type CheckStatus = "draft" | "open" | "closed";
export type CheckKind = "diagnostic" | "reassessment";
export type AnalysisSource = "ai" | "precomputed" | "mock";

export interface Criterion {
  id: string; // "c1"
  text: string;
}

export interface CheckDTO {
  id: string;
  position: number;
  kind: CheckKind;
  prompt: string;
  criteria: Criterion[];
  expectedMisconceptions: string[];
  askConfidence: boolean;
  status: CheckStatus;
  linkedCheckId: string | null;
  /** 학생별 재평가 설정 (재평가에만, 교사에게만 전달) */
  personalization: Personalization | null;
  createdAt: string;
  openedAt: string | null;
  closedAt: string | null;
}

export interface ParticipantDTO {
  id: string;
  nickname: string;
  createdAt: string;
  isSimulated: boolean;
}

export interface ResponseDTO {
  id: string;
  checkId: string;
  participantId: string;
  text: string;
  confidence: Confidence | null;
  createdAt: string;
  updatedAt: string;
}

export interface CriterionJudgement {
  criterionId: string;
  rating: CriterionRating;
  evidence: string; // 학생 답변의 원문 인용 (검증됨) 또는 ""
}

export interface ClassificationDTO {
  id: string;
  responseId: string;
  aiCategory: Category;
  aiConfidence: "high" | "medium" | "low";
  criteria: CriterionJudgement[];
  evidence: string[]; // 검증된 원문 인용
  rationale: string;
  flags: string[];
  patternKeys: string[];
  teacherCategory: Category | null;
  teacherNote: string | null;
  reviewedAt: string | null;
}

export interface PatternDTO {
  key: string; // "p1"
  kind: "misconception" | "gap";
  label: string;
  description: string;
  responseIds: string[];
  priorKey: string | null; // 재평가에서 이전 진단의 패턴과 같은 경우
}

export type RecommendationStatus = "suggested" | "selected" | "dismissed";

export interface RecommendationDTO {
  id: string;
  title: string;
  targetPatternKeys: string[];
  why: string;
  minutes: number;
  steps: string[];
  examples: string[];
  ccqs: string[];
  status: RecommendationStatus;
}

export interface AnalysisSummary {
  classSummary: string;
  patterns: PatternDTO[];
  recommendations: RecommendationDTO[];
  reassessmentDraft: { prompt: string; note: string } | null;
}

export interface AnalysisRunDTO {
  id: string;
  checkId: string;
  source: AnalysisSource;
  model: string | null;
  promptVersion: string;
  status: "running" | "done" | "error";
  error: string | null;
  summary: AnalysisSummary | null;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
  responseCount: number;
  classifications: ClassificationDTO[];
}

export interface LessonDTO {
  id: string;
  joinCode: string;
  title: string;
  subject: string;
  gradeLabel: string;
  learningGoal: string;
  isDemo: boolean;
  joinOpen: boolean;
  createdAt: string;
}

export interface TeacherLessonState {
  lesson: LessonDTO;
  checks: CheckDTO[];
  participants: ParticipantDTO[];
  responses: ResponseDTO[];
  analyses: AnalysisRunDTO[]; // 각 check의 최신 분석만
  aiAvailable: boolean;
  serverTime: string;
}

export interface StudentState {
  lessonTitle: string;
  nickname: string;
  joinOpen: boolean;
  activeCheck: {
    id: string;
    prompt: string;
    askConfidence: boolean;
    kind: CheckKind;
    status: CheckStatus;
  } | null;
  myResponse: { text: string; confidence: Confidence | null; updatedAt: string } | null;
  answeredCount: number;
}

export function effectiveCategory(c: Pick<ClassificationDTO, "aiCategory" | "teacherCategory">): Category {
  return c.teacherCategory ?? c.aiCategory;
}
