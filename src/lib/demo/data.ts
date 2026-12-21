// 데모 모드용 가상 데이터. 실제 학생 데이터가 아니다.
// - 학생 답변: 개발팀이 교육 연구에서 보고된 오개념 유형(docs/research/misconceptions-present-perfect.md)을 참고해 작성한 가상 응답
// - 분석 결과: 개발팀이 사전에 작성한 '예시 분석'이며 실제 AI 출력이 아니다 (화면에 명시).
// - 1차 → 재평가 변화는 시연을 위해 설계된 가상 시나리오이며 실제 학습 효과의 근거가 아니다.
import type { Category, CriterionRating } from "../types";

export interface DemoItem {
  nickname: string;
  text: string;
  confidence: 1 | 2 | 3;
  category: Category;
  aiConfidence: "high" | "medium" | "low";
  ratings: CriterionRating[]; // 평가 기준 수와 같은 길이 (기준 순서대로)
  quotes: string[]; // 반드시 text 안에 그대로 존재해야 함 (테스트로 검증)
  rationale: string;
  flags: string[];
  patterns: string[];
}

export const I = (
  nickname: string,
  text: string,
  confidence: 1 | 2 | 3,
  category: Category,
  aiConfidence: DemoItem["aiConfidence"],
  ratings: string,
  quotes: string[],
  rationale: string,
  flags: string[] = [],
  patterns: string[] = [],
): DemoItem => {
  const map: Record<string, CriterionRating> = { m: "met", p: "partial", n: "not_evident", x: "contradicted" };
  return { nickname, text, confidence, category, aiConfidence, ratings: ratings.split("").map((c) => map[c]!), quotes, rationale, flags, patterns };
};

/** 데모 학급 명단: 모두 가상의 이름이다 (실제 학생 아님). 모든 데모 수업이 같은 명단을 쓴다. */
export const DEMO_NAMES = [
  "서연", "민준", "지우", "하준", "예린", "도윤", "수아", "시우", "지민", "현우",
  "채원", "준서", "다은", "건우", "유진", "태윤", "소윤", "은호", "하린", "승민",
  "나연", "재원", "서진", "우진", "가은", "민재", "예준", "지안", "수빈", "동현",
];
/** @deprecated 이전 이름 — DEMO_NAMES 사용 */
export const DEMO_NICKNAMES = DEMO_NAMES;

// ---------------- 1차 진단 ----------------
export const ROUND1: DemoItem[] = [
  // 개념 이해 (8)
  I("서연", "A는 과거에 런던에서 3년 동안 살았다는 뜻이고, B는 과거부터 지금까지 3년 동안 런던에 살고 있다는 뜻이다.", 3, "understood", "high", "mmm", ["과거부터 지금까지 3년 동안 런던에 살고 있다"], "A는 과거의 기간, B는 '과거부터 지금까지' 이어지는 거주로 구분해 세 기준을 모두 충족합니다."),
  I("민준", "A는 지금은 런던에 안 살고 B는 지금도 런던에 살고있음", 3, "understood", "high", "mmm", ["A는 지금은 런던에 안 살고", "B는 지금도 런던에 살고있음"], "짧지만 A는 현재와 분리, B는 현재까지 지속이라는 핵심 차이를 정확히 진술했습니다."),
  I("지우", "A: past, finished. B: started in the past and still living there now.", 3, "understood", "high", "mmm", ["started in the past and still living there now"], "영어로 A는 끝난 과거, B는 지금까지 이어짐을 설명했습니다. 답변 언어는 판단에 영향을 주지 않습니다."),
  I("하준", "B는 3년 전부터 살기 시작해서 지금도 살고 있는거고 A는 옛날에 3년 살았던 거. 지금은 다른데 살 수도 있음", 2, "understood", "high", "mmm", ["B는 3년 전부터 살기 시작해서 지금도 살고 있는거고", "지금은 다른데 살 수도 있음"], "B의 시작 시점과 현재 지속, A의 현재와의 분리를 모두 설명했습니다."),
  I("예린", "A is just past. B is past to now, so he lives London now.", 3, "understood", "medium", "mmm", ["B is past to now, so he lives London now"], "영어 표현은 서툴지만 B가 '과거부터 지금까지'임을 설명했습니다. 문법 오류는 개념 판단에 반영하지 않았습니다."),
  I("도윤", "둘 다 3년이지만 A는 끝난 3년이고 B는 지금까지 이어지는 3년이에요", 3, "understood", "high", "mmm", ["A는 끝난 3년이고 B는 지금까지 이어지는 3년이에요"], "같은 기간 표현이라도 '끝난 기간'과 '지금까지 이어지는 기간'의 차이를 정확히 대비했습니다."),
  I("수아", "A는 과거에만 산거고 B는 현재까지 영향이 있음 → 지금도 런던에 있음", 2, "understood", "medium", "mmm", ["B는 현재까지 영향이 있음 → 지금도 런던에 있음"], "현재와의 연결을 근거로 차이를 설명했습니다."),
  I("시우", "B는 아직 런던에 사는 중이라는 의미가 있고, A는 이미 떠났다는 느낌", 2, "understood", "medium", "mmm", ["B는 아직 런던에 사는 중이라는 의미가 있고", "A는 이미 떠났다는 느낌"], "B의 현재 지속과 A의 종료를 모두 언급했습니다."),
  // 부분 이해 — 형태만 설명 (6)
  I("지민", "A는 과거형이고 B는 have+p.p. 형태이다.", 3, "partial", "high", "nnn", ["A는 과거형이고 B는 have+p.p. 형태이다"], "두 문장의 문법 형태는 정확히 구분했지만 의미 차이는 언급하지 않았습니다.", ["form_only"], ["p2"]),
  I("현우", "B는 현재완료 시제임. have + 과거분사", 3, "partial", "high", "nnn", ["B는 현재완료 시제임"], "시제 이름과 형태만 제시했고 의미 차이에 대한 설명은 없습니다.", ["form_only"], ["p2"]),
  I("채원", "A는 동사 과거형 lived를 썼고 B는 have lived라는 현재완료를 씀", 2, "partial", "high", "nnn", ["B는 have lived라는 현재완료를 씀"], "형태 구분은 정확하나 과거-현재의 관계는 설명하지 않았습니다.", ["form_only"], ["p2"]),
  I("준서", "현재완료는 계속, 경험, 완료, 결과 용법이 있는데 B는 계속 용법", 3, "partial", "medium", "npp", ["B는 계속 용법"], "'계속 용법'이라는 용어로 답했지만 무엇이 지금까지 계속되는지 문장에 적용해 설명하지 않았습니다. 이해 여부를 개념 확인 질문으로 확인할 필요가 있습니다.", ["form_only"], ["p2"]),
  I("다은", "B에 have가 들어가서 현재완료. A는 그냥 과거", 2, "partial", "medium", "pnn", ["B에 have가 들어가서 현재완료"], "have의 유무로 시제를 구분했으며 의미 차이는 드러나지 않습니다.", ["form_only"], ["p2"]),
  I("건우", "have lived = 현재완료, lived = 과거시제 입니다", 3, "partial", "high", "nnn", ["have lived = 현재완료"], "형태와 시제 명칭만 대응시켰습니다.", ["form_only"], ["p2"]),
  // 부분 이해 — 한쪽만 설명 (1)
  I("유진", "A는 예전에 런던에서 3년 산 경험을 말하는 문장이다", 2, "partial", "medium", "mnn", ["A는 예전에 런던에서 3년 산 경험을 말하는 문장이다"], "A는 적절히 설명했지만 B에 대한 설명과 두 문장의 차이는 없습니다."),
  // 오개념 의심 — 두 문장 의미 동일 (6)
  I("태윤", "두 문장 모두 과거에 런던에서 3년간 살았다는 의미이다.", 3, "misconception", "high", "mxx", ["두 문장 모두 과거에 런던에서 3년간 살았다는 의미이다"], "B도 A와 같은 '과거의 거주'로 해석해 현재까지의 연결이 드러나지 않습니다.", [], ["p1"]),
  I("소윤", "뜻은 똑같은데 B가 좀 더 격식있는 표현", 2, "misconception", "high", "nxx", ["뜻은 똑같은데"], "두 문장의 의미가 같다고 진술했습니다.", [], ["p1"]),
  I("은호", "same meaning. 3 years in London", 3, "misconception", "high", "nxx", ["same meaning"], "두 문장이 같은 의미라고 영어로 진술했습니다.", [], ["p1"]),
  I("하린", "둘 다 런던에 3년 살았다는 거라 차이 없음", 3, "misconception", "high", "pxx", ["차이 없음"], "두 문장의 차이가 없다고 판단했습니다.", [], ["p1"]),
  I("승민", "해석하면 둘다 '나는 런던에 3년 살았다'라서 같은 뜻 같아요", 2, "misconception", "medium", "pxx", ["둘다 '나는 런던에 3년 살았다'라서 같은 뜻 같아요"], "한국어 번역('살았다')이 같다는 이유로 같은 의미라고 보았습니다. 번역 어미에 의존한 판단으로 보입니다.", [], ["p1"]),
  I("나연", "B도 과거에 산 거임. 시제만 다르게 쓴 것", 2, "misconception", "medium", "nxx", ["B도 과거에 산 거임"], "B를 과거의 일로만 해석하고 차이를 시제 표기로 돌렸습니다.", [], ["p1"]),
  // 오개념 의심 — 미래 해석 (2)
  I("재원", "B는 앞으로 런던에서 3년 동안 살 것이라는 뜻이다.", 3, "misconception", "high", "nxx", ["B는 앞으로 런던에서 3년 동안 살 것이라는 뜻이다"], "현재완료를 미래의 계획으로 해석했습니다.", [], ["p3"]),
  I("서진", "A는 과거에 살았고 B는 앞으로 살 예정", 2, "misconception", "high", "mxx", ["B는 앞으로 살 예정"], "A는 맞게 설명했으나 B를 미래 예정으로 해석했습니다.", [], ["p3"]),
  // 오개념 의심 — 더 오래된/완전히 끝난 과거 (3)
  I("우진", "B가 A보다 더 옛날에 살았던 거예요", 2, "misconception", "medium", "nxx", ["B가 A보다 더 옛날에 살았던 거예요"], "현재완료를 '더 먼 과거'로 이해한 것으로 보입니다.", [], ["p4"]),
  I("가은", "B는 런던에 사는 걸 완전히 끝냈다는 뜻이고 A는 그냥 살았다는 뜻", 3, "misconception", "high", "nxx", ["B는 런던에 사는 걸 완전히 끝냈다는 뜻이고"], "현재완료를 '완전히 끝난 일'로 해석해 현재까지의 지속과 반대로 이해했습니다.", [], ["p4"]),
  I("민재", "have lived는 과거의 과거니까 A보다 먼저 일어난 일", 2, "misconception", "medium", "nxx", ["have lived는 과거의 과거니까"], "현재완료를 과거완료처럼 '과거의 과거'로 설명했습니다.", [], ["p4"]),
  // 판단 보류 (4)
  I("예준", "잘 모르겠지만 둘 다 런던에 산 것 같다.", 1, "insufficient", "medium", "nnn", ["잘 모르겠지만"], "스스로 확신이 없다고 밝혔고, 두 문장의 차이에 대한 진술이 없어 판단을 보류합니다.", ["self_reported_uncertainty"]),
  I("지안", "ㅇㅇ", 1, "insufficient", "high", "nnn", [], "판단할 수 있는 내용이 없습니다.", ["too_short"]),
  I("수빈", "둘 다 3년인데 뭐가 다른지 헷갈려요", 1, "insufficient", "medium", "nnn", ["뭐가 다른지 헷갈려요"], "스스로 헷갈린다고 밝혔고 두 문장의 차이에 대한 진술이 없어 판단을 보류합니다.", ["self_reported_uncertainty"]),
  I("동현", "시제 차이", 1, "insufficient", "high", "nnn", [], "'시제 차이'라는 짧은 답만 있어 두 문장의 의미를 어떻게 구분하는지 판단할 수 없습니다.", ["too_short"]),
];

export const ROUND1_SUMMARY = {
  classSummary:
    "응답한 30명 중 8명은 두 문장의 차이를 '지금까지 이어지는가'로 설명했습니다. 가장 큰 패턴은 두 문장의 의미를 같다고 본 경우(6명)와 문법 형태만 설명한 경우(6명)로, 많은 학생이 현재완료의 형태는 알지만 '현재와의 연결'이라는 의미는 아직 설명하지 못하는 것으로 보입니다. 판단 보류 4명은 원문을 직접 확인해 주세요.",
  patterns: [
    { key: "p1", kind: "misconception" as const, label: "두 문장의 의미가 같다고 봄", description: "B(현재완료)도 '과거에 살았다'로 해석해 지금까지 이어지는 의미를 놓치는 것으로 보입니다. 한국어 번역 '살았다'가 같다는 점을 근거로 든 학생도 있습니다." },
    { key: "p2", kind: "gap" as const, label: "형태만 설명, 의미는 빠짐", description: "have+p.p., 과거형 등 형태와 시제 이름은 정확하지만 두 문장이 무엇을 다르게 말하는지는 설명하지 않았습니다. 이해했는지 아직 알 수 없습니다." },
    { key: "p3", kind: "misconception" as const, label: "현재완료를 미래로 해석", description: "'for three years'를 앞으로의 기간으로 읽어 B를 미래 계획으로 해석한 것으로 보입니다." },
    { key: "p4", kind: "misconception" as const, label: "'더 먼 과거' 또는 '완전히 끝남'", description: "현재완료를 과거보다 더 이전의 일, 또는 완전히 끝난 일로 이해해 '지금까지 계속'과 반대로 해석하는 것으로 보입니다." },
  ],
  recommendations: [
    {
      id: "rec1",
      title: "두 개의 타임라인으로 '지금(NOW)'과의 연결 보여주기",
      targetPatternKeys: ["p1", "p4"],
      why: "두 문장을 같은 시간선 위에 그리면, A는 과거에서 닫히고 B는 화살표가 NOW에 닿는다는 차이가 눈에 보입니다. '같은 뜻'과 '더 먼 과거' 오해를 함께 다룰 수 있습니다.",
      minutes: 7,
      steps: [
        "칠판에 시간선을 그리고 오른쪽 끝에 NOW를 표시한다.",
        "A: 과거 구간에 [3년] 막대를 그리고 NOW와 떨어뜨린다.",
        "B: 3년 전에서 시작해 NOW까지 닿는 화살표를 그린다.",
        "학생에게 '지금 이 사람은 어디에 살까?'를 묻고 손가락으로 시간선을 짚게 한다.",
      ],
      examples: ["A. I lived in London for three years. → [2015—2018]   NOW", "B. I have lived in London for three years. → [2023 ———→ NOW]"],
      ccqs: ["A의 사람은 지금 런던에 사나요? (아니요 / 알 수 없음)", "B의 사람은 지금 런던에 사나요? (네)", "B의 3년은 언제 끝나나요? (아직 안 끝남, 지금까지)"],
      status: "suggested" as const,
    },
    {
      id: "rec2",
      title: "형태에서 의미로: 대비쌍 + 개념 확인 질문",
      targetPatternKeys: ["p2"],
      why: "형태를 아는 학생에게는 형태가 '무엇을 말해주는지'를 묻는 질문이 필요합니다. 같은 for 문장의 대비쌍으로 의미를 직접 말하게 합니다.",
      minutes: 5,
      steps: [
        "형태 설명은 맞았다고 먼저 인정한다.",
        "대비쌍을 제시하고 짝과 함께 각 문장의 사람이 '지금' 어디 있는지 그림으로 그리게 한다.",
        "개념 확인 질문으로 학급 전체를 확인한다.",
      ],
      examples: ["I lived in Busan for 3 years. / I've lived in Busan for 3 years.", "I lost my key. / I've lost my key. (지금 열쇠가 있나요?)"],
      ccqs: ["두 문장 모두 for가 있는데 왜 형태가 다를까요?", "I've lost my key. — 이 사람은 지금 집에 들어갈 수 있나요? (아니요)"],
      status: "suggested" as const,
    },
    {
      id: "rec3",
      title: "'for three years'의 시작점 찾기 (미래 해석 바로잡기)",
      targetPatternKeys: ["p3"],
      why: "기간 표현의 시작점이 과거에 있다는 것을 확인하면 미래 해석이 자연스럽게 정리됩니다.",
      minutes: 3,
      steps: ["시간선에 '3년 전'과 'NOW'를 표시한다.", "B의 3년이 어디서 시작하는지 학생이 표시하게 한다.", "미래를 말하려면 어떤 표현이 필요한지(will live) 대비시킨다."],
      examples: ["I have lived here for three years. (과거→지금)", "I will live here for three years. (지금→미래)"],
      ccqs: ["B의 3년은 이미 시작되었나요? (네)", "앞으로의 3년을 말하려면 어떤 형태를 쓸까요? (will)"],
      status: "suggested" as const,
    },
  ],
};

// ---------------- 재평가 ----------------
export const ROUND2: DemoItem[] = [
  I("서연", "A는 예전에 5년 일하고 지금은 그만둔 거. B는 5년 전부터 지금까지 일하는 중. 지금도 일하면 B", 3, "understood", "high", "mmm", ["B는 5년 전부터 지금까지 일하는 중", "지금도 일하면 B"], "현재 상황에 B를 고르고 '5년 전부터 지금까지'로 이유를 설명했습니다."),
  I("민준", "B. A는 지금은 병원에서 안 일하고 B는 지금도 일함", 3, "understood", "high", "mmm", ["A는 지금은 병원에서 안 일하고 B는 지금도 일함"], "B를 고르고 두 문장의 현재 상태 차이를 설명했습니다."),
  I("하준", "B를 써야 해요. has worked는 과거에 시작해서 지금까지 이어지니까요. A는 이미 끝난 5년", 3, "understood", "high", "mmm", ["has worked는 과거에 시작해서 지금까지 이어지니까요", "A는 이미 끝난 5년"], "세 기준을 모두 충족합니다."),
  I("예린", "B, because she still works there now. A is finished.", 3, "understood", "high", "mmm", ["because she still works there now", "A is finished"], "영어로 선택과 이유를 정확히 설명했습니다."),
  I("도윤", "B요. 지금도 일하니까 과거~현재가 이어지는 현재완료", 3, "understood", "high", "mmm", ["지금도 일하니까 과거~현재가 이어지는 현재완료"], "선택과 이유 모두 과거-현재의 연결로 설명했습니다."),
  I("수아", "A는 과거에 끝난 일, B는 지금까지 계속 일하는 중이라서 B", 3, "understood", "high", "mmm", ["B는 지금까지 계속 일하는 중이라서 B"], "두 문장의 차이와 선택 이유가 일관됩니다."),
  I("시우", "지금 일하고 있으면 B. A는 다른 곳으로 옮겼거나 그만둔 느낌", 3, "understood", "high", "mmm", ["지금 일하고 있으면 B", "A는 다른 곳으로 옮겼거나 그만둔 느낌"], "B를 고르고 A의 현재와의 분리를 설명했습니다."),
  I("지민", "A는 과거에만 일했던 것이고 B는 지금도 그 병원에서 일하고 있다는 뜻. 그래서 B", 3, "understood", "high", "mmm", ["B는 지금도 그 병원에서 일하고 있다는 뜻"], "1차에서는 형태만 설명했으나, 이번에는 의미 차이와 선택 이유를 설명했습니다."),
  I("현우", "B. has worked니까 5년 전부터 지금까지 일하고 있음. A는 지금은 아님", 3, "understood", "high", "mmm", ["5년 전부터 지금까지 일하고 있음", "A는 지금은 아님"], "형태와 의미를 연결해 설명했습니다."),
  I("채원", "B입니다. 현재까지 이어지는 상황이라서. A는 과거에 끝남", 2, "understood", "high", "mmm", ["현재까지 이어지는 상황이라서", "A는 과거에 끝남"], "선택과 이유가 기준에 부합합니다."),
  I("준서", "B는 현재완료 계속 용법이고 A는 과거시제", 2, "partial", "medium", "npn", ["B는 현재완료 계속 용법이고"], "여전히 용법 이름으로 답했고, 무엇이 계속되는지와 문장 선택은 쓰지 않았습니다.", ["form_only"]),
  I("다은", "B", 2, "partial", "medium", "nnp", [], "알맞은 문장을 골랐지만 이유와 의미 차이는 쓰지 않았습니다.", ["too_short"], ["p5"]),
  I("건우", "A: 예전 직장, B: 지금 직장. 그래서 B", 3, "understood", "medium", "mmm", ["A: 예전 직장, B: 지금 직장"], "짧지만 두 문장의 현재와의 관계를 정확히 대비했습니다."),
  I("유진", "A는 5년 일하고 그만둔 것, B는 5년째 계속 일하는 중이다. 지금도 일하면 B", 3, "understood", "high", "mmm", ["B는 5년째 계속 일하는 중이다"], "두 문장을 모두 설명하고 선택 이유를 제시했습니다."),
  I("태윤", "B는 지금도 병원에서 일하는 거고 A는 과거에만 일한 거라 B를 고름", 2, "understood", "high", "mmm", ["B는 지금도 병원에서 일하는 거고"], "1차의 '같은 의미' 응답과 달리 현재와의 연결을 설명했습니다."),
  I("소윤", "B. 지금까지 계속 일하는 중이니까", 2, "understood", "medium", "nmm", ["지금까지 계속 일하는 중이니까"], "A에 대한 설명은 없지만 선택과 이유가 핵심 기준에 부합합니다."),
  I("은호", "둘 다 5년 일했다는 같은 뜻이라 아무거나 써도 됨", 3, "misconception", "high", "nxx", ["둘 다 5년 일했다는 같은 뜻이라"], "여전히 두 문장의 의미가 같다고 진술했습니다. 1차와 같은 패턴입니다.", [], ["p1"]),
  I("하린", "뜻은 같은데 B가 더 정확한 문법", 2, "misconception", "high", "nxx", ["뜻은 같은데"], "의미가 같다고 보고 차이를 문법의 정확성으로 돌렸습니다.", [], ["p1"]),
  I("승민", "B요 지금 일하니까", 2, "partial", "medium", "nnp", ["B요 지금 일하니까"], "선택은 맞고 '지금 일하니까'라는 이유도 있지만 두 문장의 의미 차이는 설명하지 않았습니다.", [], ["p5"]),
  I("나연", "A is past only. B is from past until now. So B.", 3, "understood", "high", "mmm", ["B is from past until now"], "두 문장의 차이와 선택을 정확히 설명했습니다."),
  I("재원", "B는 앞으로가 아니라 5년 전부터 지금까지 일한 거. 지금도 일하면 B", 3, "understood", "high", "mmm", ["5년 전부터 지금까지 일한 거"], "1차의 미래 해석을 스스로 정정하고 과거-현재 연결로 설명했습니다."),
  I("서진", "B. 앞으로도 계속 일할 거니까", 2, "partial", "low", "npp", ["앞으로도 계속 일할 거니까"], "B를 골랐지만 이유를 미래로 설명해 현재까지의 연결이 분명하지 않습니다. 오개념인지 판단하려면 확인이 필요합니다.", [], []),
  I("우진", "A는 끝난 과거고 B는 지금까지 이어지는 거라 B", 3, "understood", "high", "mmm", ["B는 지금까지 이어지는 거라 B"], "1차의 '더 먼 과거' 응답과 달리 현재까지의 연결로 설명했습니다."),
  I("가은", "A가 맞아요. B는 일을 완전히 끝냈다는 뜻이라서 지금 일하는 거랑 안 맞음", 3, "misconception", "high", "xxx", ["B는 일을 완전히 끝냈다는 뜻이라서"], "현재완료를 '완전히 끝남'으로 이해해 A를 골랐습니다. 1차와 같은 오개념이 남아 있는 것으로 보입니다.", [], []),
  I("민재", "B. 과거에 시작해서 아직 일하고 있으니까 현재완료", 3, "understood", "high", "mmm", ["과거에 시작해서 아직 일하고 있으니까"], "과거-현재의 연결로 선택을 설명했습니다."),
  I("예준", "B가 지금도 일하는거 같아요..?", 1, "partial", "low", "nmn", ["B가 지금도 일하는거 같아요"], "확신은 없지만 B가 현재 지속을 나타낸다는 방향으로 답했습니다. 1차 '판단 보류'에서 이해의 신호가 보이기 시작했습니다.", ["self_reported_uncertainty"], ["p5"]),
  I("지안", "몰라요", 1, "insufficient", "high", "nnn", [], "판단할 수 있는 내용이 없습니다.", ["too_short"]),
  I("수빈", "A는 예전에 거기서 일했었다는 뜻이고 B는 지금도 거기서 일한다는 뜻. 그래서 B", 2, "understood", "high", "mmm", ["B는 지금도 거기서 일한다는 뜻"], "두 문장을 대비하고 선택 이유를 설명했습니다."),
  I("동현", "b", 1, "insufficient", "medium", "nnn", [], "한 글자 답변으로 이유가 없어 판단을 보류합니다.", ["too_short"]),
];

export const ROUND2_SUMMARY = {
  classSummary:
    "재평가에 응답한 29명 중 19명이 지금도 일하는 상황에 B를 고르고 그 이유를 '지금까지 이어짐'으로 설명했습니다. '두 문장의 의미가 같다'는 생각은 2명에게 여전히 남아 있고, 선택은 맞지만 이유 설명이 부족한 학생이 3명 있습니다. 이 결과는 가상 데이터이며 실제 학습 효과를 의미하지 않습니다.",
  patterns: [
    { key: "p1", kind: "misconception" as const, label: "두 문장의 의미가 같다고 봄", description: "1차 진단과 같은 패턴입니다. 의미가 같고 문법만 다르다고 보는 학생이 남아 있습니다.", priorKey: "p1" },
    { key: "p5", kind: "gap" as const, label: "선택은 맞지만 이유 설명 부족", description: "B를 골랐지만 두 문장의 의미 차이나 선택 이유를 충분히 쓰지 않아, 이해했는지 추가 확인이 필요합니다.", priorKey: null },
  ],
  recommendations: [
    {
      id: "rec1",
      title: "남은 2명을 위한 상황 카드 짝 활동",
      targetPatternKeys: ["p1"],
      why: "둘 중 하나만 자연스러운 상황을 직접 판단해 보면 '같은 뜻'이라는 생각을 스스로 점검할 수 있습니다. 개별 지도는 수업 후 짧게 진행합니다.",
      minutes: 5,
      steps: ["'지금 안경을 찾는 중' / '어제 파티 이야기' 상황 카드를 준비한다.", "Have you seen my glasses? / Did you see my glasses? 중 각 상황에 맞는 문장을 고르게 한다.", "고른 이유를 '지금'이라는 단어를 넣어 말하게 한다."],
      examples: ["(지금 찾는 중) Have you seen my glasses?", "(어제 파티 이야기) Did you see my glasses at the party?"],
      ccqs: ["지금 안경을 찾고 있는 사람에게 자연스러운 질문은? (Have you seen ~?)"],
      status: "suggested" as const,
    },
    {
      id: "rec2",
      title: "이유 말하기 문장틀 제공",
      targetPatternKeys: ["p5"],
      why: "선택은 맞지만 이유를 쓰지 않는 학생에게는 '지금도 ~이므로 ~를 쓴다' 같은 문장틀이 설명을 끌어낼 수 있습니다.",
      minutes: 3,
      steps: ["문장틀을 판서한다: '지금도 ___이므로, 과거부터 지금까지를 나타내는 ___를 쓴다.'", "짝에게 문장틀로 말해 보게 한다."],
      examples: ["지금도 그 병원에서 일하므로, 과거부터 지금까지를 나타내는 has worked를 쓴다."],
      ccqs: [],
      status: "suggested" as const,
    },
  ],
};

export const DEMO_LESSON_META = {
  title: "[데모] 현재완료와 단순과거의 의미 차이",
  subject: "영어",
  gradeLabel: "고등학교 1학년 · 30명 (가상)",
};

// ---------------- 데모 시나리오 ----------------
export interface DemoPattern {
  key: string;
  kind: "misconception" | "gap";
  label: string;
  description: string;
  priorKey?: string | null;
}
export interface DemoRecommendation {
  id: string;
  title: string;
  targetPatternKeys: string[];
  why: string;
  minutes: number;
  steps: string[];
  examples: string[];
  ccqs: string[];
  status: "suggested";
}
export interface DemoSummary {
  classSummary: string;
  patterns: DemoPattern[];
  recommendations: DemoRecommendation[];
}
export interface DemoScenario {
  /** 질문 라이브러리(src/lib/templates.ts)의 템플릿 id — 질문·평가 기준·재평가 문항은 템플릿에서 가져온다 */
  templateId: string;
  title: string;
  gradeLabel: string;
  /** 데모 선택 화면에 보일 한 줄 설명 */
  blurb: string;
  round1: DemoItem[];
  round1Summary: DemoSummary;
  /** 재평가 초안에 붙는 설명 */
  reassessNote: string;
  round2: DemoItem[];
  round2Summary: DemoSummary;
}

export const PRESENT_PERFECT_SCENARIO: DemoScenario = {
  templateId: "present-perfect",
  title: DEMO_LESSON_META.title,
  gradeLabel: DEMO_LESSON_META.gradeLabel,
  blurb: "두 문장이 '같은 뜻'이라고 보는 학생, 형태만 말하는 학생이 섞인 교실",
  round1: ROUND1,
  round1Summary: ROUND1_SUMMARY,
  reassessNote: "같은 학습 목표를 '병원 근무'라는 새 맥락에서, 설명과 적용(문장 고르기)으로 확인합니다.",
  round2: ROUND2,
  round2Summary: ROUND2_SUMMARY,
};
