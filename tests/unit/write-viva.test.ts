import { describe, expect, it } from "vitest";
import { ruleViva } from "@/lib/write/vivaRules";
import { guardViva } from "@/lib/write/guards";

const draft =
  "Dear Principal,\n\nI want longer lunch time. Now lunch time is only 50 minutes. We has no time to rest after eating. Many student feel tired.";
const final =
  "Dear Principal,\n\nI want a longer lunch time. Now lunch time is only 50 minutes. Because the line is long, we have no time to rest after eating lunch with friends. Many students feel tired in the afternoon.";

describe("ruleViva", () => {
  it("returns exactly 3 questions with exact substrings of the final text", () => {
    const qs = ruleViva(final, draft);
    expect(qs).toHaveLength(3);
    for (const q of qs) {
      expect(final.includes(q.quote)).toBe(true);
      expect(q.question).toMatch(/[가-힣]/);
      expect(q.lookFor).toMatch(/[가-힣]/);
    }
    expect(new Set(qs.map((q) => q.quote)).size).toBe(3);
  });
  it("covers connector, longest sentence and most-changed sentence", () => {
    const [a, b, c] = ruleViva(final, draft);
    expect(a.quote).toBe("Because the line is long, we have no time to rest after eating lunch with friends.");
    expect(a.question).toContain("'Because'");
    expect(ruleViva("I am in first grade. It is fun.", "").some((q) => q.question.includes("'first'"))).toBe(false);
    expect(a.lookFor).toContain("이유");
    expect(b.question).toBe("이 문장을 우리말로 설명해 보세요.");
    expect(c.question).toBe("이 문장을 처음엔 어떻게 썼고, 왜 바꿨나요?");
    expect(c.quote).toBe("Many students feel tired in the afternoon.");
  });
  it("is deterministic", () => {
    expect(ruleViva(final, draft)).toEqual(ruleViva(final, draft));
  });
  it("falls back to a long word when there is no connector or change", () => {
    const t = "My classroom is comfortable. The teacher is wonderful.";
    const qs = ruleViva(t, t);
    expect(qs).toHaveLength(3);
    expect(qs.some((q) => q.quote === "comfortable")).toBe(true);
    for (const q of qs) expect(t.includes(q.quote)).toBe(true);
  });
  it("returns fewer for very short text, none for empty", () => {
    expect(ruleViva("Hi.", "")).toEqual([]);
    expect(ruleViva("", "")).toEqual([]);
    expect(ruleViva("I like it.", "").length).toBeLessThanOrEqual(3);
  });
  it("passes guardViva unchanged", () => {
    const qs = ruleViva(final, draft);
    expect(guardViva(qs, final)).toEqual(qs);
  });
});

describe("ruleViva for a largely rewritten final", () => {
  it("asks about the longest brand-new sentence", () => {
    const d = "I want school store. We are hungry. It is good.";
    const f = "I am writing to suggest opening a small store in our school. Students often feel hungry in the afternoon. The profits could be used for school events. It is good.";
    const qs = ruleViva(f, d);
    expect(qs).toHaveLength(3);
    const c = qs.find((q) => q.question.startsWith("이 문장은 초안에 없던 문장입니다"));
    expect(c?.quote).toBe("I am writing to suggest opening a small store in our school.");
    for (const q of qs) expect(f.includes(q.quote)).toBe(true);
  });
});
