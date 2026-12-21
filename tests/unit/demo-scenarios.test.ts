import { describe, expect, it } from "vitest";
import { quoteIsVerbatim } from "@/lib/ai/guards";
import { DEMO_NAMES, PRESENT_PERFECT_SCENARIO, type DemoItem, type DemoScenario } from "@/lib/demo/data";
import { findTemplate } from "@/lib/templates";

// src/lib/demo/scenarios/*.ts 의 모든 시나리오 + 기존 현재완료 시나리오를 같은 규칙으로 검사한다.
const mods = import.meta.glob<Record<string, unknown>>("../../src/lib/demo/scenarios/*.ts", { eager: true });
const found: DemoScenario[] = [PRESENT_PERFECT_SCENARIO];
for (const m of Object.values(mods)) for (const v of Object.values(m)) if (v && typeof v === "object" && "templateId" in v && "round1" in v) found.push(v as DemoScenario);
const scenarios = [...new Map(found.map((s) => [s.templateId, s])).values()];

const count = (items: DemoItem[]) => items.reduce((a, i) => ({ ...a, [i.category]: (a[i.category] ?? 0) + 1 }), {} as Record<string, number>);

describe.each(scenarios.map((s) => [s.templateId, s] as const))("demo scenario %s", (_id, s) => {
  const t = findTemplate(s.templateId);
  it("matches a library template", () => {
    expect(t, "template id").toBeDefined();
    expect(s.title.startsWith("[데모]")).toBe(true);
    expect(s.gradeLabel).toContain("(가상)");
  });
  it("round 1: 30 roster students, ratings per criterion", () => {
    expect(s.round1).toHaveLength(30);
    expect(new Set(s.round1.map((i) => i.nickname)).size).toBe(30);
    for (const i of s.round1) {
      expect(DEMO_NAMES, i.nickname).toContain(i.nickname);
      expect(i.ratings.length, `${i.nickname} ratings`).toBe(t!.criteria.length);
    }
  });
  it("round 2: subset of roster, ratings per reassessment criterion", () => {
    expect(s.round2.length).toBeGreaterThanOrEqual(26);
    expect(s.round2.length).toBeLessThanOrEqual(30);
    expect(new Set(s.round2.map((i) => i.nickname)).size).toBe(s.round2.length);
    for (const i of s.round2) {
      expect(DEMO_NAMES, i.nickname).toContain(i.nickname);
      expect(i.ratings.length, `${i.nickname} ratings`).toBe(t!.reassessment.criteria.length);
    }
  });
  it("every evidence quote is verbatim; misconceptions have a quote and a contradicted criterion", () => {
    for (const i of [...s.round1, ...s.round2]) {
      for (const q of i.quotes) expect(quoteIsVerbatim(q, i.text), `${i.nickname}: ${q}`).toBe(true);
      if (i.category === "misconception") {
        expect(i.quotes.length, i.nickname).toBeGreaterThan(0);
        expect(i.ratings, i.nickname).toContain("contradicted");
      }
      if (i.category === "understood") expect(i.ratings, i.nickname).not.toContain("contradicted");
    }
  });
  it("patterns: declared keys only, each shown pattern has ≥2 members, recommendations target real patterns", () => {
    for (const [items, sum] of [[s.round1, s.round1Summary], [s.round2, s.round2Summary]] as const) {
      const keys = new Set(sum.patterns.map((p) => p.key));
      for (const i of items) for (const k of i.patterns) expect(keys.has(k), `${i.nickname} uses undeclared ${k}`).toBe(true);
      for (const p of sum.patterns) expect(items.filter((i) => i.patterns.includes(p.key)).length, p.label).toBeGreaterThanOrEqual(2);
      for (const r of sum.recommendations) for (const k of r.targetPatternKeys) expect(keys.has(k), r.title).toBe(true);
      // 요약에 '(N명)'으로 적은 패턴 인원은 실제 구성원 수와 같아야 한다
      for (const p of sum.patterns) {
        const m = sum.classSummary.match(new RegExp(`${p.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^()]*\\((\\d+)명\\)`));
        if (m) expect(Number(m[1]), p.label).toBe(items.filter((i) => i.patterns.includes(p.key)).length);
      }
    }
  });
  it("summaries state the real understood count and round 2 disclaims learning effects", () => {
    expect(s.round1Summary.classSummary).toContain(`${count(s.round1).understood ?? 0}명`);
    expect(s.round2Summary.classSummary).toContain(`${count(s.round2).understood ?? 0}명`);
    expect(s.round2Summary.classSummary).toContain("가상 데이터");
  });
  it("every answer is a sincere attempt (no joke, off-topic or injection answers in demos)", () => {
    for (const i of [...s.round1, ...s.round2]) {
      expect(i.flags, i.nickname).not.toContain("off_topic");
      expect(i.flags, i.nickname).not.toContain("instruction_like_text");
    }
  });
  it("is set in a 고1 class", () => {
    expect(s.gradeLabel.startsWith("고등학교 1학년")).toBe(true);
    expect(t!.gradeLabel).toBe("고등학교 1학년");
  });
});
