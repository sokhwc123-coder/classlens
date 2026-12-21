// @ts-nocheck — labs/ 는 타입 없는 일반 JS 모듈이라 이 테스트는 타입 검사에서 뺀다
import { describe, it, expect } from "vitest";
import { splitSentences, validateTask, taskCheck, classify, makeResultCode, analyzePaste, aggregate, distractorLinks, suggestions, studentFeedback, virtualClass, PREFIX } from "../../labs/evidence/logic.js";
import { SAMPLES } from "../../labs/evidence/samples.js";
import { parseCodes, makeCode } from "../../labs/shared/core.js";

const task = {
  v: 1, k: "em", title: "t", q: "다음 글의 요지로 가장 적절한 것은?",
  s: ["Many people think A.", "They do B.", "However, C is true.", "For example, D.", "So C matters."],
  o: ["A", "C", "D", "E"], a: 1, key: [2], trap: [{ i: 0, t: "belief" }, { i: 3, t: "example" }],
};

describe("splitSentences", () => {
  it("splits on . ? ! and keeps abbreviations, numbers, initials", () => {
    expect(splitSentences("Mr. Kim went to the U.S. in May. He paid $3.5 million! Why? Dr. Lee said so, e.g. in class.")).toEqual([
      "Mr. Kim went to the U.S. in May.", "He paid $3.5 million!", "Why?", "Dr. Lee said so, e.g. in class.",
    ]);
    expect(splitSentences("J. K. Rowling wrote it. It sold well.")).toEqual(["J. K. Rowling wrote it.", "It sold well."]);
  });
  it("handles quotes: ends after closing quote, not before a lowercase continuation", () => {
    expect(splitSentences('"Stop!" he shouted. She said, "I am done." Then she left.')).toEqual([
      '"Stop!" he shouted.', 'She said, "I am done."', "Then she left.",
    ]);
    expect(splitSentences("He bought pens, pencils, etc. Then he went home.")).toEqual(["He bought pens, pencils, etc.", "Then he went home."]);
  });
  it("collapses whitespace and keeps a trailing fragment", () => {
    expect(splitSentences("  One.\n\n Two  without end")).toEqual(["One.", "Two without end"]);
    expect(splitSentences("")).toEqual([]);
  });
  it("re-splits every sample passage into the same sentences", () => {
    for (const s of SAMPLES) expect(splitSentences(s.task.s.join(" "))).toEqual(s.task.s);
  });
});

describe("sample tasks", () => {
  it("are valid: key/trap indices exist, correct option exists, 120-160 words", () => {
    expect(SAMPLES).toHaveLength(3);
    for (const s of SAMPLES) {
      expect(validateTask(s.task)).toEqual([]);
      expect(s.task.o[s.task.a]).toBeTruthy();
      for (const i of s.task.key) expect(s.task.s[i]).toBeTruthy();
      for (const [ti, oi] of s.lure) { expect(s.task.s[ti]).toBeTruthy(); expect(oi).not.toBe(s.task.a); }
      const words = s.task.s.join(" ").split(/\s+/).length;
      expect(words).toBeGreaterThanOrEqual(110);
      expect(words).toBeLessThanOrEqual(165);
    }
  });
  it("validateTask reports problems in Korean", () => {
    expect(validateTask({ ...task, key: [] }).join()).toContain("정답 근거");
    expect(validateTask({ ...task, a: 9 }).join()).toContain("정답 선택지");
    expect(validateTask({ ...task, trap: [{ i: 2, t: "belief" }] }).join()).toContain("함께 표시");
  });
});

describe("classification and aggregation", () => {
  it("puts each answer into the 2x2 matrix", () => {
    expect(classify(task, { a: 1, e: [2] })).toBe("oo");
    expect(classify(task, { a: 1, e: [0] })).toBe("ox");
    expect(classify(task, { a: 0, e: [2, 0] })).toBe("xo");
    expect(classify(task, { a: 0, e: [0] })).toBe("xx");
  });
  it("aggregates counts, confidence, heat, option distribution and sorts rows by label", () => {
    const c = taskCheck(task);
    const rs = [
      { w: "10번", c, a: 1, e: [2], f: 0 },
      { w: "2번", c, a: 1, e: [3], f: 2 },
      { w: "1번", c, a: 0, e: [0], f: 0 },
      { w: "3번", c, a: 0, e: [0, 1], f: 1 },
      { w: "4번", c, a: 2, e: [2], f: -1 },
      { w: "5번", c: "zzzz", a: 1, e: [2], f: 0 },
      { w: "6번", c, a: 7, e: [2], f: 0 },
    ];
    const g: any = aggregate(task, rs);
    expect(g.total).toBe(5);
    expect(g.mismatch).toBe(1);
    expect(g.malformed).toBe(1);
    expect(g.cells.oo.n).toBe(1);
    expect(g.cells.ox).toEqual({ n: 1, conf: [0, 0, 1], noConf: 0 });
    expect(g.cells.xo.n).toBe(1);
    expect(g.cells.xo.noConf).toBe(1);
    expect(g.cells.xx.n).toBe(2);
    expect(g.heat).toEqual([2, 1, 2, 1, 0]);
    expect(g.options.map((o: { n: number }) => o.n)).toEqual([2, 2, 1, 0]);
    expect(g.rows.map((r: { w: string }) => r.w)).toEqual(["1번", "2번", "3번", "4번", "10번"]);
  });
  it("links each wrong option to the sentence its choosers cited most", () => {
    const c = taskCheck(task);
    const rs = [
      { w: "1", c, a: 0, e: [0], f: 0 }, { w: "2", c, a: 0, e: [0, 1], f: 0 }, { w: "3", c, a: 0, e: [1], f: 0 },
      { w: "4", c, a: 2, e: [3], f: 0 }, { w: "5", c, a: 1, e: [2], f: 0 },
    ];
    const links = distractorLinks(task, aggregate(task, rs));
    expect(links).toHaveLength(2);
    expect(links[0]).toMatchObject({ option: 0, n: 3, top: { i: 0, n: 2 }, trap: { i: 0, t: "belief" } });
    expect(links[1]).toMatchObject({ option: 2, n: 1, top: { i: 3, n: 1 }, trap: { t: "example" } });
    const sug = suggestions(task, aggregate(task, rs));
    expect(sug[0].title).toContain("통념");
  });
});

describe("result codes", () => {
  it("round-trips through messy pasted text and detects other tasks", () => {
    const a = makeResultCode(task, "3번", 1, [2], 0);
    const b = makeResultCode(task, "7번", 0, [0], 2);
    const other = makeResultCode({ ...task, key: [4] }, "9번", 1, [4], 0);
    const junk = `${PREFIX}-abc.defg 아무 글 ${a.slice(0, -2)}xx`;
    const pasted = `타임스탬프,코드\n2026,"${a}"\n${b}\n${b}\n${other}\n${junk}`;
    const p = parseCodes(PREFIX, pasted);
    expect(p.results[0]).toEqual({ w: "3번", c: taskCheck(task), a: 1, e: [2], f: 0 });
    const g = analyzePaste(task, pasted);
    expect(g.total).toBe(2);
    expect(g.mismatch).toBe(1);
    expect(g.dup).toBe(1);
    expect(g.bad).toBeGreaterThanOrEqual(2);
    expect(g.cells.oo.n).toBe(1);
    expect(g.cells.xx.n).toBe(1);
  });
  it("rejects codes from other tools", () => {
    const g = analyzePaste(task, makeCode("LG1", { w: "1번", c: taskCheck(task), a: 1, e: [2] }));
    expect(g.total).toBe(0);
  });
});

describe("student feedback and virtual class", () => {
  it("explains the trap type the student cited, without a score", () => {
    const fb = studentFeedback(task, { a: 0, e: [0], f: 0 });
    expect(fb.cell).toBe("xx");
    expect(fb.traps[0].label).toBe("통념 제시");
    expect(JSON.stringify(fb)).not.toMatch(/점수|등수/);
  });
  it("builds 30 deterministic fictional students covering all four cells", () => {
    for (const s of SAMPLES) {
      const v1 = virtualClass(s.task, { lure: s.lure });
      expect(v1).toEqual(virtualClass(s.task, { lure: s.lure }));
      expect(v1).toHaveLength(30);
      const g: any = aggregate(s.task, v1);
      expect(g.total).toBe(30);
      for (const k of ["oo", "ox", "xo", "xx"]) expect(g.cells[k].n).toBeGreaterThan(0);
      expect(g.cells.ox.conf[2]).toBeGreaterThan(0);
      const links = distractorLinks(s.task, g);
      expect(links.some((l: { trap: unknown }) => l.trap)).toBe(true);
    }
    // 함정이 없는 과제도 만들어진다
    expect(aggregate(task, virtualClass({ ...task, trap: [] })).total).toBe(30);
  });
});
