// 쓰기 발자국: 화면·서버가 함께 쓰는 이름표와 기준값. 문구를 바꿀 땐 여기만 고친다.
import type { AiMode, AiPolicy, CheckpointKind, FollowUp, LocateItem, Stage } from "./types";

export const STAGES: Stage[] = [1, 2, 3, 4];

export const STAGE_LABEL: Record<Stage, string> = { 1: "구상", 2: "초안", 3: "고쳐쓰기", 4: "점검·제출" };
export const STAGE_HELP: Record<Stage, string> = {
  1: "무엇을 쓸지 메모합니다. 한국어로 적어도 됩니다.",
  2: "영어로 처음부터 끝까지 써 봅니다. 완벽하지 않아도 됩니다.",
  3: "초안을 다시 읽고 고칩니다.",
  4: "체크리스트를 확인하고 제출합니다.",
};

export const MODE_LABEL: Record<AiMode, string> = {
  off: "사용 안 함",
  ask: "질문으로만",
  locate: "문제 위치만",
  words: "단어 찾기",
};
export const MODE_HELP: Record<AiMode, string> = {
  off: "이 단계에서는 AI 도움을 쓸 수 없습니다.",
  ask: "생각을 넓히는 질문만 받습니다. AI가 영어 문장을 써 주지 않습니다.",
  locate: "어느 부분을 다시 볼지와 문제 종류만 알려 줍니다. 고친 문장은 주지 않습니다.",
  words: "한국어 뜻으로 영어 단어 후보와 뜻 차이를 찾습니다. 예문은 주지 않습니다.",
};
/** 정책상 어떤 단계에서도 고를 수 없는 수준 — 화면에 '없음'으로 보여 준다 */
export const NEVER_MODE_LABEL = "대신 써 주기";

export const FEEDBACK_TYPE_LABEL: Record<LocateItem["type"], string> = {
  grammar: "문법",
  vocabulary: "어휘",
  organization: "구성·연결",
  content: "내용",
  mechanics: "철자·문장부호",
};

export const FOLLOWUP_LABEL: Record<FollowUp, string> = {
  applied: "힌트를 보고 고침",
  changed_own_way: "스스로 다르게 고침",
  unchanged: "그대로 둠",
  removed: "그 부분을 지움",
};

export const CHECKPOINT_LABEL: Record<CheckpointKind, string> = {
  burst_after_away: "화면 이탈 직후 큰 증가",
  large_paste: "긴 붙여넣기",
  paste_blocked_repeated: "막힌 붙여넣기 반복",
  final_unlike_draft: "초안과 크게 다른 최종 글",
};
export const CHECKPOINT_HELP: Record<CheckpointKind, string> = {
  burst_after_away: "다른 화면에 다녀온 직후 많은 단어가 한 번에 나타났습니다. 메모를 옮겨 적었을 수도 있습니다. 구술 질문으로 확인해 보세요.",
  large_paste: "허용된 붙여넣기 중 긴 것이 있었습니다. 무엇을 붙여 넣었는지 물어보세요.",
  paste_blocked_repeated: "막힌 붙여넣기를 여러 번 시도했습니다. 어디서 가져오려 했는지 물어보세요.",
  final_unlike_draft: "최종 글 대부분이 초안과 다르지만 고쳐쓰기 단계의 입력 기록은 적습니다. 어떻게 다시 썼는지 물어보세요.",
};

/** 확인 지점 문턱값 — 화면에 그대로 보여 준다 (docs/writetrail/DESIGN.md §8) */
export const THRESHOLDS = {
  awayMsForBurst: 30_000,
  burstWords: 25,
  largePasteWords: 15,
  pasteBlockedRepeat: 3,
  unlikeDraftRatio: 0.7,
  /** final_unlike_draft 에서 '고쳐쓰기 입력 기록이 적다'의 기준: 3단계 스냅숏 수 */
  fewRevisionSnapshots: 3,
} as const;

export const SNAPSHOT_INTERVAL_MS = 5_000;
export const MAX_SNAPSHOTS_PER_STUDENT = 600;
export const MAX_TEXT_CHARS = 4_000;
export const MAX_AI_REQUESTS_PER_STAGE = 5;

/** 기본: 쓰는 동안 AI 없음. 수행평가는 학생 혼자 쓰고, AI는 제출 뒤 교사 쪽(피드백 초안·구술 질문)에서만 쓴다 (D-23) */
export const NO_AI_POLICY: AiPolicy = {
  stages: {
    "1": { modes: [], maxRequests: 0 },
    "2": { modes: [], maxRequests: 0 },
    "3": { modes: [], maxRequests: 0 },
  },
  paste: "block",
};
/** 선택: 사전처럼 쓰는 '단어 찾기'만 허용 (종이 사전을 허용하는 평가와 같은 수준) */
export const DICTIONARY_POLICY: AiPolicy = {
  stages: {
    "1": { modes: [], maxRequests: 0 },
    "2": { modes: ["words"], maxRequests: 3 },
    "3": { modes: ["words"], maxRequests: 2 },
  },
  paste: "block",
};
/** 선택: 연습·형성평가용. 단계별 도움을 허용 (대신 써 주기는 여전히 없음) */
export const GUIDED_AI_POLICY: AiPolicy = {
  stages: {
    "1": { modes: ["ask", "words"], maxRequests: 3 },
    "2": { modes: ["words"], maxRequests: 3 },
    "3": { modes: ["locate"], maxRequests: 2 },
  },
  paste: "block",
};
export const DEFAULT_POLICY: AiPolicy = NO_AI_POLICY;

export const POLICY_PRESETS: { id: "no_ai" | "dictionary" | "guided"; label: string; help: string; policy: AiPolicy }[] = [
  {
    id: "no_ai",
    label: "AI 없이 (기본)",
    help: "수행평가 권장. 쓰는 동안 AI를 쓸 수 없고, 제출 뒤 피드백 초안·구술 질문에만 AI를 씁니다.",
    policy: NO_AI_POLICY,
  },
  {
    id: "dictionary",
    label: "사전처럼 단어 찾기만",
    help: "종이 사전을 허용하는 평가와 같은 수준. 한국어 뜻 → 영어 단어 후보만, 예문은 없습니다.",
    policy: DICTIONARY_POLICY,
  },
  {
    id: "guided",
    label: "단계별 도움 (연습용)",
    help: "형성평가·연습 쓰기용. 질문·단어·문제 위치까지. 성적에 들어가는 평가에는 권하지 않습니다.",
    policy: GUIDED_AI_POLICY,
  },
];

/** 쓰는 동안 AI 도움을 하나라도 허용하는지 */
export const allowsAiDuringWriting = (p: AiPolicy) => (["1", "2", "3"] as const).some((k) => p.stages[k].modes.length > 0 && p.stages[k].maxRequests > 0);

export const L2_NOTE = "영어로 쓸 때는 멈추고, 지우고, 다시 쓰는 일이 많습니다. 느리거나 멈춘 시간은 문제가 아닙니다.";
export const NOT_A_DETECTOR = "이 도구는 AI 사용 여부를 판정하지 않습니다. '확인할 지점'은 학생과 대화로 확인할 곳입니다.";
