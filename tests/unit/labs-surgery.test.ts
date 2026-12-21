import { describe, it, expect } from "vitest";
// @ts-ignore plain JS module without types
import { makeCode, parseCodes } from "../../labs/shared/core.js";
import {
  tokenize, tokenText, spansWellNested, innermost, spansAt, layout, itemProblems, taskProblems, taskCheck,
  judgeItem, diagnoseVerbToken, diagnoseSubjectToken, packResult, unpackResult, aggregate, suggestions,
  SAMPLES, sampleTask, virtualResults, RULES, PREFIX,
  // @ts-ignore plain JS module without types
} from "../../labs/surgery/logic.js";

const words = (s: string) => tokenize(s).map((t: { word: string }) => t.word);

describe("문장 해부실 — 단어 나누기", () => {
  it("keeps punctuation out of the tappable word but in the display text", () => {
    const t = tokenize('He said, "Yes!" — and (quietly) left.');
    expect(t.map((x: { word: string }) => x.word)).toEqual(["He", "said", "Yes", "and", "quietly", "left"]);
    expect(tokenText(t[1])).toBe("said,");
    expect(tokenText(t[2])).toBe('"Yes!" —');
    expect(tokenText(t[4])).toBe("(quietly)");
    expect(words("  It's   the  students'  idea. ")).toEqual(["It's", "the", "students", "idea"]);
    expect(tokenize("")).toEqual([]);
  });
});

describe("문장 해부실 — 묶음", () => {
  it("detects crossing spans and finds the innermost span", () => {
    expect(spansWellNested([[2, 6, "rel"], [4, 6, "prep"]])).toBe(true);
    expect(spansWellNested([[0, 3, "rel"], [4, 6, "prep"]])).toBe(true);
    expect(spansWellNested([[2, 5, "rel"], [4, 7, "prep"]])).toBe(false);
    const sp = [[2, 7, "prep"], [4, 7, "prep"], [10, 12, "prep"]];
    expect(innermost(sp, 5)).toEqual([4, 7, "prep"]);
    expect(innermost(sp, 3)).toEqual([2, 7, "prep"]);
    expect(innermost(sp, 8)).toBeNull();
    expect(spansAt(sp, 6).length).toBe(2);
  });
  it("lays out a sentence by depth (visual-syntactic)", () => {
    const lines = layout(SAMPLES[0]);
    expect(lines).toEqual([
      { depth: 0, type: null, toks: [0, 1] },
      { depth: 1, type: "rel", toks: [2, 3] },
      { depth: 2, type: "prep", toks: [4, 5, 6] },
      { depth: 0, type: null, toks: [7, 8, 9] },
    ]);
    // 묶음이 다른 묶음으로 바로 시작하면 이름만 있는 줄을 둔다
    const l2 = layout({ s: "a b c d e", v: [4], h: 0, sp: [[1, 3, "rel"], [1, 2, "prep"]] });
    expect(l2).toEqual([
      { depth: 0, type: null, toks: [0] },
      { depth: 1, type: "rel", toks: [] },
      { depth: 2, type: "prep", toks: [1, 2] },
      { depth: 1, type: null, toks: [3] },
      { depth: 0, type: null, toks: [4] },
    ]);
    // 모든 단어가 정확히 한 번씩
    for (const it of SAMPLES) {
      const all = layout(it).flatMap((l: { toks: number[] }) => l.toks);
      expect(all).toEqual(tokenize(it.s).map((_: unknown, i: number) => i));
    }
  });
});

describe("문장 해부실 — 예시 문장", () => {
  it("all built-in samples are valid with marks inside bounds and nested spans", () => {
    expect(SAMPLES.length).toBe(5);
    for (const it of SAMPLES) expect(itemProblems(it)).toEqual([]);
    expect(taskProblems(sampleTask())).toEqual([]);
    // 표시한 단어가 의도한 단어인지
    const pick = (i: number, idx: number[]) => idx.map((k) => tokenize(SAMPLES[i].s)[k].word).join(" ");
    expect(pick(0, [...SAMPLES[0].v, SAMPLES[0].h])).toBe("arrive students");
    expect(pick(1, [...SAMPLES[1].v, SAMPLES[1].h])).toBe("has improved Reading");
    expect(pick(2, [...SAMPLES[2].v, SAMPLES[2].h])).toBe("has doubled number");
    expect(pick(3, [...SAMPLES[3].v, SAMPLES[3].h])).toBe("made letter");
    expect(pick(4, [...SAMPLES[4].v, SAMPLES[4].h])).toBe("is It");
  });
  it("reports authoring problems in Korean", () => {
    expect(itemProblems({ s: "", v: [], h: -1 })).toEqual(["문장이 비어 있습니다."]);
    const p = itemProblems({ s: "The dog runs.", v: [], h: 9, sp: [[0, 1, "rel"], [1, 2, "prep"]] });
    expect(p.join(" ")).toContain("본동사");
    expect(p.join(" ")).toContain("주어 핵심어");
    expect(p.join(" ")).toContain("엇갈립니다");
    expect(itemProblems({ s: "a ".repeat(120), v: [1], h: 0 }).join(" ")).toContain("220자");
    expect(taskProblems({ items: [] })).toEqual(["문장을 하나 이상 넣어 주세요."]);
  });
});

describe("문장 해부실 — 진단 규칙", () => {
  const [rel, ger, num, part, itx] = SAMPLES;
  it("verb taps are diagnosed by where they fell", () => {
    expect(judgeItem(rel, [8], 1)).toMatchObject({ v: "ok", s: "ok", vd: null, sd: null });
    expect(judgeItem(rel, [3], 1)).toMatchObject({ v: "no", vd: "V_REL", vBad: 3 });
    expect(judgeItem(rel, [6], 1).vd).toBe("V_PREP"); // 안쪽 묶음(전치사구)이 우선
    expect(judgeItem(rel, [7], 1).vd).toBe("V_OTHER");
    expect(judgeItem(ger, [0], 0).vd).toBe("V_GER");
    expect(judgeItem(part, [2], 1).vd).toBe("V_PART");
    expect(judgeItem(itx, [4], 0).vd).toBe("V_TOINF");
    const ncl = { s: "What she said surprised us.", v: [3], h: 0, sp: [[0, 2, "ncl"]] };
    expect(diagnoseVerbToken(ncl, 2)).toBe("V_NCL");
    const adv = { s: "When the bell rang, we left.", v: [5], h: 4, sp: [[0, 3, "adv"]] };
    expect(diagnoseVerbToken(adv, 3)).toBe("V_ADV");
    const ins = { s: "My uncle, who is a doctor, lives here.", v: [6], h: 1, sp: [[2, 5, "ins"]] };
    expect(diagnoseVerbToken(ins, 3)).toBe("V_INS");
    expect(judgeItem(rel, [], 1)).toMatchObject({ v: "no", vd: "V_OTHER" });
  });
  it("multi-token verbs: a strict subset with no wrong word is partial; extra words make it wrong", () => {
    expect(judgeItem(ger, [5, 6], 0).v).toBe("ok");
    expect(judgeItem(ger, [6, 5], 0).v).toBe("ok");
    expect(judgeItem(ger, [6], 0)).toMatchObject({ v: "part", vd: "V_PARTIAL" });
    expect(judgeItem(num, [8], 1)).toMatchObject({ v: "part", vd: "V_PARTIAL" });
    expect(judgeItem(ger, [0, 5, 6], 0)).toMatchObject({ v: "no", vd: "V_GER", vBad: 0 });
    expect(judgeItem(ger, [6, 8], 0)).toMatchObject({ v: "no", vd: "V_OTHER", vBad: 8 });
  });
  it("subject taps are diagnosed by where they fell", () => {
    expect(judgeItem(num, [8, 9], 3).sd).toBe("S_PREP"); // The number of students → students
    expect(judgeItem(num, [8, 9], 7).sd).toBe("S_NEAR"); // 동사 바로 앞 club
    expect(judgeItem(rel, [8], 6).sd).toBe("S_NEAR"); // 관계절 끝 school
    expect(judgeItem(rel, [8], 2).sd).toBe("S_REL");
    expect(judgeItem(part, [6], 5).sd).toBe("S_NEAR");
    expect(judgeItem(part, [6], 7).sd).toBe("S_AFTER");
    expect(judgeItem(ger, [5, 6], 2).sd).toBe("S_GER");
    expect(judgeItem(itx, [1], 3).sd).toBe("S_REAL");
    expect(judgeItem(itx, [1], 6).sd).toBe("S_REAL");
    expect(judgeItem(itx, [1], 2).sd).toBe("S_AFTER");
    expect(judgeItem(rel, [8], 0).sd).toBe("S_NOTHEAD");
    expect(judgeItem(rel, [8], 8).sd).toBe("S_VERB");
    const toSubj = { s: "To learn a new language takes time.", v: [4], h: 0, sp: [[0, 3, "toinf"]] };
    expect(diagnoseSubjectToken(toSubj, 3)).toBe("S_NEAR");
    expect(diagnoseSubjectToken(toSubj, 2)).toBe("S_TOINF");
    const ncl = { s: "Whether he will come is not clear.", v: [4], h: 0, sp: [[0, 3, "ncl"]] };
    expect(diagnoseSubjectToken(ncl, 1)).toBe("S_NCL");
    const adv = { s: "Because it rained, the game was cancelled.", v: [5, 6], h: 4, sp: [[0, 2, "adv"]] };
    expect(diagnoseSubjectToken(adv, 1)).toBe("S_ADV");
    const ins = { s: "The plan, in my view, is too risky.", v: [5], h: 1, sp: [[2, 4, "ins"], [2, 4, "prep"]] };
    expect(spansWellNested(ins.sp)).toBe(true);
    const ins2 = { s: "The plan, I think, needs more time.", v: [4], h: 1, sp: [[2, 3, "ins"]] };
    expect(diagnoseSubjectToken(ins2, 2)).toBe("S_INS");
    const prep2 = { s: "The box on the table near the door is heavy.", v: [8], h: 1, sp: [[2, 4, "prep"], [5, 7, "prep"]] };
    expect(diagnoseSubjectToken(prep2, 4)).toBe("S_NEAR"); // 끼어든 묶음의 끝
    expect(diagnoseSubjectToken(prep2, 3)).toBe("S_PREP");
  });
  it("every rule id has a Korean label, tip and lesson", () => {
    for (const r of Object.values(RULES) as { label: string; tip: string; lesson: string }[]) {
      expect(r.label && r.tip && r.lesson).toBeTruthy();
    }
  });
});

describe("문장 해부실 — 결과 코드와 학급 집계", () => {
  const task = sampleTask();
  const answers = [
    { v: [3], s: 1 }, { v: [5, 6], s: 0 }, { v: [8, 9], s: 3 }, { v: [6], s: 1 }, { v: [1], s: 0 },
  ];
  it("round-trips a student code through messy pasted text", () => {
    const code = makeCode(PREFIX, packResult(task, "3번", answers));
    const parsed = parseCodes(PREFIX, `응답,코드\n2026-12-21,"${code}"\n잡담 SS1-zzzz.abcd`);
    expect(parsed.results.length).toBe(1);
    expect(parsed.bad).toBe(1);
    expect(unpackResult(task, parsed.results[0])).toEqual(answers);
  });
  it("rejects answers out of range or of the wrong length", () => {
    const r = packResult(task, "1번", answers);
    expect(unpackResult(task, { ...r, a: r.a.slice(1) })).toBeNull();
    expect(unpackResult(task, { ...r, a: [[[99], 1], ...r.a.slice(1)] })).toBeNull();
    expect(unpackResult(task, { ...r, a: [[[1, 2, 3, 4], 1], ...r.a.slice(1)] })).toBeNull();
  });
  it("aggregates taps, misconceptions and per-student marks; excludes codes from other tasks", () => {
    const other = { v: 1, title: "x", items: [{ s: "Dogs bark loudly.", v: [1], h: 0, sp: [] }] };
    expect(taskCheck(other)).not.toBe(taskCheck(task));
    const results = [
      packResult(task, "10번", answers),
      packResult(task, "2번", [{ v: [8], s: 1 }, { v: [5, 6], s: 0 }, { v: [8, 9], s: 1 }, { v: [6], s: 1 }, { v: [1], s: 0 }]),
      packResult(task, "5번", [{ v: [3], s: 6 }, { v: [6], s: 2 }, { v: [8, 9], s: 1 }, { v: [2], s: 1 }, { v: [1], s: 3 }]),
      packResult(other, "7번", [{ v: [1], s: 0 }]),
      { w: "9번", k: taskCheck(task), a: [] },
    ];
    const agg = aggregate(task, results);
    expect(agg.n).toBe(3);
    expect(agg.mismatch).toBe(1);
    expect(agg.invalid).toBe(1);
    expect(agg.students.map((s: { w: string }) => s.w)).toEqual(["2번", "5번", "10번"]);
    expect(agg.items[0].vCount[3]).toBe(2);
    expect(agg.items[0].vCount[8]).toBe(1);
    expect(agg.items[0].vOk).toBe(1);
    expect(agg.items[1].vPart).toBe(1);
    expect(agg.items[2].sCount[3]).toBe(1);
    const top = agg.misconceptions[0];
    expect(top.id).toBe("V_REL");
    expect(top.count).toBe(2);
    expect(top.students).toBe(2);
    expect(top.topItem).toBe(0);
    const prep = agg.misconceptions.find((m: { id: string }) => m.id === "S_PREP");
    expect(prep!.count).toBe(1);
    expect(prep!.topItem).toBe(2);
    expect(agg.students[0].marks[0]).toEqual({ v: "ok", s: "ok" });
    const sug = suggestions(task, agg);
    expect(sug[0]).toContain("관계절 속 동사를 본동사로 봄");
    expect(sug[0]).toContain("1번 문장");
  });
  it("virtual class is deterministic, valid and shows the typical traps", () => {
    const a = virtualResults(task);
    expect(a).toEqual(virtualResults(task));
    expect(a.length).toBe(30);
    const agg = aggregate(task, a);
    expect(agg.n).toBe(30);
    expect(agg.invalid + agg.mismatch).toBe(0);
    const ids = agg.misconceptions.map((m: { id: string }) => m.id);
    expect(ids).toContain("V_REL");
    expect(ids).toContain("S_PREP");
    // 사용자가 만든 문장에도 가상 학급이 동작
    const custom = { v: 1, title: "c", items: [{ s: "The girl standing by the door is my sister.", v: [6], h: 1, sp: [[2, 5, "part"], [3, 5, "prep"]] }] };
    const c = aggregate(custom, virtualResults(custom));
    expect(c.n).toBe(30);
    expect(c.invalid).toBe(0);
  });
});
