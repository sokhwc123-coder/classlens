// AI 출력을 그대로 믿지 않기 위한 결정론적 검증 단계.
// 이 파일의 규칙은 교육적 제약(PROJECT_BRIEF §10)을 코드로 강제한다. 단위 테스트: tests/unit/guards.test.ts
import type { Category, CriterionJudgement, CriterionRating } from "../types";
import type { ClassifyOutput, SynthesisOutput } from "./schemas";

export function normalizeForMatch(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‹<]/g, "<")
    .replace(/[›>]/g, ">")
    .replace(/[“”"]/g, '"')
    .replace(/[‘’']/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** 인용문이 실제 학생 답변 안에 (공백·따옴표 차이를 제외하고) 그대로 존재하는가 */
export function quoteIsVerbatim(quote: string, source: string): boolean {
  const q = normalizeForMatch(quote).replace(/^[.…"' ]+|[.…"' ]+$/g, "");
  if (q.length < 2) return false;
  return normalizeForMatch(source).includes(q);
}

export interface GuardedClassification {
  responseKey: string; // r1...
  category: Category;
  confidence: "high" | "medium" | "low";
  criteria: CriterionJudgement[];
  evidence: string[];
  rationale: string;
  flags: string[];
  patternHint: string;
  guardNotes: string[]; // 검증 단계에서 바뀐 내용 (교사에게 투명하게 표시)
}

const CATEGORY_SET = new Set<Category>(["understood", "partial", "misconception", "insufficient"]);

/**
 * 규칙:
 * G1 입력에 없는 response_id 결과는 버린다. 누락된 응답은 '판단 보류 + 분석 누락'으로 채운다.
 * G2 원문에 없는 인용은 폐기한다.
 * G3 오개념 의심은 (a) 검증된 인용이 있고 (b) contradicted 기준이 하나 이상일 때만 유지한다. 아니면 판단 보류로 낮춘다.
 * G4 '개념 이해'인데 기준 중 contradicted가 있으면 부분 이해로 낮춘다 (모순 방지).
 * G5 평가 기준 목록과 맞지 않는 기준 판정은 버리고, 빠진 기준은 not_evident 로 채운다.
 */
export function guardClassifications(
  output: ClassifyOutput,
  responses: { id: string; text: string }[],
  criteriaIds: string[],
): GuardedClassification[] {
  const textById = new Map(responses.map((r) => [r.id, r.text]));
  const seen = new Map<string, GuardedClassification>();

  for (const item of output.results) {
    const source = textById.get(item.response_id);
    if (source === undefined || seen.has(item.response_id)) continue; // G1
    const notes: string[] = [];
    let category: Category = CATEGORY_SET.has(item.category as Category) ? (item.category as Category) : "insufficient";

    // G5 + G2 (기준별 인용)
    const crit: CriterionJudgement[] = criteriaIds.map((cid) => {
      const j = item.criteria.find((c) => c.criterion_id === cid);
      if (!j) return { criterionId: cid, rating: "not_evident" as CriterionRating, evidence: "" };
      const ok = j.evidence_quote ? quoteIsVerbatim(j.evidence_quote, source) : false;
      return { criterionId: cid, rating: j.rating, evidence: ok ? j.evidence_quote.trim() : "" };
    });

    // G2 (핵심 인용)
    const verified: string[] = [];
    let dropped = 0;
    for (const q of item.evidence_quotes.slice(0, 3)) {
      if (quoteIsVerbatim(q, source)) verified.push(q.trim());
      else dropped++;
    }
    if (dropped > 0) notes.push(`원문과 일치하지 않는 인용 ${dropped}개를 제외했습니다.`);

    const hasContradiction = crit.some((c) => c.rating === "contradicted");
    const contradictionQuoted = crit.some((c) => c.rating === "contradicted" && c.evidence);

    // G3
    if (category === "misconception") {
      if (!(verified.length > 0 || contradictionQuoted) || !hasContradiction) {
        category = "insufficient";
        notes.push("오개념을 뒷받침하는 원문 근거가 확인되지 않아 '판단 보류'로 조정했습니다.");
      }
    }
    // G4
    if (category === "understood" && hasContradiction) {
      category = "partial";
      notes.push("기준과 어긋나는 진술이 있어 '부분 이해'로 조정했습니다.");
    }

    seen.set(item.response_id, {
      responseKey: item.response_id,
      category,
      confidence: notes.length ? "low" : item.confidence,
      criteria: crit,
      evidence: verified,
      rationale: item.rationale.trim().slice(0, 600),
      flags: [...new Set(item.flags)],
      patternHint: item.pattern_hint.trim().slice(0, 40),
      guardNotes: notes,
    });
  }

  // G1: 누락 보충
  for (const r of responses) {
    if (!seen.has(r.id)) {
      seen.set(r.id, {
        responseKey: r.id,
        category: "insufficient",
        confidence: "low",
        criteria: criteriaIds.map((cid) => ({ criterionId: cid, rating: "not_evident" as CriterionRating, evidence: "" })),
        evidence: [],
        rationale: "AI가 이 답변을 분석하지 못했습니다. 원문을 직접 확인해 주세요.",
        flags: ["analysis_missing"],
        patternHint: "",
        guardNotes: ["AI 분석 결과에서 누락되어 '판단 보류'로 표시했습니다."],
      });
    }
  }
  return responses.map((r) => seen.get(r.id)!);
}

export interface GuardedSynthesis {
  classSummary: string;
  patterns: { key: string; kind: "misconception" | "gap"; label: string; description: string; responseKeys: string[]; priorKey: string | null }[];
  recommendations: { title: string; targetPatternKeys: string[]; why: string; minutes: number; steps: string[]; examples: string[]; ccqs: string[] }[];
  reassessmentDraft: { prompt: string; note: string } | null;
}

/**
 * S1 패턴의 응답 ID는 실제 존재하는 것만 남기고, 2명 미만이 되면 패턴을 제거한다.
 * S2 '오개념' 패턴에는 오개념 의심 또는 부분 이해/판단 보류 응답만 포함한다 (개념 이해 학생을 오개념 패턴에 넣지 않음).
 * S3 패턴 key 중복 제거, 추천의 대상 key는 남은 패턴만 가리키게 한다.
 * S4 이전 패턴 key는 실제 이전 목록에 있을 때만 인정한다.
 */
export function guardSynthesis(
  out: SynthesisOutput,
  classified: Map<string, Category>,
  priorKeys: string[] = [],
): GuardedSynthesis {
  const priorSet = new Set(priorKeys);
  const usedKeys = new Set<string>();
  const patterns: GuardedSynthesis["patterns"] = [];
  let auto = 1;
  for (const p of out.patterns) {
    const ids = [...new Set(p.response_ids)].filter((id) => {
      const cat = classified.get(id);
      if (!cat) return false;
      if (p.kind === "misconception" && cat === "understood") return false; // S2
      return true;
    });
    if (ids.length < 2) continue; // S1
    let key = p.key.trim() || `p${auto}`;
    while (usedKeys.has(key)) key = `p${auto++}`; // S3
    usedKeys.add(key);
    const priorKey = p.prior_key && priorSet.has(p.prior_key) ? p.prior_key : null; // S4
    patterns.push({ key, kind: p.kind, label: p.label.trim().slice(0, 40), description: p.description.trim().slice(0, 400), responseKeys: ids, priorKey });
  }
  const validKeys = new Set(patterns.map((p) => p.key));
  const recommendations = out.recommendations.slice(0, 4).map((r) => ({
    title: r.title.trim().slice(0, 80),
    targetPatternKeys: r.target_pattern_keys.filter((k) => validKeys.has(k)),
    why: r.why.trim().slice(0, 400),
    minutes: Math.min(30, Math.max(1, Math.round(r.minutes || 5))),
    steps: r.steps.slice(0, 6).map((s) => s.trim()).filter(Boolean),
    examples: r.examples.slice(0, 5).map((s) => s.trim()).filter(Boolean),
    ccqs: r.ccqs.slice(0, 5).map((s) => s.trim()).filter(Boolean),
  }));
  const draft = out.reassessment_draft?.prompt?.trim()
    ? { prompt: out.reassessment_draft.prompt.trim().slice(0, 1500), note: out.reassessment_draft.note.trim().slice(0, 300) }
    : null;
  return { classSummary: out.class_summary.trim().slice(0, 800), patterns, recommendations, reassessmentDraft: draft };
}
