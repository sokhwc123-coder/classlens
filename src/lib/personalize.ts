// 학생별 재평가: 1차 결과에 따라 같은 질문 뒤에 한 줄을 덧붙인다 (클라이언트·서버 공용, 순수 함수).
// 평가 기준은 모든 학생이 같으므로 분석과 1차↔재평가 비교는 그대로 유지된다.
import type { Category } from "./types";

export type PersonalGroup = "support" | "standard" | "challenge";

export interface Personalization {
  support: string;
  challenge: string;
  /** participantId → 그룹. 재평가를 만든 순간의 1차 판단(교사 수정 우선)으로 정한다. */
  assignments: Record<string, PersonalGroup>;
}

export const GROUP_LABEL: Record<PersonalGroup, string> = {
  support: "생각할 거리 추가",
  standard: "기본 질문",
  challenge: "도전 과제 추가",
};

export const GROUP_HELP: Record<PersonalGroup, string> = {
  support: "1차에서 오개념 의심 또는 판단 보류였던 학생",
  standard: "1차에서 부분 이해였거나 1차에 답하지 않은 학생",
  challenge: "1차에서 개념 이해였던 학생",
};

export function groupFor(category: Category | null | undefined): PersonalGroup {
  if (category === "understood") return "challenge";
  if (category === "misconception" || category === "insufficient") return "support";
  return "standard";
}

export function assignGroups(rows: { participantId: string; category: Category }[]): Record<string, PersonalGroup> {
  const out: Record<string, PersonalGroup> = {};
  for (const r of rows) out[r.participantId] = groupFor(r.category);
  return out;
}

export function groupOf(p: Personalization | null | undefined, participantId: string): PersonalGroup {
  return p?.assignments[participantId] ?? "standard";
}

/** 학생 화면에 보일 질문. 그룹 이름(진단 결과)은 학생에게 보이지 않는다. */
export function promptFor(base: string, p: Personalization | null | undefined, participantId: string): string {
  const g = groupOf(p, participantId);
  if (g === "support" && p?.support.trim()) return `${base}\n\n생각할 거리: ${p.support.trim()}`;
  if (g === "challenge" && p?.challenge.trim()) return `${base}\n\n도전 과제: ${p.challenge.trim()}`;
  return base;
}

export function groupCounts(p: Personalization | null | undefined, participantIds: string[]): Record<PersonalGroup, number> {
  const c: Record<PersonalGroup, number> = { support: 0, standard: 0, challenge: 0 };
  for (const id of participantIds) c[groupOf(p, id)]++;
  return c;
}
