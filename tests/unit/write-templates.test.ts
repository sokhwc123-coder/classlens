import { describe, expect, it } from "vitest";
import { DEFAULT_RUBRIC, WRITE_TEMPLATES, getTemplate } from "@/lib/write/templates";
import { MAX_AI_REQUESTS_PER_STAGE } from "@/lib/write/policy";
import type { RubricCriterion } from "@/lib/write/types";

function checkRubric(r: RubricCriterion[]) {
  expect(r.length).toBeGreaterThanOrEqual(3);
  expect(new Set(r.map((c) => c.id)).size).toBe(r.length);
  for (const c of r) {
    expect(c.levels.map((l) => l.level).sort()).toEqual([1, 2, 3]);
    for (const l of c.levels) expect(l.descriptor).toMatch(/[가-힣]/);
  }
}

describe("WRITE_TEMPLATES", () => {
  it("has 3 valid 고1 templates with unique ids", () => {
    expect(WRITE_TEMPLATES).toHaveLength(3);
    expect(new Set(WRITE_TEMPLATES.map((t) => t.id)).size).toBe(3);
    for (const t of WRITE_TEMPLATES) {
      expect(t.gradeLabel).toBe("고등학교 1학년");
      expect(t.minWords).toBeLessThan(t.maxWords);
      expect(t.prompt).toMatch(/[A-Za-z]/);
      expect(t.prompt).toContain("안내");
      expect(t.prompt).toContain(`${t.minWords}–${t.maxWords} words`);
      expect(t.timeLimitMin).toBeGreaterThan(0);
      expect(t.rubric.map((c) => c.name)).toEqual(["과제 수행", "구성과 연결", "언어 사용"]);
      checkRubric(t.rubric);
      for (const k of ["1", "2", "3"] as const) {
        const st = t.policy.stages[k];
        expect(st.maxRequests).toBeGreaterThanOrEqual(0);
        expect(st.maxRequests).toBeLessThanOrEqual(MAX_AI_REQUESTS_PER_STAGE);
        if (st.modes.length === 0) expect(st.maxRequests).toBe(0);
      }
      expect(t.teacherNote.length).toBeGreaterThan(0);
    }
    expect(getTemplate("email-principal")?.minWords).toBe(80);
  });
  it("DEFAULT_RUBRIC is valid", () => {
    checkRubric(DEFAULT_RUBRIC);
  });
});
