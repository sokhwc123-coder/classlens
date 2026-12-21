import { describe, expect, it } from "vitest";
import { assignGroups, groupCounts, groupFor, promptFor, type Personalization } from "@/lib/personalize";
import { TEMPLATES } from "@/lib/templates";

describe("학생별 재평가", () => {
  it("1차 판단으로 그룹을 정한다", () => {
    expect(groupFor("understood")).toBe("challenge");
    expect(groupFor("partial")).toBe("standard");
    expect(groupFor("misconception")).toBe("support");
    expect(groupFor("insufficient")).toBe("support");
    expect(groupFor(null)).toBe("standard");
  });
  it("학생마다 자기 그룹의 한 줄만 덧붙고, 1차에 없던 학생은 기본 질문", () => {
    const p: Personalization = {
      support: "지금도 일하나요?",
      challenge: "(선택) 예문 만들기",
      assignments: assignGroups([
        { participantId: "a", category: "misconception" },
        { participantId: "b", category: "understood" },
        { participantId: "c", category: "partial" },
      ]),
    };
    expect(promptFor("Q", p, "a")).toBe("Q\n\n생각할 거리: 지금도 일하나요?");
    expect(promptFor("Q", p, "b")).toBe("Q\n\n도전 과제: (선택) 예문 만들기");
    expect(promptFor("Q", p, "c")).toBe("Q");
    expect(promptFor("Q", p, "new")).toBe("Q");
    expect(promptFor("Q", null, "a")).toBe("Q");
    expect(promptFor("Q", { ...p, support: "  " }, "a")).toBe("Q");
    expect(groupCounts(p, ["a", "b", "c", "new"])).toEqual({ support: 1, standard: 2, challenge: 1 });
  });
  it("라이브러리 질문마다 생각할 거리·도전 과제가 있고 검증 길이(200자) 안이다", () => {
    for (const t of TEMPLATES) {
      expect(t.reassessment.personalized.support.length, t.id).toBeGreaterThan(10);
      expect(t.reassessment.personalized.support.length, t.id).toBeLessThanOrEqual(200);
      expect(t.reassessment.personalized.challenge.startsWith("(선택)"), t.id).toBe(true);
      expect(t.reassessment.personalized.challenge.length, t.id).toBeLessThanOrEqual(200);
    }
  });
});
