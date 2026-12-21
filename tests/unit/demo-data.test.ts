import { describe, expect, it } from "vitest";
import { quoteIsVerbatim } from "@/lib/ai/guards";
import { DEMO_NICKNAMES, ROUND1, ROUND1_SUMMARY, ROUND2, ROUND2_SUMMARY } from "@/lib/demo/data";

const count = (items: typeof ROUND1) => items.reduce((a, i) => ({ ...a, [i.category]: (a[i.category] ?? 0) + 1 }), {} as Record<string, number>);

describe("demo data integrity (claims shown on screen must match the data)", () => {
  it("round 1 has 30 unique students and the distribution described in the summary", () => {
    expect(ROUND1).toHaveLength(30);
    expect(new Set(ROUND1.map((i) => i.nickname)).size).toBe(30);
    expect(ROUND1.every((i) => DEMO_NICKNAMES.includes(i.nickname))).toBe(true);
    expect(count(ROUND1)).toEqual({ understood: 8, partial: 7, misconception: 11, insufficient: 4 });
    expect(ROUND1_SUMMARY.classSummary).toContain("8명");
  });
  it("round 2 has 29 responders (one absent) and matches its summary", () => {
    expect(ROUND2).toHaveLength(29);
    expect(count(ROUND2)).toEqual({ understood: 19, partial: 5, misconception: 3, insufficient: 2 });
    expect(ROUND2_SUMMARY.classSummary).toContain("19명");
  });
  it("every evidence quote is verbatim in the student's answer", () => {
    for (const i of [...ROUND1, ...ROUND2]) for (const q of i.quotes) expect(quoteIsVerbatim(q, i.text), `${i.nickname}: ${q}`).toBe(true);
  });
  it("every misconception has a quote and a contradicted criterion (same rule the AI guard enforces)", () => {
    for (const i of [...ROUND1, ...ROUND2].filter((x) => x.category === "misconception")) {
      expect(i.quotes.length, i.nickname).toBeGreaterThan(0);
      expect(i.ratings, i.nickname).toContain("contradicted");
    }
  });
  it("pattern counts stated in summaries match member counts", () => {
    for (const [items, summary] of [[ROUND1, ROUND1_SUMMARY], [ROUND2, ROUND2_SUMMARY]] as const) {
      for (const p of summary.patterns) expect(items.filter((i) => i.patterns.includes(p.key)).length, p.label).toBeGreaterThanOrEqual(2);
    }
    expect(ROUND1.filter((i) => i.patterns.includes("p1"))).toHaveLength(6);
    expect(ROUND1.filter((i) => i.patterns.includes("p2"))).toHaveLength(6);
    expect(ROUND2.filter((i) => i.patterns.includes("p1"))).toHaveLength(2);
    expect(ROUND2.filter((i) => i.patterns.includes("p5"))).toHaveLength(3);
  });
  it("contains only sincere student attempts (no off-topic or instruction-like answers)", () => {
    for (const i of [...ROUND1, ...ROUND2]) {
      expect(i.flags, i.nickname).not.toContain("off_topic");
      expect(i.flags, i.nickname).not.toContain("instruction_like_text");
    }
  });
});
