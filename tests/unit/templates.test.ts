import { describe, expect, it } from "vitest";
import { findTemplate, LEVELS, templateForPrompt, TEMPLATES, TOPICS } from "@/lib/templates";
import { createLessonInput, createReassessmentInput } from "@/lib/validation";

describe("question library templates", () => {
  it("have unique ids and prompts", () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    expect(new Set(TEMPLATES.map((t) => t.prompt)).size).toBe(TEMPLATES.length);
  });

  it.each(TEMPLATES.map((t) => [t.id, t] as const))("%s passes the real lesson and reassessment validators", (_id, t) => {
    expect(() =>
      createLessonInput.parse({
        title: t.title,
        subject: t.subject,
        gradeLabel: t.gradeLabel,
        learningGoal: t.learningGoal,
        check: { prompt: t.prompt, criteria: t.criteria, expectedMisconceptions: t.expectedMisconceptions, askConfidence: true },
      }),
    ).not.toThrow();
    expect(() =>
      createReassessmentInput.parse({ prompt: t.reassessment.prompt, criteria: t.reassessment.criteria, expectedMisconceptions: [], askConfidence: true, linkedCheckId: crypto.randomUUID() }),
    ).not.toThrow();
  });

  it("every level and topic tile leads to at least one question", () => {
    for (const l of LEVELS) expect(TEMPLATES.some((t) => t.level === l.id)).toBe(true);
    for (const tp of TOPICS) expect(TEMPLATES.some((t) => t.topic === tp.id)).toBe(true);
  });

  it("finds templates by id and by prompt (reassessment drafts)", () => {
    const t = TEMPLATES[3]!;
    expect(findTemplate(t.id)).toBe(t);
    expect(findTemplate("nope")).toBeUndefined();
    expect(templateForPrompt(t.prompt)).toBe(t);
    expect(templateForPrompt("다른 질문")).toBeUndefined();
  });
});
