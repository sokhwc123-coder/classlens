// 최초 진단과 재평가를 학생 단위로 연결해 변화를 계산한다 (순수 함수, 클라이언트·테스트 공용).
import { effectiveCategory, type AnalysisRunDTO, type Category, type ParticipantDTO, type ResponseDTO } from "./types";

export interface StudentChange {
  participantId: string;
  nickname: string;
  before: Category | null; // null: 해당 질문에 응답 없음 또는 미분석
  after: Category | null;
  beforeText: string | null;
  afterText: string | null;
  beforePatterns: string[];
  afterPatterns: string[];
  direction: "improved" | "same" | "declined" | "incomparable";
}

export interface PatternChange {
  key: string;
  label: string;
  kind: "misconception" | "gap";
  before: number;
  after: number; // 재평가에서 같은 패턴(prior_key 연결)으로 확인된 학생 수
  persistentNicknames: string[]; // 두 번 모두 이 패턴에 속한 학생
}

export interface Comparison {
  bothAnswered: number;
  onlyBefore: number;
  onlyAfter: number;
  transitions: Record<Category, Record<Category, number>>;
  improved: number;
  same: number;
  declined: number;
  incomparable: number;
  beforeCounts: Record<Category, number>;
  afterCounts: Record<Category, number>;
  students: StudentChange[];
  patterns: PatternChange[];
  newPatterns: { key: string; label: string; kind: "misconception" | "gap"; count: number }[];
}

/** 이해 수준의 순서. 판단 보류는 수준이 아니므로 비교 대상에서 제외한다. */
const LEVEL: Partial<Record<Category, number>> = { misconception: 0, partial: 1, understood: 2 };

export function directionOf(before: Category | null, after: Category | null): StudentChange["direction"] {
  if (!before || !after) return "incomparable";
  const a = LEVEL[before];
  const b = LEVEL[after];
  if (a === undefined || b === undefined) {
    // 판단 보류 → 이해처럼 증거가 새로 생긴 경우는 '판단 가능해짐'이지만 향상으로 단정하지 않는다.
    return before === after ? "same" : "incomparable";
  }
  if (b > a) return "improved";
  if (b < a) return "declined";
  return "same";
}

const emptyCounts = (): Record<Category, number> => ({ understood: 0, partial: 0, misconception: 0, insufficient: 0 });

export function compareChecks(
  participants: ParticipantDTO[],
  responses: ResponseDTO[],
  beforeRun: AnalysisRunDTO | undefined,
  afterRun: AnalysisRunDTO | undefined,
  beforeCheckId: string,
  afterCheckId: string,
): Comparison {
  const catOf = (run: AnalysisRunDTO | undefined) => {
    const m = new Map<string, { cat: Category; patterns: string[] }>();
    for (const c of run?.classifications ?? []) m.set(c.responseId, { cat: effectiveCategory(c), patterns: c.patternKeys });
    return m;
  };
  const beforeCats = catOf(beforeRun);
  const afterCats = catOf(afterRun);
  const respBefore = new Map(responses.filter((r) => r.checkId === beforeCheckId).map((r) => [r.participantId, r]));
  const respAfter = new Map(responses.filter((r) => r.checkId === afterCheckId).map((r) => [r.participantId, r]));

  const transitions = Object.fromEntries((["understood", "partial", "misconception", "insufficient"] as Category[]).map((c) => [c, emptyCounts()])) as Comparison["transitions"];
  const beforeCounts = emptyCounts();
  const afterCounts = emptyCounts();
  const students: StudentChange[] = [];
  let bothAnswered = 0,
    onlyBefore = 0,
    onlyAfter = 0;

  for (const p of participants) {
    const rb = respBefore.get(p.id);
    const ra = respAfter.get(p.id);
    if (!rb && !ra) continue;
    const b = rb ? beforeCats.get(rb.id) : undefined;
    const a = ra ? afterCats.get(ra.id) : undefined;
    if (rb && ra) bothAnswered++;
    else if (rb) onlyBefore++;
    else onlyAfter++;
    if (b) beforeCounts[b.cat]++;
    if (a) afterCounts[a.cat]++;
    if (b && a) transitions[b.cat][a.cat]++;
    students.push({
      participantId: p.id,
      nickname: p.nickname,
      before: b?.cat ?? null,
      after: a?.cat ?? null,
      beforeText: rb?.text ?? null,
      afterText: ra?.text ?? null,
      beforePatterns: b?.patterns ?? [],
      afterPatterns: a?.patterns ?? [],
      direction: directionOf(b?.cat ?? null, a?.cat ?? null),
    });
  }

  const count = (d: StudentChange["direction"]) => students.filter((s) => s.direction === d).length;

  // 패턴 변화: 재평가 패턴의 priorKey로 연결
  const afterPatterns = afterRun?.summary?.patterns ?? [];
  const patterns: PatternChange[] = (beforeRun?.summary?.patterns ?? []).map((bp) => {
    const linked = afterPatterns.filter((ap) => ap.priorKey === bp.key);
    const linkedKeys = new Set(linked.map((l) => l.key));
    const persistent = students.filter((s) => s.beforePatterns.includes(bp.key) && s.afterPatterns.some((k) => linkedKeys.has(k)));
    return {
      key: bp.key,
      label: bp.label,
      kind: bp.kind,
      before: students.filter((s) => s.beforePatterns.includes(bp.key)).length,
      after: students.filter((s) => s.afterPatterns.some((k) => linkedKeys.has(k))).length,
      persistentNicknames: persistent.map((s) => s.nickname),
    };
  });
  const newPatterns = afterPatterns
    .filter((ap) => !ap.priorKey)
    .map((ap) => ({ key: ap.key, label: ap.label, kind: ap.kind, count: students.filter((s) => s.afterPatterns.includes(ap.key)).length }));

  return {
    bothAnswered,
    onlyBefore,
    onlyAfter,
    transitions,
    improved: count("improved"),
    same: count("same"),
    declined: count("declined"),
    incomparable: count("incomparable"),
    beforeCounts,
    afterCounts,
    students,
    patterns,
    newPatterns,
  };
}
