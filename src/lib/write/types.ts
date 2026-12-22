// 쓰기 발자국(WriteTrail) 공용 타입 — 서버·화면·데모가 모두 이 파일을 기준으로 한다.
// 설계: docs/writetrail/DESIGN.md

/** 1 구상 · 2 초안 · 3 고쳐쓰기 · 4 점검·제출 */
export type Stage = 1 | 2 | 3 | 4;

/**
 * 단계별 AI 도움 수준. '대신 써 주기'는 의도적으로 없다.
 * - off: 사용 안 함
 * - ask: 질문으로만 (생각을 돕는 질문, 영어 문장 제공 없음)
 * - locate: 문제 위치만 (학생 문장 인용 + 문제 유형 + 한국어 힌트, 고친 문장 없음)
 * - words: 단어 찾기 (한국어 뜻 → 영어 단어 후보, 품사·뜻 차이. 예문 없음)
 */
export type AiMode = "off" | "ask" | "locate" | "words";

export interface StagePolicy {
  /** 이 단계에서 허용하는 도움 (복수 가능, 빈 배열 = 사용 안 함) */
  modes: Exclude<AiMode, "off">[];
  /** 이 단계 AI 요청 최대 횟수 (0~5) */
  maxRequests: number;
}

export interface AiPolicy {
  /** 키: "1" | "2" | "3" (점검 단계 4는 AI 없음) */
  stages: Record<"1" | "2" | "3", StagePolicy>;
  /** 외부 붙여넣기: block = 막고 시도만 기록, allow = 허용하고 기록 */
  paste: "block" | "allow";
}

export interface RubricLevel {
  /** 3 = 잘함, 2 = 보통, 1 = 노력 필요 (숫자는 수준 표시이며 점수 환산은 교사·학교 규정) */
  level: 1 | 2 | 3;
  descriptor: string;
}
export interface RubricCriterion {
  id: string; // c1, c2 …
  name: string; // 예: 과제 수행, 구성과 연결, 언어 사용
  levels: RubricLevel[]; // 3개
}

export type TaskStatus = "draft" | "open" | "closed";
export type Source = "ai" | "precomputed" | "mock" | "rule";

export interface TaskDTO {
  id: string;
  joinCode: string;
  title: string;
  prompt: string; // 학생에게 보이는 영어 쓰기 과제 (한국어 안내 포함 가능)
  gradeLabel: string;
  minWords: number;
  maxWords: number;
  timeLimitMin: number;
  rubric: RubricCriterion[];
  policy: AiPolicy;
  status: TaskStatus;
  /** 교사가 연 최대 단계. 학생은 이 단계까지 진행 가능 */
  currentStage: Stage;
  isDemo: boolean;
  createdAt: string;
  openedAt: string | null;
  closedAt: string | null;
}

// ---------- 기록 ----------

export type EventKind = "paste" | "paste_blocked" | "away" | "ai" | "stage" | "submit";

export interface AiExchange {
  mode: Exclude<AiMode, "off">;
  /** 학생이 입력한 질문(ask/words) 또는 빈 문자열(locate) */
  request: string;
  reply: CoachReply;
  source: Source;
}

export type EventData =
  | { kind: "paste"; chars: number; words: number }
  | { kind: "paste_blocked"; chars: number }
  | { kind: "away"; ms: number }
  | { kind: "ai"; exchange: AiExchange }
  | { kind: "stage"; from: Stage; to: Stage }
  | { kind: "submit" };

export interface TrailEvent {
  /** 과제 시작(openedAt) 기준 경과 ms. 학생 기기 시계가 아니라 서버가 보정한 값 */
  tMs: number;
  stage: Stage;
  data: EventData;
}

export interface Snapshot {
  tMs: number;
  stage: Stage;
  /** 그 시점의 해당 단계 글 전체 (1단계 = 구상 메모, 2 = 초안, 3·4 = 최종) */
  text: string;
}

// ---------- AI 도움 응답 ----------

export interface AskReply {
  mode: "ask";
  /** 한국어 질문 1~3개 */
  questions: string[];
}
export interface LocateItem {
  /** 학생 글에서 그대로 인용한 부분 (가드가 부분 문자열 검사) */
  quote: string;
  type: "grammar" | "vocabulary" | "organization" | "content" | "mechanics";
  /** 한국어 힌트. 고친 문장 금지 */
  hint: string;
}
export interface LocateReply {
  mode: "locate";
  items: LocateItem[]; // 최대 4개
  /** 잘한 점 한 줄 (한국어) */
  strength: string;
}
export interface WordItem {
  word: string;
  pos: string; // 품사 (한국어)
  meaning: string; // 한국어 뜻·쓰임 차이
}
export interface WordsReply {
  mode: "words";
  items: WordItem[]; // 최대 3개
}
export type CoachReply = AskReply | LocateReply | WordsReply;

// ---------- 지표·확인 지점 ----------

export type CheckpointKind = "burst_after_away" | "large_paste" | "paste_blocked_repeated" | "final_unlike_draft";

export interface Checkpoint {
  kind: CheckpointKind;
  tMs: number | null;
  /** 한국어 설명 (근거 수치 포함). 판정 문구 금지 */
  detail: string;
}

export type FollowUp = "applied" | "changed_own_way" | "unchanged" | "removed";

export interface AiFollowUp {
  /** 몇 번째 AI 사건인지 (events 중 ai 순서, 0부터) */
  eventIndex: number;
  quote: string;
  type: LocateItem["type"];
  hint: string;
  followUp: FollowUp;
  /** 최종 글에서 해당 부분이 바뀐 결과 (있으면) */
  after: string | null;
}

export interface ProcessMetrics {
  activeMs: number; // 입력이 있었던 시간 합 (스냅숏 간격 기준)
  totalMs: number; // 첫 기록 ~ 제출(또는 마지막 기록)
  awayCount: number;
  awayMs: number;
  pasteCount: number;
  pasteBlockedCount: number;
  aiCount: number;
  aiByStage: Record<"1" | "2" | "3", number>;
  deletedChars: number; // 스냅숏 사이 지운 양 합
  maxJumpWords: number; // 스냅숏 하나 사이 최대 단어 증가
  maxJumpAtMs: number | null;
  draftWords: number;
  finalWords: number;
  changedSentences: number; // 초안 → 최종 바뀐(새로 생기거나 고친) 문장 수
  totalFinalSentences: number;
  /** 시간에 따른 단어 수 [tMs, words] (그래프용, 최대 120점) */
  wordSeries: [number, number][];
}

// ---------- 화면 상태 ----------

export interface StudentRow {
  id: string;
  nickname: string;
  isSimulated: boolean;
  consented: boolean;
  stage: Stage;
  words: number;
  lastActiveAt: string | null;
  submitted: boolean;
  aiCount: number;
  awayCount: number;
  pasteCount: number; // 허용된 붙여넣기 + 막힌 시도
  checkpointCount: number;
}

export interface TeacherTaskState {
  task: TaskDTO;
  students: StudentRow[];
  aiAvailable: boolean; // 서버에 AI 키가 있는지 (없으면 규칙 기반·데모만)
  serverNow: string;
}

export interface VivaQuestion {
  quote: string; // 학생 최종 글 인용
  question: string; // 학생에게 물을 질문 (한국어, 필요 시 쉬운 영어)
  lookFor: string; // 교사가 들어 볼 포인트
  result: "explained" | "partly" | "not_explained" | null;
  note: string;
}

/**
 * 제출 후 피드백: 제출한 최종 글에서 '다시 볼 곳'(원문 인용 + 유형 + 한국어 힌트, 고친 문장 없음)과 잘한 점.
 * AI(또는 체험용 규칙)가 초안을 만들고, 교사가 확인·수정한 뒤 보내야(releasedAt) 학생에게 보인다.
 */
export interface SubmissionFeedback {
  items: LocateItem[];
  strength: string;
  source: Source;
  /** 교사가 학생에게 보낸 시각. null = 교사 확인 전 초안 (학생에게 안 보임) */
  releasedAt: string | null;
  /** 교사가 초안을 고쳤는지 (항목 삭제·힌트 수정) */
  editedByTeacher: boolean;
}

export interface Review {
  viva: VivaQuestion[] | null;
  vivaSource: Source | null;
  rubricScores: Record<string, 1 | 2 | 3>;
  teacherNote: string;
  feedback: SubmissionFeedback | null;
  updatedAt: string | null;
}

export interface StudentReport {
  task: TaskDTO;
  student: StudentRow;
  planText: string;
  draftText: string;
  finalText: string;
  reflection: string;
  submittedAt: string | null;
  snapshots: Snapshot[];
  events: TrailEvent[];
  metrics: ProcessMetrics;
  checkpoints: Checkpoint[];
  followUps: AiFollowUp[];
  review: Review;
}

export interface ClassSummary {
  task: TaskDTO;
  studentCount: number;
  submittedCount: number;
  /** 단계별 AI 사용 횟수와 사용 학생 수 */
  aiUse: { stage: "1" | "2" | "3"; requests: number; students: number }[];
  /** '다시 볼 곳' 유형별 (학생 수, 항목 수): 제출 후 피드백(초안 포함) + 쓰는 중 '문제 위치만' 도움 */
  feedbackTypes: { type: LocateItem["type"]; students: number; items: number }[];
  /** 피드백 후속 행동 합계 */
  followUps: Record<FollowUp, number>;
  /** 확인 지점이 있는 학생 수 (종류별) */
  checkpoints: { kind: CheckpointKind; students: number }[];
  /** 기준별 교사 채점 분포 (채점한 학생만) */
  rubric: { criterionId: string; name: string; counts: Record<"1" | "2" | "3", number> }[];
  vivaDone: number;
  /** 제출 후 피드백: 초안이 있는 학생 수, 학생에게 보낸 학생 수 */
  feedback: { drafted: number; released: number };
  /** 쓰는 동안 AI 도움을 하나라도 허용했는지 */
  aiDuringWriting: boolean;
  /** 규칙으로 만든 다음 수업 지도 포인트 (한국어 2~4줄) */
  nextSteps: string[];
}

export interface StudentState {
  task: Pick<TaskDTO, "id" | "title" | "prompt" | "minWords" | "maxWords" | "timeLimitMin" | "policy" | "status" | "currentStage" | "isDemo" | "openedAt">;
  me: { id: string; nickname: string; consented: boolean };
  stage: Stage;
  planText: string;
  draftText: string;
  finalText: string;
  reflection: string;
  submittedAt: string | null;
  /** 이 학생의 AI 사용 내역 (자기 것만) */
  aiLog: { stage: Stage; tMs: number; exchange: AiExchange }[];
  /** 단계별 남은 AI 요청 수 */
  aiRemaining: Record<"1" | "2" | "3", number>;
  aiAvailable: boolean;
  /** 교사가 보낸 제출 후 피드백 (보내기 전에는 null) */
  feedback: Pick<SubmissionFeedback, "items" | "strength" | "source" | "releasedAt"> | null;
  /** 제출 뒤 내 쓰기 과정 요약 (제출 전에는 null) */
  myProcess: { writingMs: number; draftWords: number; finalWords: number; revisedSentences: number; deletedChars: number } | null;
  serverNow: string;
}

/** POST /api/write/me/sync 요청 */
export interface SyncInput {
  stage: Stage;
  planText?: string;
  draftText?: string;
  finalText?: string;
  /** 클라이언트가 보낸 경과 ms (서버가 openedAt 기준으로 보정·검증) */
  snapshot?: { tMs: number; text: string };
  events?: { tMs: number; data: Exclude<EventData, { kind: "ai" } | { kind: "submit" }> }[];
}
