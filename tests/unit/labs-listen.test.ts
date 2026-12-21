import { describe, it, expect } from "vitest";
// labs/ 는 빌드 없는 순수 JS 모듈이라 타입이 없다. 테스트에서는 느슨하게(any) 쓴다.
import * as coreJs from "../../labs/shared/core.js";
import * as listenJs from "../../labs/listen/logic.js";
/* eslint-disable @typescript-eslint/no-explicit-any */
const { makeCode, parseCodes } = coreJs as any;
const {
  align, tagsFor, scriptWords, scriptKey, makeTask, resultFor, aggregate, virtualClass, SAMPLES, PREFIX,
  isStemOnly, isSpellSlip, normWord, tagCounts, topTag,
} = listenJs as any;

type W = { norm: string; st: string; got?: string; via?: string };
const sts = (script: string, answer: string) => (align(script, answer).words as W[]).map((w) => w.st).join("");

describe("listen: alignment", () => {
  it("exact match (case, punctuation, curly apostrophes ignored)", () => {
    expect(sts("I'm going to pick it up.", "i’m Going to pick it up")).toBe("hhhhhh");
    expect(normWord("“Don’t!”")).toBe("don't");
  });
  it("missing words are marked m in the right places", () => {
    const a = align("I ordered a lot of books.", "I ordered lot books");
    expect((a.words as W[]).map((w) => `${w.norm}:${w.st}`)).toEqual(["i:h", "ordered:h", "a:m", "lot:h", "of:m", "books:h"]);
  });
  it("extra words in the answer are counted, not misaligned", () => {
    const a = align("Do you want to come?", "Do you really want to come with");
    expect((a.words as W[]).map((w) => w.st).join("")).toBe("hhhhh");
    expect(a.extra).toBe(2);
  });
  it("replaced words keep what the student wrote", () => {
    const a = align("pick it up after school", "pick at up after school");
    expect((a.words as W[])[1]).toMatchObject({ norm: "it", st: "r", got: "at" });
  });
  it("wanna / gonna count as want to / going to and are reported", () => {
    const a = align("I'm going to call you. Do you want to come?", "I'm gonna call you do you wanna come");
    expect((a.words as W[]).every((w) => w.st === "h")).toBe(true);
    expect(a.informal.sort()).toEqual(["gonna", "wanna"]);
  });
  it("one-letter slips on long words are spelling, short words are not", () => {
    expect(sts("They arrived at the library.", "They arrived at the libary")).toBe("hhhhs");
    expect(isSpellSlip("weekend", "weekand")).toBe(true);
    expect(isSpellSlip("form", "from")).toBe(false); // 5글자 미만
    expect(sts("fill out the form", "fill out the from")).toBe("hhhr");
  });
  it("stem-only answers on -ed / -s words become e (ending)", () => {
    expect(sts("I ordered books", "I order book")).toBe("hee");
    expect(isStemOnly("arrived", "arrive")).toBe(true);
    expect(isStemOnly("stopped", "stop")).toBe(true);
    expect(isStemOnly("this", "thi")).toBe(false);
  });
  it("apostrophe-less contractions count as heard", () => {
    expect(sts("I can't wait", "I cant wait")).toBe("hhh");
  });
});

describe("listen: tagging rules", () => {
  const words = scriptWords("I'm going to pick it up. Fill out the form and hand it in.");
  const tagOf = (norm: string, nth = 0, st = "m") => {
    const idx = (words as W[]).map((w, i) => (w.norm === norm ? i : -1)).filter((i) => i >= 0)[nth];
    return tagsFor(words, idx, st);
  };
  it("function words are weak forms; contractions are contractions", () => {
    expect(tagOf("to")).toContain("weak");
    expect(tagOf("i'm")).toEqual(["contraction"]);
    expect(tagOf("the")).toEqual(["weak"]);
  });
  it("linking: vowel-initial word after consonant-final word, broken by punctuation", () => {
    expect(tagOf("it", 0)).toEqual(["weak", "linking"]); // pick it
    expect(tagOf("up")).toEqual(["linking", "content"]); // it up
    expect(tagOf("out")).toContain("linking"); // fill out
    expect(tagOf("and")).toContain("linking"); // form and
    expect(tagOf("in")).toContain("linking"); // it in
    // "up." 뒤 Fill 은 자음 시작 → 연음 아님; 문장부호 뒤 모음 단어도 연음 아님
    const w2 = scriptWords("Wait. It is late.");
    expect(tagsFor(w2, 1, "m")).not.toContain("linking");
  });
  it("content words and -ed ending tag", () => {
    const w = scriptWords("We wanted to go");
    expect(tagsFor(w, 1, "m")).toEqual(["content"]);
    expect(tagsFor(w, 1, "e")).toEqual(["ending", "content"]);
  });
  it("student's top tag", () => {
    const w = scriptWords("I ordered a lot of books");
    expect(topTag(tagCounts(w, "hhmhmh"))).toBe("weak");
    expect(topTag(tagCounts(w, "hhhhhh"))).toBeNull();
  });
});

describe("listen: task, codes, class", () => {
  const task = makeTask({ ...SAMPLES[0] });
  it("validates tasks", () => {
    expect(makeTask({ script: "" }).error).toBeTruthy();
    expect(makeTask({ script: "a ".repeat(200) }).error).toMatch(/300/);
    expect(makeTask({ script: "One. Two two. Three three. Four four. Five five." }).error).toMatch(/4/);
    expect(task.error).toBeUndefined();
    expect(task.plays).toBe(3);
  });
  it("result code round-trips through messy text", () => {
    const { code } = resultFor(task, "7번", "I ordered lot books", 2);
    const text = `응답,코드\n"2026-12-21","${makeCode(PREFIX, code)}"\n아무 말`;
    const p = parseCodes(PREFIX, text);
    expect(p.results).toEqual([code]);
    expect(code.k).toBe(scriptKey(task.script));
    expect(code.s.length).toBe(scriptWords(task.script).length);
    expect(code.p).toBe(2);
  });
  it("aggregates counts and excludes codes from another task", () => {
    const a = resultFor(task, "1번", "I ordered lot of books last week", 1).code;
    const b = resultFor(task, "2번", "I ordered a lot books last week", 1).code;
    const other = resultFor(makeTask({ ...SAMPLES[1] }), "3번", "We wanted", 1).code;
    const ag = aggregate(task, [a, b, other]);
    expect(ag.total).toBe(2);
    expect(ag.mismatch).toBe(1);
    const byNorm = (n: string) => ag.words.find((w: { norm: string }) => w.norm === n);
    expect(byNorm("a").miss).toBe(1);
    expect(byNorm("of").miss).toBe(1);
    expect(byNorm("lot").miss).toBe(0);
    expect(byNorm("store").miss).toBe(2); // 두 학생 모두 여기까지만 씀
    expect(ag.students.map((s: { who: string }) => s.who)).toEqual(["1번", "2번"]);
    expect(ag.tagRank[0].tag).toBe("weak");
    expect(ag.suggestions.length).toBeGreaterThan(0);
    expect(ag.suggestions.length).toBeLessThanOrEqual(3);
  });
  it("tampered status strings are treated as mismatches", () => {
    const k = scriptKey(task.script);
    expect(aggregate(task, [{ w: "x", k, s: "hh" }, { w: "y", k, s: "z".repeat(scriptWords(task.script).length) }]).mismatch).toBe(2);
  });
  it("virtual class is deterministic and misses function words more than content words", () => {
    const v1 = virtualClass(task), v2 = virtualClass(task);
    expect(v1).toEqual(v2);
    expect(v1.length).toBe(30);
    const ag = aggregate(task, v1);
    expect(ag.total).toBe(30);
    type PW = { tags: string[]; rate: number };
    const avg = (xs: PW[]) => xs.reduce((s, w) => s + w.rate, 0) / xs.length;
    const fn = ag.words.filter((w: PW) => w.tags.includes("weak") || w.tags.includes("contraction"));
    const content = ag.words.filter((w: PW) => w.tags.includes("content") && !w.tags.includes("linking") && !w.tags.includes("ending"));
    expect(avg(fn)).toBeGreaterThan(avg(content) * 2);
  });
});
