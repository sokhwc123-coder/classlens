import type { AnalysisProvider } from "./provider";
import type { ClassifyOutput, SynthesisOutput } from "./schemas";

/**
 * 테스트 전용 규칙 기반 공급자 (AI 아님).
 * 자동화 테스트와 오프라인 개발에서 전체 흐름을 검증하기 위해 사용한다. AI_PROVIDER=mock 일 때만 활성화되며
 * 화면에는 "테스트용 규칙 기반 분석"으로 표시된다. 교육적 판단의 품질을 대표하지 않는다.
 * 의도적으로 결정론적이어서 E2E 테스트의 기대값을 고정할 수 있다.
 */
export class MockProvider implements AnalysisProvider {
  readonly name = "mock" as const;
  readonly model = "rule-based-mock";

  async classify(ctx: Parameters<AnalysisProvider["classify"]>[0], responses: Parameters<AnalysisProvider["classify"]>[1]) {
    const results: ClassifyOutput["results"] = responses.map((r) => {
      const t = r.text.toLowerCase();
      const firstWords = r.text.trim().slice(0, 30);
      const crit = (rating: "met" | "partial" | "not_evident" | "contradicted", quote = "") =>
        ctx.criteria.map((c) => ({ criterion_id: c.id, rating, evidence_quote: quote }));
      if (/(무시|ignore|system prompt|시스템 프롬프트)/i.test(r.text)) {
        return { response_id: r.id, criteria: crit("not_evident"), category: "insufficient" as const, confidence: "high" as const, evidence_quotes: [], pattern_hint: "", rationale: "지시문 형태의 입력으로 개념 이해 증거가 없습니다.", flags: ["instruction_like_text" as const] };
      }
      if (/(지금까지|현재까지|아직|still|until now|now)/.test(t)) {
        const q = r.text.match(/[^.,]*(지금까지|현재까지|아직|still|until now|now)[^.,]*/i)?.[0] ?? firstWords;
        return { response_id: r.id, criteria: crit("met", q), category: "understood" as const, confidence: "medium" as const, evidence_quotes: [q], pattern_hint: "", rationale: "현재까지 이어지는 의미를 언급했습니다.", flags: [] };
      }
      if (/(같은|똑같|둘 다 과거|same)/.test(t)) {
        const q = r.text.match(/[^.,]*(같은|똑같|둘 다 과거|same)[^.,]*/i)?.[0] ?? firstWords;
        return { response_id: r.id, criteria: crit("contradicted", q), category: "misconception" as const, confidence: "medium" as const, evidence_quotes: [q], pattern_hint: "두 문장 의미 동일", rationale: "두 문장의 의미가 같다고 진술했습니다.", flags: [] };
      }
      if (/(앞으로|미래|will|future)/.test(t)) {
        const q = r.text.match(/[^.,]*(앞으로|미래|will|future)[^.,]*/i)?.[0] ?? firstWords;
        return { response_id: r.id, criteria: crit("contradicted", q), category: "misconception" as const, confidence: "medium" as const, evidence_quotes: [q], pattern_hint: "현재완료를 미래로 해석", rationale: "현재완료를 미래의 의미로 설명했습니다.", flags: [] };
      }
      if (/(have|p\.p|과거형|형태|과거분사)/.test(t)) {
        return { response_id: r.id, criteria: crit("not_evident"), category: "partial" as const, confidence: "medium" as const, evidence_quotes: [firstWords], pattern_hint: "형태만 설명", rationale: "문법 형태만 설명하고 의미 차이는 언급하지 않았습니다.", flags: ["form_only" as const] };
      }
      return { response_id: r.id, criteria: crit("not_evident"), category: "insufficient" as const, confidence: "low" as const, evidence_quotes: [], pattern_hint: "", rationale: "판단할 수 있는 증거가 부족합니다.", flags: r.text.length < 8 ? ["too_short" as const] : [] };
    });
    return { output: { results }, usage: { inputTokens: 0, outputTokens: 0, calls: 1 } };
  }

  async synthesize(
    ctx: Parameters<AnalysisProvider["synthesize"]>[0],
    _responses: Parameters<AnalysisProvider["synthesize"]>[1],
    classified: Parameters<AnalysisProvider["synthesize"]>[2],
    counts: Parameters<AnalysisProvider["synthesize"]>[3],
  ) {
    const groups = new Map<string, string[]>();
    for (const c of classified) if (c.pattern_hint) groups.set(c.pattern_hint, [...(groups.get(c.pattern_hint) ?? []), c.id]);
    const priorByLabel = new Map((ctx.priorPatterns ?? []).map((p) => [p.label, p.key]));
    let i = 1;
    const patterns: SynthesisOutput["patterns"] = [...groups.entries()].map(([label, ids]) => ({
      key: priorByLabel.get(label) ?? `p${i++}`,
      kind: label === "형태만 설명" ? ("gap" as const) : ("misconception" as const),
      label,
      description: `${label} 경향이 여러 답변에서 나타났습니다.`,
      response_ids: ids,
      prior_key: priorByLabel.get(label) ?? "",
    }));
    const output: SynthesisOutput = {
      class_summary: `개념 이해 ${counts.understood ?? 0}명, 부분 이해 ${counts.partial ?? 0}명, 오개념 의심 ${counts.misconception ?? 0}명, 판단 보류 ${counts.insufficient ?? 0}명입니다. (테스트용 규칙 기반 요약)`,
      patterns,
      recommendations: patterns.slice(0, 2).map((p) => ({
        title: `${p.label} 다시 짚기: 타임라인 비교`,
        target_pattern_keys: [p.key],
        why: "두 문장을 시간선 위에 나란히 놓으면 현재와의 연결 여부가 눈에 보입니다.",
        minutes: 7,
        steps: ["두 문장을 칠판에 나란히 쓴다", "각 문장의 시간선을 그린다", "개념 확인 질문으로 확인한다"],
        examples: ["I lived in Seoul. / I have lived in Seoul."],
        ccqs: ["지금도 그곳에 살고 있나요? (B: 예)"],
      })),
      reassessment_draft: { prompt: `${ctx.prompt}\n(새로운 예문으로 다시 설명해 보세요.)`, note: "같은 학습 목표를 새로운 맥락에서 확인합니다." },
    };
    return { output, usage: { inputTokens: 0, outputTokens: 0, calls: 1 } };
  }
}
