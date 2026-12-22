import { describe, expect, it } from "vitest";
import { aiFollowUps, computeMetrics, findCheckpoints, formatDuration, removedChars } from "@/lib/write/process";
import { GUIDED_AI_POLICY as DEFAULT_POLICY, THRESHOLDS } from "@/lib/write/policy";
import type { LocateItem, Snapshot, Stage, TrailEvent } from "@/lib/write/types";

const snap = (tMs: number, stage: Stage, text: string): Snapshot => ({ tMs, stage, text });
const words = (n: number, w = "word") => Array.from({ length: n }, () => w).join(" ");
const base = { draftText: "", finalText: "", submittedAtMs: null as number | null };
const VERDICT = /부정|의심|AI가 썼|대필|표절|cheat/;

describe("formatDuration", () => {
  it("formats Korean durations", () => {
    expect(formatDuration(0)).toBe("0초");
    expect(formatDuration(45_000)).toBe("45초");
    expect(formatDuration(185_000)).toBe("3분 05초");
    expect(formatDuration(72_000)).toBe("1분 12초");
    expect(formatDuration(3_725_000)).toBe("1시간 02분");
    expect(formatDuration(-5)).toBe("0초");
  });
});

describe("removedChars", () => {
  it("counts the removed middle", () => {
    expect(removedChars("I go school", "I go to school")).toBe(0);
    expect(removedChars("I goes to school", "I go to school")).toBe(2);
    expect(removedChars("abc", "")).toBe(3);
    expect(removedChars("aaa", "aa")).toBe(1);
  });
});

describe("computeMetrics", () => {
  const snapshots = [
    snap(5_000, 1, "메모"),
    snap(10_000, 2, "I go"),
    snap(15_000, 2, "I go to school"),
    snap(60_000, 2, "I go to school yesterday."), // 45초 뒤 (간격 10초로 제한)
    snap(65_000, 3, "I went to school yesterday."), // 초안에서 이어서 고침
    snap(70_000, 3, "I went to school yesterday. It was fun."),
    snap(75_000, 4, "I went to school yesterday. It was fun!"),
  ];
  const events: TrailEvent[] = [
    { tMs: 20_000, stage: 2, data: { kind: "away", ms: 12_000 } },
    { tMs: 30_000, stage: 2, data: { kind: "paste_blocked", chars: 100 } },
    {
      tMs: 31_000,
      stage: 2,
      data: {
        kind: "ai",
        exchange: { mode: "words", request: "어제", reply: { mode: "words", items: [{ word: "yesterday", pos: "부사", meaning: "어제" }] }, source: "mock" },
      },
    },
    {
      tMs: 62_000,
      stage: 3,
      data: { kind: "ai", exchange: { mode: "locate", request: "", reply: { mode: "locate", items: [], strength: "" }, source: "mock" } },
    },
    { tMs: 64_000, stage: 3, data: { kind: "paste", chars: 20, words: 4 } },
  ];
  const m = computeMetrics({
    snapshots,
    events,
    draftText: "I go to school yesterday.",
    finalText: "I went to school yesterday. It was fun!",
    submittedAtMs: 90_000,
  });
  it("active time caps each gap at 2 snapshot intervals", () => {
    // 5 + 5 + 5 + 10(캡) + 5 + 5 + 5
    expect(m.activeMs).toBe(40_000);
  });
  it("total time from first record to submit", () => {
    expect(m.totalMs).toBe(85_000);
  });
  it("counts events", () => {
    expect(m.awayCount).toBe(1);
    expect(m.awayMs).toBe(12_000);
    expect(m.pasteCount).toBe(1);
    expect(m.pasteBlockedCount).toBe(1);
    expect(m.aiCount).toBe(2);
    expect(m.aiByStage).toEqual({ "1": 0, "2": 1, "3": 1 });
  });
  it("deleted chars over same-doc steps, revision starting from draft", () => {
    // "go" → "went": 2글자 지움(go→went 의 가운데 'go' vs 'went' 는 공통 앞뒤 없음 → 2), "fun." → "fun!": 1
    expect(m.deletedChars).toBe(3);
  });
  it("max jump and words", () => {
    expect(m.maxJumpWords).toBe(3);
    expect(m.maxJumpAtMs).toBe(70_000); // "It was fun." +3
    expect(m.draftWords).toBe(5);
    expect(m.finalWords).toBe(8);
  });
  it("changed sentences: final sentences not in draft", () => {
    expect(m.changedSentences).toBe(2);
    expect(m.totalFinalSentences).toBe(2);
  });
  it("word series excludes plan stage", () => {
    expect(m.wordSeries[0]).toEqual([10_000, 2]);
    expect(m.wordSeries).toHaveLength(6);
  });
  it("downsamples word series to ≤120 points keeping ends", () => {
    const many = Array.from({ length: 400 }, (_, i) => snap((i + 1) * 5000, 2, words(i + 1)));
    const mm = computeMetrics({ ...base, snapshots: many, events: [] });
    expect(mm.wordSeries.length).toBe(120);
    expect(mm.wordSeries[0]).toEqual([5000, 1]);
    expect(mm.wordSeries[119]).toEqual([2_000_000, 400]);
  });
  it("empty input is all zeros", () => {
    const z = computeMetrics({ ...base, snapshots: [], events: [] });
    expect(z.totalMs).toBe(0);
    expect(z.activeMs).toBe(0);
    expect(z.maxJumpAtMs).toBeNull();
    expect(z.wordSeries).toEqual([]);
  });
});

describe("findCheckpoints", () => {
  const policy = DEFAULT_POLICY;
  const away = (tMs: number, ms: number): TrailEvent => ({ tMs, stage: 2, data: { kind: "away", ms } });

  it("burst_after_away: positive with numbers in Korean detail", () => {
    const cps = findCheckpoints({
      ...base,
      policy,
      snapshots: [snap(5_000, 2, words(10)), snap(85_000, 2, words(48))],
      events: [away(80_000, 72_000)],
    });
    expect(cps).toHaveLength(1);
    expect(cps[0].kind).toBe("burst_after_away");
    expect(cps[0].tMs).toBe(85_000);
    expect(cps[0].detail).toBe("1분 12초 동안 다른 화면에 있다가 돌아온 뒤 5초 안에 초안 글이 38단어 늘었습니다.");
    expect(cps[0].detail).not.toMatch(VERDICT);
  });
  it("burst_after_away: negative when away short or gain small", () => {
    const short = findCheckpoints({
      ...base,
      policy,
      snapshots: [snap(5_000, 2, words(10)), snap(30_000, 2, words(48))],
      events: [away(25_000, THRESHOLDS.awayMsForBurst - 1)],
    });
    expect(short).toEqual([]);
    const small = findCheckpoints({
      ...base,
      policy,
      snapshots: [snap(5_000, 2, words(10)), snap(90_000, 2, words(10 + THRESHOLDS.burstWords - 1))],
      events: [away(85_000, 60_000)],
    });
    expect(small).toEqual([]);
  });
  it("burst_after_away: first revision snapshot is compared with the draft", () => {
    const cps = findCheckpoints({
      ...base,
      draftText: words(40),
      policy,
      snapshots: [snap(100_000, 3, words(41))],
      events: [{ tMs: 95_000, stage: 3, data: { kind: "away", ms: 60_000 } }],
    });
    expect(cps).toEqual([]);
  });
  it("large_paste: positive and negative", () => {
    const ev = (w: number): TrailEvent => ({ tMs: 1000, stage: 2, data: { kind: "paste", chars: w * 5, words: w } });
    const pos = findCheckpoints({ ...base, policy: { ...policy, paste: "allow" }, snapshots: [], events: [ev(20)] });
    expect(pos.map((c) => c.kind)).toEqual(["large_paste"]);
    expect(pos[0].detail).toContain("20단어(100자)");
    expect(findCheckpoints({ ...base, policy, snapshots: [], events: [ev(THRESHOLDS.largePasteWords - 1)] })).toEqual([]);
  });
  it("paste_blocked_repeated: positive (once, with per-stage count) and negative", () => {
    const pb = (t: number, stage: Stage): TrailEvent => ({ tMs: t, stage, data: { kind: "paste_blocked", chars: 200 } });
    const pos = findCheckpoints({ ...base, policy, snapshots: [], events: [pb(10, 2), pb(20, 2), pb(30, 2), pb(40, 3)] });
    expect(pos).toHaveLength(1);
    expect(pos[0].detail).toBe("막힌 붙여넣기 시도가 4번 있었습니다(초안 3번, 고쳐쓰기 1번).");
    expect(pos[0].tMs).toBe(10);
    expect(findCheckpoints({ ...base, policy, snapshots: [], events: [pb(10, 2), pb(20, 2)] })).toEqual([]);
  });
  it("final_unlike_draft: positive when most sentences new and few revision snapshots", () => {
    const draftText = "I like dogs. Dogs are cute. I have one.";
    const finalText = "Pets bring joy to families. They teach responsibility. My dog Coco waits for me. I have one.";
    const cps = findCheckpoints({ ...base, policy, draftText, finalText, snapshots: [snap(500_000, 3, finalText)], events: [] });
    expect(cps.map((c) => c.kind)).toEqual(["final_unlike_draft"]);
    expect(cps[0].detail).toBe("최종 글 4문장 중 3문장(75%)이 초안에 없는 문장인데, 고쳐쓰기 단계의 입력 기록(스냅숏)은 1개입니다.");
  });
  it("final_unlike_draft: negative with many revision snapshots or similar text", () => {
    const draftText = "I like dogs. Dogs are cute. I have one.";
    const finalText = "Pets bring joy to families. They teach responsibility. My dog Coco waits for me. I have one.";
    const many = Array.from({ length: THRESHOLDS.fewRevisionSnapshots + 1 }, (_, i) => snap(500_000 + i * 5000, 3, finalText.slice(0, 20 + i * 10)));
    expect(findCheckpoints({ ...base, policy, draftText, finalText, snapshots: many, events: [] })).toEqual([]);
    const similar = "I like dogs. Dogs are very cute. I have one.";
    expect(findCheckpoints({ ...base, policy, draftText, finalText: similar, snapshots: [snap(1, 3, similar)], events: [] })).toEqual([]);
  });
  it("no checkpoints for an ordinary trace", () => {
    const s = [snap(5000, 2, "I"), snap(10000, 2, "I like"), snap(15000, 2, "I like it.")];
    expect(findCheckpoints({ ...base, policy, draftText: "I like it.", finalText: "I like it.", snapshots: s, events: [away(12_000, 20_000)] })).toEqual([]);
  });
});

describe("aiFollowUps", () => {
  const locate = (tMs: number, items: LocateItem[]): TrailEvent => ({
    tMs,
    stage: 3,
    data: { kind: "ai", exchange: { mode: "locate", request: "", reply: { mode: "locate", items, strength: "" }, source: "mock" } },
  });
  const it_ = (quote: string): LocateItem => ({ quote, type: "grammar", hint: "확인해 보세요." });
  const draftText =
    "Many student feel tired in the afternoon. We has only 50 minutes for lunch and it is not enough. I like pizza very much. My school is big.";
  const words: TrailEvent = {
    tMs: 1,
    stage: 2,
    data: { kind: "ai", exchange: { mode: "words", request: "x", reply: { mode: "words", items: [] }, source: "mock" } },
  };

  it("classifies unchanged, applied, changed_own_way, removed", () => {
    const finalText = "Many students feel tired in the afternoon. Our lunch time is only 50 minutes, so it is not enough for us. My school is big.";
    const fu = aiFollowUps([words, locate(100, [it_("Many student feel"), it_("We has only"), it_("I like pizza"), it_("My school is big")])], finalText, {
      draftText,
    });
    expect(fu.map((f) => f.followUp)).toEqual(["applied", "changed_own_way", "removed", "unchanged"]);
    expect(fu[0].eventIndex).toBe(1);
    expect(fu[0].after).toBe("Many students feel tired in the afternoon.");
    expect(fu[1].after).toBe("Our lunch time is only 50 minutes, so it is not enough for us.");
    expect(fu[2].after).toBeNull();
    expect(fu[3].after).toBeNull();
  });
  it("uses the snapshot at request time when given", () => {
    const snaps = [snap(50, 3, "Yesterday I go to the park with my friend.")];
    const fu = aiFollowUps([locate(100, [it_("I go to")])], "Yesterday I went to the park with my friend.", { snapshots: snaps, draftText: "unrelated" });
    expect(fu[0].followUp).toBe("applied");
  });
  it("works without context (quote only)", () => {
    const fu = aiFollowUps([locate(100, [it_("I go to the park")])], "Yesterday I went to the park.");
    expect(fu[0].followUp).not.toBe("unchanged");
  });
  it("ignores non-locate exchanges", () => {
    expect(aiFollowUps([words], "anything")).toEqual([]);
  });
});
