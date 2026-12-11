import { describe, expect, it } from "vitest";
import { createLessonInput, joinInput, submitResponseInput } from "@/lib/validation";

describe("input validation", () => {
  it("normalizes join code and rejects bad codes", () => {
    expect(joinInput.parse({ code: "123 456", nickname: " 7번 " })).toEqual({ code: "123456", nickname: "7번" });
    expect(() => joinInput.parse({ code: "12345", nickname: "a" })).toThrow();
    expect(() => joinInput.parse({ code: "123456", nickname: "   " })).toThrow();
  });
  it("limits answer length and confidence values", () => {
    expect(() => submitResponseInput.parse({ checkId: crypto.randomUUID(), text: "x".repeat(1001) })).toThrow();
    expect(() => submitResponseInput.parse({ checkId: crypto.randomUUID(), text: "ok", confidence: 5 })).toThrow();
    expect(submitResponseInput.parse({ checkId: crypto.randomUUID(), text: " ok " }).text).toBe("ok");
  });
  it("requires at least one non-empty criterion", () => {
    const base = { title: "t", learningGoal: "g", check: { prompt: "p", criteria: ["", "  "] } };
    expect(() => createLessonInput.parse(base)).toThrow(/평가 기준/);
    expect(createLessonInput.parse({ ...base, check: { prompt: "p", criteria: ["a", ""] } }).check.criteria).toEqual(["a"]);
  });
});
