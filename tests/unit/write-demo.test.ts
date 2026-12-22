import { describe, expect, it } from "vitest";
import { buildDemoClass, DEMO_NOTE, type DemoStudent } from "@/lib/write/demo";
import { guardCoach } from "@/lib/write/guards";
import { aiFollowUps, computeMetrics, findCheckpoints } from "@/lib/write/process";
import { MAX_SNAPSHOTS_PER_STUDENT, MAX_TEXT_CHARS, THRESHOLDS } from "@/lib/write/policy";
import { getTemplate } from "@/lib/write/templates";
import { countWords } from "@/lib/write/text";
import type { Snapshot, TrailEvent } from "@/lib/write/types";

const tpl = getTemplate("email-principal")!;
/** AI 도움을 일부 허용한 반 (선택 데모). AI 관련 검사는 이 반으로 */
const cls = buildDemoClass(undefined, { aiDuringWriting: true });
/** 기본 데모 반: 쓰는 동안 AI 없음 */
const noAi = buildDemoClass();
const input = (s: DemoStudent) => ({
  snapshots: s.snapshots,
  events: s.events,
  draftText: s.draftText,
  finalText: s.finalText,
  submittedAtMs: s.submittedAtMs,
});
const cps = (s: DemoStudent) => findCheckpoints({ ...input(s), policy: tpl.policy });
const fus = (s: DemoStudent) => aiFollowUps(s.events, s.finalText, { snapshots: s.snapshots, draftText: s.draftText });
const byProfile = (p: DemoStudent["profile"]) => cls.filter((s) => s.profile === p);

/** 사건 시점에 그 단계 글이 어땠는지 (요청 시 AI가 본 글) */
function textAt(s: DemoStudent, e: TrailEvent): string {
  const doc = (st: number) => (st === 1 ? 1 : st === 2 ? 2 : 3);
  let found: Snapshot | null = null;
  for (const sn of s.snapshots) if (sn.tMs <= e.tMs && doc(sn.stage) === doc(e.stage)) found = sn;
  if (found) return found.text;
  return doc(e.stage) === 3 ? s.draftText : "";
}

describe("buildDemoClass", () => {
  it("labels data as virtual", () => {
    expect(DEMO_NOTE).toContain("가상");
  });
  it("has 24 students with unique names and the intended profile mix", () => {
    expect(cls).toHaveLength(24);
    expect(new Set(cls.map((s) => s.nickname)).size).toBe(24);
    const count = (p: DemoStudent["profile"]) => byProfile(p).length;
    expect(count("steady")).toBe(14);
    expect(count("applies_hints")).toBe(3);
    expect(count("own_way")).toBe(2);
    expect(count("burst_after_away")).toBe(2);
    expect(count("paste_blocked")).toBe(1);
    expect(count("unfinished")).toBe(1);
    expect(count("final_unlike_draft")).toBe(1);
  });
  it("is deterministic", () => {
    expect(JSON.stringify(buildDemoClass(undefined, { aiDuringWriting: true }))).toBe(JSON.stringify(cls));
    expect(JSON.stringify(buildDemoClass())).toBe(JSON.stringify(noAi));
  });
  it("rejects templates without demo content", () => {
    expect(() => buildDemoClass("opinion-seats")).toThrow();
  });
  it("snapshots: monotonic, ≤600, no consecutive duplicates, texts within limit", () => {
    for (const s of cls) {
      expect(s.snapshots.length).toBeLessThanOrEqual(MAX_SNAPSHOTS_PER_STUDENT);
      for (let i = 1; i < s.snapshots.length; i++) {
        expect(s.snapshots[i].tMs).toBeGreaterThan(s.snapshots[i - 1].tMs);
        expect(s.snapshots[i].text).not.toBe(s.snapshots[i - 1].text);
      }
      for (const sn of s.snapshots) expect(sn.text.length).toBeLessThanOrEqual(MAX_TEXT_CHARS);
      for (let i = 1; i < s.events.length; i++) expect(s.events[i].tMs).toBeGreaterThanOrEqual(s.events[i - 1].tMs);
      // 마지막 초안 스냅숏 = 초안, 마지막 최종 스냅숏 = 최종 글
      const lastDraft = s.snapshots.filter((x) => x.stage === 2).at(-1);
      expect(lastDraft?.text).toBe(s.draftText);
      const lastFinal = s.snapshots.filter((x) => x.stage >= 3).at(-1);
      if (lastFinal) expect(lastFinal.text).toBe(s.finalText);
    }
  });
  it("timeline roughly 구상 4–6분, 초안 12–15분, 고쳐쓰기 6–8분 for submitted students", () => {
    for (const s of cls.filter((x) => x.submitted)) {
      const stageAt = (to: number) => s.events.find((e) => e.data.kind === "stage" && e.data.to === to)!.tMs;
      const plan = stageAt(2) / 60_000;
      const draft = (stageAt(3) - stageAt(2)) / 60_000;
      const revise = (stageAt(4) - stageAt(3)) / 60_000;
      expect(plan).toBeGreaterThanOrEqual(4);
      expect(plan).toBeLessThanOrEqual(6.5);
      expect(draft).toBeGreaterThanOrEqual(12);
      expect(draft).toBeLessThanOrEqual(15.5);
      expect(revise).toBeGreaterThanOrEqual(6);
      expect(revise).toBeLessThanOrEqual(8.5);
      expect(s.events.at(-1)?.data.kind).toBe("submit");
      expect(s.submittedAtMs).not.toBeNull();
      expect(s.reflection).toMatch(/[가-힣]/);
    }
  });
  it("every AI reply is precomputed, passes the guards untouched, and quotes that student's text", () => {
    let n = 0;
    for (const s of cls) {
      for (const e of s.events) {
        if (e.data.kind !== "ai") continue;
        n++;
        const ex = e.data.exchange;
        expect(ex.source).toBe("precomputed");
        const studentText = textAt(s, e);
        const g = guardCoach(ex.reply, { studentText, prompt: tpl.prompt });
        expect(g.removed, `${s.nickname} ${ex.mode}`).toBe(0);
        expect(g.reply).toEqual(ex.reply);
        if (ex.reply.mode === "locate") {
          for (const it of ex.reply.items) expect(s.draftText.includes(it.quote), `${s.nickname}: ${it.quote}`).toBe(true);
        }
      }
    }
    expect(n).toBeGreaterThan(20);
  });
  it("steady, hint-applying and own-way writers have NO checkpoints", () => {
    for (const s of cls.filter((x) => ["steady", "applies_hints", "own_way"].includes(x.profile))) {
      expect(cps(s), s.nickname).toEqual([]);
    }
  });
  it("burst profiles produce burst_after_away (away 60–90s, +30–45 words)", () => {
    for (const s of byProfile("burst_after_away")) {
      const c = cps(s);
      expect(c.map((x) => x.kind)).toEqual(["burst_after_away"]);
      const away = s.events.find((e) => e.data.kind === "away" && e.data.ms >= THRESHOLDS.awayMsForBurst)!;
      const ms = away.data.kind === "away" ? away.data.ms : 0;
      expect(ms).toBeGreaterThanOrEqual(60_000);
      expect(ms).toBeLessThanOrEqual(90_000);
      const m = computeMetrics(input(s));
      expect(m.maxJumpWords).toBeGreaterThanOrEqual(30);
      expect(m.maxJumpWords).toBeLessThanOrEqual(45);
    }
  });
  it("paste profile has 4 blocked attempts → paste_blocked_repeated", () => {
    const [s] = byProfile("paste_blocked");
    expect(s.events.filter((e) => e.data.kind === "paste_blocked")).toHaveLength(4);
    expect(cps(s).map((x) => x.kind)).toEqual(["paste_blocked_repeated"]);
  });
  it("final_unlike_draft profile has that checkpoint only", () => {
    const [s] = byProfile("final_unlike_draft");
    expect(cps(s).map((x) => x.kind)).toEqual(["final_unlike_draft"]);
  });
  it("unfinished student: short, not submitted, no final", () => {
    const [s] = byProfile("unfinished");
    expect(s.submitted).toBe(false);
    expect(s.submittedAtMs).toBeNull();
    expect(countWords(s.draftText)).toBeLessThan(40);
    expect(s.finalText).toBe("");
    expect(s.events.some((e) => e.data.kind === "submit")).toBe(false);
  });
  it("follow-ups: applied / changed own way / unchanged all appear as intended", () => {
    for (const s of byProfile("applies_hints")) {
      const f = fus(s);
      expect(f.filter((x) => x.followUp === "applied").length, s.nickname).toBeGreaterThanOrEqual(2);
      expect(f.some((x) => x.followUp === "changed_own_way" || x.followUp === "removed")).toBe(false);
    }
    for (const s of byProfile("own_way")) {
      expect(
        fus(s).some((x) => x.followUp === "changed_own_way"),
        s.nickname,
      ).toBe(true);
    }
    const all = cls.flatMap(fus).map((x) => x.followUp);
    expect(all).toContain("unchanged");
    expect(all.filter((x) => x === "applied").length).toBeGreaterThan(all.filter((x) => x === "unchanged").length);
    expect(all).not.toContain("removed");
  });
  it("varied lengths: submitted finals mostly in or near 80–120 words", () => {
    const finals = cls.filter((s) => s.submitted).map((s) => countWords(s.finalText));
    expect(Math.min(...finals)).toBeGreaterThanOrEqual(70);
    expect(Math.max(...finals)).toBeLessThanOrEqual(120);
    expect(new Set(finals).size).toBeGreaterThan(10);
  });
});

describe("buildDemoClass (기본: AI 없이 쓴 반)", () => {
  it("has no AI events at all, and the same profile mix and checkpoints", () => {
    expect(noAi).toHaveLength(24);
    for (const s of noAi)
      expect(
        s.events.some((e) => e.data.kind === "ai"),
        s.nickname,
      ).toBe(false);
    for (const s of noAi.filter((x) => ["steady", "applies_hints", "own_way"].includes(x.profile))) expect(cps(s), s.nickname).toEqual([]);
    for (const s of noAi.filter((x) => x.profile === "burst_after_away")) expect(cps(s).map((c) => c.kind)).toEqual(["burst_after_away"]);
  });
  it("reflections never mention AI help", () => {
    for (const s of noAi) expect(s.reflection, s.nickname).not.toMatch(/AI|힌트|단어 찾기|도우미/);
  });
  it("every submitted student has a precomputed, unreleased feedback draft quoting the final text, passing the guards", () => {
    const submitted = noAi.filter((s) => s.submitted);
    expect(submitted.length).toBe(23);
    let items = 0;
    for (const s of submitted) {
      const fb = s.review?.feedback;
      expect(fb, s.nickname).toBeTruthy();
      expect(fb!.source).toBe("precomputed");
      expect(fb!.releasedAt).toBeNull();
      expect(fb!.strength).toMatch(/[가-힣]/);
      for (const it of fb!.items) expect(s.finalText.includes(it.quote), `${s.nickname}: ${it.quote}`).toBe(true);
      const g = guardCoach({ mode: "locate", items: fb!.items, strength: fb!.strength }, { studentText: s.finalText, prompt: tpl.prompt });
      expect(g.removed, s.nickname).toBe(0);
      items += fb!.items.length;
    }
    expect(items).toBeGreaterThanOrEqual(30);
    expect(noAi.find((s) => !s.submitted)?.review?.feedback ?? null).toBeNull();
  });
  it("without AI, students keep the issues they did not notice (fewer edits than the AI class)", () => {
    const kept = (c: DemoStudent[]) => c.filter((s) => s.finalText.includes("Many students uses") || s.finalText.includes("a idea")).length;
    expect(kept(noAi)).toBeGreaterThan(kept(cls));
    const fbCount = noAi.reduce((n, s) => n + (s.review?.feedback?.items.length ?? 0), 0);
    expect(fbCount).toBeGreaterThan(0);
  });
});
