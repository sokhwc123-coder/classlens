import { describe, expect, it } from "vitest";
import { DEFAULT_POLICY, MAX_AI_REQUESTS_PER_STAGE, MAX_TEXT_CHARS } from "@/lib/write/policy";
import { coachInput, createTaskInput, policyInput, reviewInput, rubricInput, syncInput, updateTaskInput, writeJoinInput } from "@/lib/write/validation";

const crit = (name: string) => ({
  name,
  levels: [
    { level: 1, descriptor: "노력 필요" },
    { level: 3, descriptor: "잘함" },
    { level: 2, descriptor: "보통" },
  ],
});

const base = () => ({
  title: "이메일 쓰기",
  prompt: "Write an email to your principal.",
  gradeLabel: "고1",
  minWords: 80,
  maxWords: 120,
  timeLimitMin: 35,
  rubric: [crit("과제 수행"), crit("언어 사용")],
  policy: structuredClone(DEFAULT_POLICY),
});

const msg = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return String((e as { issues?: { message: string }[] }).issues?.[0]?.message ?? e);
  }
  return "";
};

describe("쓰기 과제 만들기 검증", () => {
  it("올바른 입력을 받고 루브릭 id 를 c1.. 로, 수준을 3→1 로 정리한다", () => {
    const v = createTaskInput.parse({ ...base(), rubric: [{ ...crit("A"), id: "zzz" }, crit("B")] });
    expect(v.rubric.map((c) => c.id)).toEqual(["c1", "c2"]);
    expect(v.rubric[0]!.levels.map((l) => l.level)).toEqual([3, 2, 1]);
    expect(v.title).toBe("이메일 쓰기");
  });
  it("최소 단어 수는 최대보다 작아야 한다", () => {
    expect(msg(() => createTaskInput.parse({ ...base(), minWords: 120, maxWords: 120 }))).toMatch(/최소 단어 수/);
  });
  it("제한 시간은 10~90분", () => {
    expect(() => createTaskInput.parse({ ...base(), timeLimitMin: 9 })).toThrow();
    expect(() => createTaskInput.parse({ ...base(), timeLimitMin: 91 })).toThrow();
    expect(createTaskInput.parse({ ...base(), timeLimitMin: 10 }).timeLimitMin).toBe(10);
  });
  it("제목·과제문이 비어 있으면 한국어 메시지로 거절", () => {
    expect(msg(() => createTaskInput.parse({ ...base(), title: "   " }))).toMatch(/과제 제목/);
    expect(msg(() => createTaskInput.parse({ ...base(), prompt: "" }))).toMatch(/쓰기 과제/);
  });
});

describe("루브릭 검증", () => {
  it("1~5개 기준", () => {
    expect(() => rubricInput.parse([])).toThrow();
    expect(() => rubricInput.parse([1, 2, 3, 4, 5, 6].map((i) => crit(`c${i}`)))).toThrow();
    expect(rubricInput.parse([1, 2, 3, 4, 5].map((i) => crit(`c${i}`)))).toHaveLength(5);
  });
  it("기준마다 정확히 3단계, 수준 1·2·3 하나씩", () => {
    expect(msg(() => rubricInput.parse([{ name: "a", levels: crit("a").levels.slice(0, 2) }]))).toMatch(/3단계/);
    expect(
      msg(() =>
        rubricInput.parse([
          {
            name: "a",
            levels: [
              { level: 3, descriptor: "x" },
              { level: 3, descriptor: "y" },
              { level: 1, descriptor: "z" },
            ],
          },
        ]),
      ),
    ).toMatch(/3, 2, 1/);
    expect(() => rubricInput.parse([{ name: "a", levels: [{ level: 4, descriptor: "x" }, ...crit("a").levels.slice(1)] }])).toThrow();
  });
});

describe("AI 정책 검증", () => {
  it("'대신 써 주기' 같은 수준은 존재하지 않는다", () => {
    const p = structuredClone(DEFAULT_POLICY) as unknown as { stages: Record<string, { modes: string[] }> };
    p.stages["2"]!.modes = ["write"];
    expect(msg(() => policyInput.parse(p))).toMatch(/대신 써 주기/);
    p.stages["2"]!.modes = ["off"];
    expect(() => policyInput.parse(p)).toThrow();
  });
  it("요청 횟수는 0~최대", () => {
    const p = structuredClone(DEFAULT_POLICY);
    p.stages["1"].maxRequests = MAX_AI_REQUESTS_PER_STAGE + 1;
    expect(() => policyInput.parse(p)).toThrow();
    p.stages["1"].maxRequests = -1;
    expect(() => policyInput.parse(p)).toThrow();
    p.stages["1"].maxRequests = 0;
    expect(policyInput.parse(p).stages["1"].maxRequests).toBe(0);
  });
  it("같은 수준 중복·단계 누락·붙여넣기 값 오류를 거절", () => {
    const p = structuredClone(DEFAULT_POLICY);
    p.stages["1"].modes = ["ask", "ask"];
    expect(() => policyInput.parse(p)).toThrow();
    const q = structuredClone(DEFAULT_POLICY) as unknown as { stages: Record<string, unknown>; paste: string };
    delete q.stages["3"];
    expect(() => policyInput.parse(q)).toThrow();
    expect(() => policyInput.parse({ ...DEFAULT_POLICY, paste: "maybe" })).toThrow();
  });
  it("빈 배열(사용 안 함)은 허용", () => {
    const p = structuredClone(DEFAULT_POLICY);
    p.stages["2"].modes = [];
    expect(policyInput.parse(p).stages["2"].modes).toEqual([]);
  });
});

describe("학생 입력 검증", () => {
  it("참여 코드·별명은 ClassLens 와 같은 규칙", () => {
    expect(writeJoinInput.parse({ code: "123 456", nickname: " 7번 " })).toEqual({ code: "123456", nickname: "7번" });
    expect(() => writeJoinInput.parse({ code: "12345", nickname: "a" })).toThrow();
    expect(() => writeJoinInput.parse({ code: "123456", nickname: "  " })).toThrow();
    expect(() => writeJoinInput.parse({ code: "123456", nickname: "x".repeat(21) })).toThrow();
  });
  it("글은 최대 글자 수까지", () => {
    expect(() => syncInput.parse({ stage: 2, draftText: "a".repeat(MAX_TEXT_CHARS + 1) })).toThrow();
    expect(syncInput.parse({ stage: 2, draftText: "a".repeat(MAX_TEXT_CHARS) }).events).toEqual([]);
    expect(() => syncInput.parse({ stage: 2, snapshot: { tMs: 0, text: "a".repeat(MAX_TEXT_CHARS + 1) } })).toThrow();
  });
  it("단계는 1~4, 사건은 허용된 종류만 (ai·submit 은 학생이 보낼 수 없다)", () => {
    expect(() => syncInput.parse({ stage: 5 })).toThrow();
    expect(() => syncInput.parse({ stage: 0 })).toThrow();
    expect(() => syncInput.parse({ stage: 2, events: [{ tMs: 1, data: { kind: "ai", exchange: {} } }] })).toThrow();
    expect(() => syncInput.parse({ stage: 2, events: [{ tMs: 1, data: { kind: "submit" } }] })).toThrow();
    expect(() => syncInput.parse({ stage: 2, events: [{ tMs: -5, data: { kind: "away", ms: 100 } }] })).toThrow();
    const ok = syncInput.parse({ stage: 2, events: [{ tMs: 10, data: { kind: "paste", chars: 40, words: 8 } }, { tMs: 20, data: { kind: "paste_blocked", chars: 300 } }] });
    expect(ok.events).toHaveLength(2);
  });
  it("AI 요청 수준은 ask/locate/words 만", () => {
    expect(coachInput.parse({ mode: "words", question: " 중요한 " })).toEqual({ mode: "words", question: "중요한" });
    expect(() => coachInput.parse({ mode: "write" })).toThrow();
    expect(() => coachInput.parse({ mode: "off" })).toThrow();
    expect(() => coachInput.parse({ mode: "ask", question: "x".repeat(301) })).toThrow();
  });
});

describe("교사 입력 검증", () => {
  it("상태 변경은 open/closed, 단계는 1~4", () => {
    expect(updateTaskInput.parse({ status: "open" })).toEqual({ status: "open" });
    expect(() => updateTaskInput.parse({ status: "draft" })).toThrow();
    expect(() => updateTaskInput.parse({ currentStage: 5 })).toThrow();
    expect(() => updateTaskInput.parse({})).toThrow();
  });
  it("채점 수준은 1~3, 구술 결과는 정해진 값만", () => {
    expect(() => reviewInput.parse({ rubricScores: { c1: 4 } })).toThrow();
    expect(reviewInput.parse({ rubricScores: { c1: 3 } }).rubricScores).toEqual({ c1: 3 });
    expect(() => reviewInput.parse({ viva: [{ quote: "a", question: "b", lookFor: "c", result: "guilty" }] })).toThrow();
    expect(reviewInput.parse({ viva: [{ quote: "a", question: "b", lookFor: "c" }] }).viva![0]).toMatchObject({ result: null, note: "" });
  });
});
