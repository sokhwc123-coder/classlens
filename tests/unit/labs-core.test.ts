import { describe, it, expect } from "vitest";
import { toB64url, fromB64url, taskLink, readTask, makeCode, parseCodes, cleanWho, check4 } from "../../labs/shared/core.js";

describe("labs core", () => {
  it("round-trips Korean + English through base64url", () => {
    const s = "현재완료 I have lived — 😀 ✓";
    expect(fromB64url(toB64url(s))).toBe(s);
    for (const t of ["", "a", "ab", "abc", "abcd"]) expect(fromB64url(toB64url(t))).toBe(t);
  });
  it("task link round-trips and rejects tampering", () => {
    const task = { v: 1, title: "듣기", text: "I'd like to go." };
    const link = taskLink("https://x.test/labs/listen/?a=1#old", task);
    expect(link.startsWith("https://x.test/labs/listen/?a=1#t=")).toBe(true);
    const hash = link.slice(link.indexOf("#"));
    expect(readTask(hash)).toEqual(task);
    expect(readTask(hash.replace(/.(\.[^.]{4})$/, "A$1"))).toBeNull();
    expect(readTask("")).toBeNull();
    expect(readTask("#t=zz")).toBeNull();
  });
  it("finds codes inside messy pasted text, skips broken and duplicate ones, keeps the last per student", () => {
    const a = makeCode("LG1", { w: "3번", s: 1 });
    const b = makeCode("LG1", { w: "7번", s: 2 });
    const a2 = makeCode("LG1", { w: "3번", s: 9 });
    const anon = makeCode("LG1", { s: 4 });
    const broken = a.slice(0, -1) + (a.endsWith("A") ? "B" : "A");
    const other = makeCode("EM1", { w: "1번" });
    const text = `타임스탬프,코드\n2026. 12. 21,${a}\n"${b}" ${b}\n${broken}\n${a2}\n${anon}\n${other}`;
    const r = parseCodes("LG1", text);
    expect(r.results).toEqual([{ w: "3번", s: 9 }, { w: "7번", s: 2 }, { s: 4 }]);
    expect(r.dup).toBe(1);
    expect(r.bad).toBe(1);
    expect(r.replaced).toBe(1);
  });
  it("cleans student labels", () => {
    expect(cleanWho("  12   번  ")).toBe("12 번");
    expect(cleanWho("가".repeat(30)).length).toBe(12);
  });
  it("check4 is stable", () => {
    expect(check4("abc")).toBe(check4("abc"));
    expect(check4("abc")).not.toBe(check4("abd"));
  });
});
