import { describe, expect, it } from "vitest";
import { compareChecks, directionOf } from "@/lib/compare";
import type { AnalysisRunDTO, Category, ParticipantDTO, ResponseDTO } from "@/lib/types";

const P = (id: string): ParticipantDTO => ({ id, nickname: id, createdAt: "", isSimulated: false });
const R = (id: string, checkId: string, participantId: string): ResponseDTO => ({ id, checkId, participantId, text: id, confidence: null, createdAt: "", updatedAt: "" });
const run = (checkId: string, items: [string, Category, string[]?, Category?][], patterns: { key: string; priorKey: string | null; label?: string }[] = []): AnalysisRunDTO => ({
  id: "run-" + checkId,
  checkId,
  source: "mock",
  model: null,
  promptVersion: "x",
  status: "done",
  error: null,
  startedAt: "",
  finishedAt: null,
  durationMs: null,
  responseCount: items.length,
  summary: {
    classSummary: "",
    patterns: patterns.map((p) => ({ key: p.key, kind: "misconception", label: p.label ?? p.key, description: "", responseIds: [], priorKey: p.priorKey })),
    recommendations: [],
    reassessmentDraft: null,
  },
  classifications: items.map(([responseId, aiCategory, patternKeys = [], teacherCategory]) => ({
    id: "c-" + responseId,
    responseId,
    aiCategory,
    aiConfidence: "high",
    criteria: [],
    evidence: [],
    rationale: "",
    flags: [],
    patternKeys,
    teacherCategory: teacherCategory ?? null,
    teacherNote: null,
    reviewedAt: null,
  })),
});

describe("directionOf", () => {
  it("orders misconception < partial < understood and never compares insufficient", () => {
    expect(directionOf("misconception", "understood")).toBe("improved");
    expect(directionOf("understood", "partial")).toBe("declined");
    expect(directionOf("partial", "partial")).toBe("same");
    expect(directionOf("insufficient", "understood")).toBe("incomparable");
    expect(directionOf("insufficient", "insufficient")).toBe("same");
    expect(directionOf(null, "understood")).toBe("incomparable");
  });
});

describe("compareChecks", () => {
  const participants = ["a", "b", "c", "d", "e"].map(P);
  const responses = [R("a1", "C1", "a"), R("b1", "C1", "b"), R("c1", "C1", "c"), R("d1", "C1", "d"), R("a2", "C2", "a"), R("b2", "C2", "b"), R("c2", "C2", "c"), R("e2", "C2", "e")];
  const before = run("C1", [["a1", "misconception", ["p1"]], ["b1", "misconception", ["p1"]], ["c1", "partial"], ["d1", "understood"]], [{ key: "p1", priorKey: null, label: "같은 뜻" }]);
  const after = run("C2", [["a2", "understood"], ["b2", "misconception", ["q1"]], ["c2", "understood", [], "partial"], ["e2", "understood"]], [{ key: "q1", priorKey: "p1" }]);
  const cmp = compareChecks(participants, responses, before, after, "C1", "C2");

  it("links students across checks and counts attendance", () => {
    expect(cmp.bothAnswered).toBe(3);
    expect(cmp.onlyBefore).toBe(1);
    expect(cmp.onlyAfter).toBe(1);
  });
  it("uses teacher overrides as the effective category", () => {
    const c = cmp.students.find((s) => s.participantId === "c")!;
    expect(c.after).toBe("partial");
    expect(c.direction).toBe("same");
  });
  it("computes transitions and directions", () => {
    expect(cmp.transitions.misconception.understood).toBe(1);
    expect(cmp.transitions.misconception.misconception).toBe(1);
    expect(cmp.improved).toBe(1);
    expect(cmp.same).toBe(2);
  });
  it("tracks pattern persistence through priorKey", () => {
    const p1 = cmp.patterns.find((p) => p.key === "p1")!;
    expect(p1.before).toBe(2);
    expect(p1.after).toBe(1);
    expect(p1.persistentNicknames).toEqual(["b"]);
  });
});
