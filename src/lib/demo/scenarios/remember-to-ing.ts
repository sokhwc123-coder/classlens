// 데모용 가상 데이터 (실제 학생 아님). remember to-V vs remember V-ing — 고1
// - 학생 답변: 개발팀이 to부정사/동명사 목적어 수업에서 흔히 보고되는 오개념 유형을 참고해 작성한 가상 응답
// - 분석 결과: 개발팀이 사전에 작성한 '예시 분석'이며 실제 AI 출력이 아니다 (화면에 명시).
// - 1차 → 재평가 변화는 시연을 위해 설계된 가상 시나리오이며 실제 학습 효과의 근거가 아니다.
import { I, type DemoScenario } from "../data";

export const REMEMBER_SCENARIO: DemoScenario = {
  templateId: "remember-to-ing",
  title: "[데모] remember to-V와 remember V-ing의 의미 차이",
  gradeLabel: "고등학교 1학년 · 30명 (가상)",
  blurb: "to와 -ing의 시간 순서를 반대로 아는 학생, 형태 이름만 말하는 학생이 섞인 교실",

  // ---------------- 1차 진단 ----------------
  round1: [
    // 개념 이해 (8)
    I("서연", "A는 문을 잠가야 한다는 걸 기억하고 나서 잠근 거고, B는 문을 이미 잠갔고 그걸 지금 기억하는 거예요. 그래서 A는 기억이 먼저, B는 잠근 게 먼저", 3, "understood", "high", "mmm", ["A는 문을 잠가야 한다는 걸 기억하고 나서 잠근 거고", "B는 문을 이미 잠갔고 그걸 지금 기억하는 거예요", "A는 기억이 먼저, B는 잠근 게 먼저"], "A는 해야 할 일을 기억한 뒤 잠근 것, B는 이미 잠근 일을 지금 기억하는 것으로 설명하고 두 순서를 직접 비교해 세 기준을 모두 충족합니다."),
    I("지우", "A: I didn't forget, so I locked the door after remembering. B: I locked it before, and now I have the memory of it.", 3, "understood", "high", "mmm", ["I locked the door after remembering", "I locked it before, and now I have the memory of it"], "영어로 A는 기억한 뒤 잠근 것, B는 먼저 잠그고 나중에 기억하는 것으로 설명했습니다. 답변 언어는 판단에 영향을 주지 않습니다."),
    I("하준", "A는 '문 잠그는 거 잊지 않고 잠갔다'고 B는 '문 잠근 게 기억난다'. A는 잠그는 게 나중, B는 잠그는 게 먼저", 3, "understood", "high", "mmm", ["문 잠그는 거 잊지 않고 잠갔다", "문 잠근 게 기억난다", "A는 잠그는 게 나중, B는 잠그는 게 먼저"], "두 문장을 순서가 드러나는 우리말로 옮기고, 기억하는 시점과 잠그는 행동의 순서를 비교했습니다."),
    I("예린", "A is remember first and then lock. B is lock first, remember later. to = 할 일, ing = 한 일", 2, "understood", "medium", "mmm", ["A is remember first and then lock", "B is lock first, remember later", "to = 할 일, ing = 한 일"], "영어 표현은 짧지만 A는 기억→잠금, B는 잠금→기억의 순서를 정확히 제시하고 to와 -ing의 차이로 정리했습니다."),
    I("채원", "A는 나가기 전에 아 문 잠가야지 하고 생각나서 잠근 것. B는 잠갔던 장면이 머릿속에 있음 ㅇㅇ 잠그기→기억", 2, "understood", "medium", "mmm", ["나가기 전에 아 문 잠가야지 하고 생각나서 잠근 것", "잠갔던 장면이 머릿속에 있음", "잠그기→기억"], "구체적인 상황으로 A의 '생각남→잠금'과 B의 '잠금→기억'을 설명했습니다."),
    I("태윤", "to부정사는 아직 안 한 일, 동명사는 이미 한 일이라서 A는 기억했을 때 아직 문을 안 잠근 상태였고 그 다음에 잠갔음. B는 잠근 건 과거고 기억하는 건 지금.", 3, "understood", "high", "mmm", ["A는 기억했을 때 아직 문을 안 잠근 상태였고 그 다음에 잠갔음", "B는 잠근 건 과거고 기억하는 건 지금"], "to부정사와 동명사의 일반적인 차이를 두 문장에 적용해, 기억하는 시점과 잠그는 시점의 관계를 정확히 설명했습니다."),
    I("수빈", "A = 잊지 않고 문을 잠갔다 (기억 → 잠금). B = 문을 잠갔던 게 기억난다 (잠금 → 기억). 순서가 반대임", 3, "understood", "high", "mmm", ["A = 잊지 않고 문을 잠갔다 (기억 → 잠금)", "B = 문을 잠갔던 게 기억난다 (잠금 → 기억)", "순서가 반대임"], "두 문장의 의미와 순서를 화살표로 대비해 세 기준을 모두 충족합니다."),
    I("하린", "B는 아까 문 잠근 거 확실히 기억난다는 말이고 A는 문 잠그는 걸 까먹지 않고 했다는 말. 그러니까 A에서 잠근 건 기억한 다음이고 B에선 잠근 게 기억보다 먼저", 2, "understood", "high", "mmm", ["A는 문 잠그는 걸 까먹지 않고 했다는 말", "B는 아까 문 잠근 거 확실히 기억난다는 말이고", "A에서 잠근 건 기억한 다음이고 B에선 잠근 게 기억보다 먼저"], "A는 잊지 않고 한 일, B는 이미 한 일의 기억으로 설명하고 순서까지 비교했습니다."),

    // 부분 이해 — 형태만 설명 (4)
    I("지민", "A는 remember 뒤에 to부정사, B는 remember 뒤에 동명사가 왔다.", 3, "partial", "high", "nnn", ["A는 remember 뒤에 to부정사, B는 remember 뒤에 동명사가 왔다"], "remember 뒤의 형태는 정확히 구분했지만, 두 문장의 의미나 잠그는 일이 일어난 순서는 설명하지 않았습니다.", ["form_only"], ["p3"]),
    I("현우", "remember는 to부정사, 동명사 둘 다 목적어로 쓸 수 있는데 뜻이 달라지는 동사임", 3, "partial", "medium", "nnp", ["뜻이 달라지는 동사임"], "목적어 형태에 따라 뜻이 달라진다는 점은 알고 있지만, 어떻게 달라지는지를 두 문장에 적용해 설명하지 않았습니다. 개념 확인 질문으로 확인할 필요가 있습니다.", ["form_only"], ["p3"]),
    I("준서", "A: remember + to V, B: remember + V-ing. 목적어 형태가 다름", 2, "partial", "high", "nnn", ["A: remember + to V, B: remember + V-ing", "목적어 형태가 다름"], "두 문장의 형태 차이만 제시했고 의미 차이는 드러나지 않습니다.", ["form_only"], ["p3"]),
    I("건우", "A는 to lock이라서 to부정사 명사적 용법(목적어), B는 locking 동명사", 3, "partial", "high", "nnn", ["to부정사 명사적 용법(목적어)", "B는 locking 동명사"], "문법 용어로 형태를 정확히 분석했지만, 그 형태가 시간 순서에 대해 무엇을 말해 주는지는 쓰지 않았습니다.", ["form_only"], ["p3"]),

    // 부분 이해 — '기억하다' 번역만 (3)
    I("다은", "A는 문 잠그는 것을 기억했다, B는 문 잠그는 것을 기억한다", 2, "partial", "medium", "nnn", ["A는 문 잠그는 것을 기억했다, B는 문 잠그는 것을 기억한다"], "두 문장을 모두 '~하는 것을 기억하다'로 옮겨, 문을 잠근 일이 기억보다 먼저인지 나중인지가 드러나지 않습니다.", [], ["p4"]),
    I("유진", "A는 문 잠그는 걸 기억했다(과거), B는 문 잠근 걸 기억한다(현재). remembered랑 remember 시제가 달라서 의미가 다름", 3, "partial", "medium", "npn", ["B는 문 잠근 걸 기억한다(현재)", "remembered랑 remember 시제가 달라서 의미가 다름"], "B는 '잠근 걸'로 이미 한 일을 기억한다는 방향으로 옮겼지만, 차이를 remember의 시제(과거/현재)로만 설명해 to-V와 V-ing가 나타내는 순서는 다루지 않았습니다.", [], ["p4"]),
    I("나연", "둘 다 '기억하다'라는 뜻인데 A는 잠그기로 한 걸 기억, B는 잠그는 걸 기억", 2, "partial", "medium", "pnn", ["A는 잠그기로 한 걸 기억", "B는 잠그는 걸 기억"], "A를 '잠그기로 한 것'으로 옮겨 앞으로 할 일이라는 방향은 보였지만, B가 이미 한 일인지와 두 문장의 순서 차이는 드러나지 않습니다.", [], ["p4"]),

    // 부분 이해 — B만 설명 (1)
    I("재원", "B는 문을 잠갔던 기억이 있다는 뜻. 이미 잠근 거", 2, "partial", "medium", "nmn", ["B는 문을 잠갔던 기억이 있다는 뜻", "이미 잠근 거"], "B는 이미 한 일을 기억한다고 정확히 설명했지만, A에 대한 설명과 두 문장의 순서 비교는 없습니다."),

    // 오개념 의심 — 시간 순서를 반대로 이해 (6)
    I("도윤", "A는 문을 잠갔던 걸 기억했다는 거고 B는 앞으로 문을 잠가야 한다는 걸 기억하는 거", 3, "misconception", "high", "xxx", ["A는 문을 잠갔던 걸 기억했다는 거고", "B는 앞으로 문을 잠가야 한다는 걸 기억하는 거"], "A를 이미 잠근 일을 기억한 것으로, B를 앞으로 할 일로 설명해 두 형태의 시간 관계를 반대로 이해했습니다.", [], ["p1"]),
    I("수아", "A는 remembered가 과거라서 잠그는 것도 과거, 이미 잠근 걸 기억한 것. B는 locking이 진행형이라 지금 잠그는 중인 걸 기억", 2, "misconception", "high", "xxn", ["이미 잠근 걸 기억한 것", "locking이 진행형이라 지금 잠그는 중인 걸 기억"], "본동사 remembered의 과거 시제를 근거로 A를 이미 잠근 일로 해석했고, B의 -ing를 진행형으로 보아 '지금 잠그는 중'으로 설명했습니다. 동명사와 진행형을 구분하는 확인이 필요합니다.", [], ["p1"]),
    I("서진", "A: 문 잠근 거 기억났다 / B: 문 잠그는 거 기억해(해야 함)", 2, "misconception", "medium", "xxn", ["A: 문 잠근 거 기억났다", "B: 문 잠그는 거 기억해(해야 함)"], "A를 이미 잠근 일의 기억으로, B를 앞으로 해야 할 일로 해석해 두 문장의 의미를 반대로 옮겼습니다.", [], ["p1"]),
    I("우진", "B는 문을 잠그는 걸 기억하고 있다 = 아직 안 잠갔으니까 잠가야 함. A는 잠갔던 거 기억함", 2, "misconception", "medium", "xxn", ["아직 안 잠갔으니까 잠가야 함", "A는 잠갔던 거 기억함"], "B를 아직 하지 않은 일로, A를 이미 한 일로 설명해 to-V와 V-ing의 시간 관계를 반대로 이해한 것으로 보입니다.", [], ["p1"]),
    I("은호", "A: I remembered that I locked the door. B: I remember that I will lock the door.", 3, "misconception", "high", "xxn", ["I remembered that I locked the door", "I remember that I will lock the door"], "영어로 바꿔 쓴 문장에서 A는 이미 잠근 일(that I locked), B는 앞으로 할 일(that I will lock)로 표현해 의미를 반대로 이해했습니다.", [], ["p1"]),
    I("민재", "-ing가 진행이니까 B는 잠그는 동안 기억하는 거고 A는 잠그고 나서 기억난 거임. 순서가 A는 잠금→기억", 2, "misconception", "medium", "xxx", ["A는 잠그고 나서 기억난 거임", "A는 잠금→기억", "B는 잠그는 동안 기억하는 거고"], "A의 순서를 '잠금→기억'으로 반대로 제시했고, B의 -ing를 진행의 의미로 보아 잠그는 동안 기억하는 것으로 해석했습니다.", [], ["p1"]),

    // 오개념 의심 — 두 문장의 의미가 같다고 봄 (4)
    I("소윤", "둘 다 문 잠근 걸 기억한다는 뜻이고 to를 쓰든 ing를 쓰든 똑같음", 3, "misconception", "high", "xmx", ["둘 다 문 잠근 걸 기억한다는 뜻이고", "to를 쓰든 ing를 쓰든 똑같음"], "B의 의미는 맞게 옮겼지만 A도 같은 뜻이라고 보아, to와 -ing에 따른 차이가 없다고 진술했습니다.", [], ["p2"]),
    I("승민", "remember 다음에 to랑 ing 둘 다 쓸 수 있어서 뜻은 같은 것 같아요. 시제만 다름", 2, "misconception", "medium", "nnx", ["뜻은 같은 것 같아요", "시제만 다름"], "두 형태가 모두 가능하다는 점을 근거로 뜻이 같다고 보았고, 차이를 remember의 시제로만 돌렸습니다.", [], ["p2"]),
    I("가은", "same meaning. both are about remembering the door", 3, "misconception", "high", "nnx", ["same meaning"], "두 문장이 같은 의미라고 영어로 진술했습니다.", [], ["p2"]),
    I("시우", "like처럼 to나 ing 둘 다 되는 동사라서 의미 차이 없음 (like to swim = like swimming)", 3, "misconception", "high", "nnx", ["의미 차이 없음", "like to swim = like swimming"], "to와 -ing의 의미 차이가 거의 없는 like의 경우를 remember에도 적용해 두 문장에 차이가 없다고 진술했습니다.", [], ["p2"]),

    // 판단 보류 (4)
    I("예준", "잘 모르겠는데 둘이 시간이 다른 것 같아요", 1, "insufficient", "medium", "nnn", ["잘 모르겠는데", "둘이 시간이 다른 것 같아요"], "시간이 다르다는 방향은 언급했지만 어떻게 다른지에 대한 진술이 없고, 스스로 확신이 없다고 밝혀 판단을 보류합니다.", ["self_reported_uncertainty"]),
    I("지안", "to는 미래?", 1, "insufficient", "high", "nnn", [], "to와 미래를 연결하려는 시도는 보이지만 두 문장에 적용한 설명이 없어 판단하기에 내용이 부족합니다.", ["too_short"]),
    I("동현", "문 잠그는 거", 1, "insufficient", "high", "nnn", [], "두 문장의 차이에 대한 진술이 없어 판단할 수 있는 내용이 부족합니다.", ["too_short"]),
    I("민준", "헷갈려요.. to랑 ing 중에 뭐가 먼저 일어난 건지 모르겠어요", 1, "insufficient", "medium", "nnn", ["뭐가 먼저 일어난 건지 모르겠어요"], "행동의 순서가 핵심이라는 점은 인식했지만 스스로 모르겠다고 밝혔고, 두 문장에 대한 설명이 없어 판단을 보류합니다.", ["self_reported_uncertainty"]),
  ],

  round1Summary: {
    classSummary:
      "응답한 30명 중 8명은 문을 잠그는 일이 기억보다 나중인지(A) 먼저인지(B)로 두 문장의 차이를 설명했습니다. 가장 큰 패턴은 두 문장의 시간 순서를 반대로 이해(6명)와 두 문장의 의미가 같다고 봄(4명)이며, to부정사·동명사 형태만 설명(4명)과 '기억하다' 번역만 하고 시간 순서는 빠짐(3명)인 학생도 있어 형태는 알지만 '기억과 행동의 순서'는 아직 설명하지 못하는 학생이 많은 것으로 보입니다. 판단 보류 4명은 원문을 직접 확인해 주세요.",
    patterns: [
      { key: "p1", kind: "misconception" as const, label: "두 문장의 시간 순서를 반대로 이해", description: "A(remember to-V)를 이미 한 일의 기억으로, B(remember V-ing)를 앞으로 할 일 또는 지금 진행 중인 일로 해석합니다. 본동사 remembered의 과거 시제를 근거로 들거나, 동명사 -ing를 진행형으로 읽은 학생도 있습니다." },
      { key: "p2", kind: "misconception" as const, label: "두 문장의 의미가 같다고 봄", description: "remember 뒤에 to와 -ing가 모두 올 수 있다는 점에서 뜻도 같다고 판단합니다. like, start처럼 의미 차이가 거의 없는 동사의 경우를 일반화한 것으로 보입니다." },
      { key: "p3", kind: "gap" as const, label: "to부정사·동명사 형태만 설명", description: "to부정사·동명사, 명사적 용법 등 형태와 용어는 정확하지만, 각 형태가 기억하는 시점과 행동의 순서에 대해 무엇을 말해 주는지는 쓰지 않아 이해 여부를 아직 알 수 없습니다." },
      { key: "p4", kind: "gap" as const, label: "'기억하다' 번역만 하고 시간 순서는 빠짐", description: "두 문장을 '~하는 것을 기억하다'로 비슷하게 옮기거나 차이를 remembered/remember의 시제로만 설명해, 잠그는 일이 기억보다 먼저인지 나중인지가 드러나지 않습니다." },
    ],
    recommendations: [
      {
        id: "rec1",
        title: "시간선 두 줄: '기억 → 행동' vs '행동 → 기억'",
        targetPatternKeys: ["p1", "p2"],
        why: "같은 시간선 위에 '기억하는 순간'과 '문을 잠그는 순간'을 찍으면, to-V는 행동이 기억 뒤에, V-ing는 행동이 기억 앞에 온다는 차이가 눈에 보입니다. 순서를 반대로 아는 학생과 '같은 뜻'이라고 보는 학생을 함께 다룰 수 있습니다.",
        minutes: 6,
        steps: [
          "칠판에 시간선을 두 줄 그리고 각 줄에 [기억](기억하는 순간)과 [행동](문을 잠그는 순간)을 붙일 자리를 만든다.",
          "A를 읽고 학생에게 [기억]과 [행동] 중 무엇이 먼저인지 시간선에 붙이게 한다 ([기억] → [행동]).",
          "B를 같은 방법으로 붙이게 한다 ([행동] → [기억]).",
          "'to = 기억한 뒤에 할 일, -ing = 기억하기 전에 이미 한 일'을 판서하고, 짝에게 한 문장으로 설명하게 한다.",
        ],
        examples: [
          "I remembered to lock the door. → [기억] 기억함 → [행동] 잠금 (잊지 않고 잠갔다)",
          "I remember locking the door. → [행동] 잠금 → [기억] 지금 기억남 (잠근 것이 기억난다)",
          "Remember to buy some milk on your way home. / I remember buying milk, but I can't find it.",
        ],
        ccqs: [
          "A에서 문을 잠근 건 기억하기 전인가요, 후인가요? (후)",
          "B에서 문을 잠그는 일은 이미 일어났나요? (네)",
          "Remember to buy some milk. — 지금 우유를 샀나요? (아니요, 아직 안 샀음)",
        ],
        status: "suggested" as const,
      },
      {
        id: "rec2",
        title: "형태에서 의미로: 대비쌍으로 '이미 했나?' 판단하기",
        targetPatternKeys: ["p3"],
        why: "형태와 용어를 아는 학생에게는 그 형태가 '무엇을 뜻하는지'를 말하게 하는 질문이 필요합니다. 같은 동사의 대비쌍에서 행동이 이미 일어났는지를 판단하게 합니다.",
        minutes: 5,
        steps: [
          "형태 분석은 맞았다고 먼저 인정한다.",
          "대비쌍을 제시하고 각 문장에서 행동이 '이미 일어났는지'를 O/X로 표시하게 한다.",
          "O/X 결과를 to와 -ing에 연결해 규칙을 학생이 직접 말하게 한다.",
        ],
        examples: [
          "Please remember to bring your textbook tomorrow. (X — 아직 안 가져옴)",
          "I remember bringing my textbook, but now I can't find it. (O — 이미 가져왔음)",
          "I forgot to send the email. (X — 보내지 않음) / I forgot sending the email, so I sent it again. (O — 이미 보냈음)",
        ],
        ccqs: [
          "Please remember to bring your textbook. — 교과서는 지금 가방에 있나요? (아니요, 내일 가져올 것)",
          "I remember bringing my textbook. — 교과서를 가져온 일은 기억하는 순간보다 먼저인가요? (네)",
        ],
        status: "suggested" as const,
      },
      {
        id: "rec3",
        title: "순서가 드러나는 우리말로 옮기기",
        targetPatternKeys: ["p4"],
        why: "'~하는 것을 기억하다'라는 번역은 두 문장의 차이를 지웁니다. '잊지 않고 ~했다'와 '~한 것이 기억난다'로 옮기면 행동의 순서가 번역에 드러납니다.",
        minutes: 4,
        steps: [
          "다은·유진처럼 두 문장을 '기억하다'로 옮긴 번역을 익명으로 보여 주고, 무엇이 먼저 일어났는지 알 수 있는지 묻는다.",
          "'remember to-V = 잊지 않고 ~하다', 'remember V-ing = ~한 것을 기억하다'를 판서한다.",
          "새 문장 두 개를 같은 틀로 옮기게 하고, 번역만 보고 순서를 말해 보게 한다.",
        ],
        examples: [
          "I remembered to turn off the lights. = 잊지 않고 불을 껐다.",
          "I remember turning off the lights. = 불을 끈 것이 기억난다.",
        ],
        ccqs: [
          "'잊지 않고 불을 껐다'에서 불을 끈 건 기억한 뒤인가요? (네)",
          "'불을 끈 것이 기억난다'에서 불은 언제 껐나요? (기억하기 전, 이미)",
        ],
        status: "suggested" as const,
      },
    ],
  },

  reassessNote: "같은 학습 목표를 forget이라는 새 동사와 '할머니께 전화하기' 맥락에서, 시점 비교와 remember와의 공통 원리 설명으로 확인합니다.",

  // ---------------- 재평가 (민재 결석, 29명) ----------------
  round2: [
    I("서연", "① A는 할머니께 아직 전화 안 한 거고 앞으로 하라는 거, B는 90번째 생신 때 이미 전화했고 그걸 계속 기억하겠다는 거. ② remember처럼 to는 앞으로 할 일, -ing는 이미 한 일", 3, "understood", "high", "mmm", ["A는 할머니께 아직 전화 안 한 거고 앞으로 하라는 거", "B는 90번째 생신 때 이미 전화했고", "remember처럼 to는 앞으로 할 일, -ing는 이미 한 일"], "세 기준을 모두 충족합니다."),
    I("지우", "① A: the call hasn't happened yet. B: the call already happened on her 90th birthday. ② Same as remember: to = future action, -ing = past action.", 3, "understood", "high", "mmm", ["the call hasn't happened yet", "the call already happened on her 90th birthday", "Same as remember: to = future action, -ing = past action"], "영어로 두 전화의 시점과 remember와의 공통점을 정확히 설명했습니다."),
    I("하준", "① A는 전화가 미래(아직 안 함), B는 전화가 과거(이미 함) ② remember랑 똑같이 to는 잊지 말고 할 일, ing는 한 일을 기억하거나 잊는 거", 3, "understood", "high", "mmm", ["A는 전화가 미래(아직 안 함)", "B는 전화가 과거(이미 함)", "to는 잊지 말고 할 일, ing는 한 일을 기억하거나 잊는 거"], "세 기준을 모두 충족합니다."),
    I("예린", "① A: call later, not yet. B: I called before, on her birthday. ② to = 할 일, ing = 한 일. remember랑 same", 3, "understood", "high", "mmm", ["A: call later, not yet", "B: I called before, on her birthday", "to = 할 일, ing = 한 일. remember랑 same"], "1차와 같은 방식으로 to와 -ing를 구분하고 forget에도 적용했습니다."),
    I("태윤", "① A의 전화는 잊지 말고 앞으로 해야 할 일이고 B의 전화는 생신 때 이미 한 일. ② remember와 마찬가지로 to부정사는 아직 안 한 일, 동명사는 이미 한 일을 나타냄", 3, "understood", "high", "mmm", ["A의 전화는 잊지 말고 앞으로 해야 할 일이고", "B의 전화는 생신 때 이미 한 일", "remember와 마찬가지로 to부정사는 아직 안 한 일, 동명사는 이미 한 일을 나타냄"], "세 기준을 모두 충족합니다."),
    I("수빈", "① A = 전화 아직 X (앞으로) / B = 전화 이미 O (생신 때) ② remember도 forget도 to → 할 일, ing → 한 일", 3, "understood", "high", "mmm", ["A = 전화 아직 X (앞으로)", "B = 전화 이미 O (생신 때)", "remember도 forget도 to → 할 일, ing → 한 일"], "기호로 간결하게 두 시점과 공통 원리를 정리했습니다."),
    I("하린", "① A는 아직 안 한 전화를 까먹지 말라는 거고 B는 생신 때 했던 전화를 절대 안 잊겠다는 거 ② remember to처럼 forget to도 할 일, forget -ing는 remember -ing처럼 이미 한 일", 3, "understood", "high", "mmm", ["A는 아직 안 한 전화를 까먹지 말라는 거고", "B는 생신 때 했던 전화를 절대 안 잊겠다는 거", "remember to처럼 forget to도 할 일, forget -ing는 remember -ing처럼 이미 한 일"], "세 기준을 모두 충족합니다."),
    I("지민", "① A는 앞으로 할머니께 전화해야 하는 거니까 아직 안 했고, B는 이미 전화를 했던 일. ② remember to부정사가 할 일을 기억하는 것처럼 forget to부정사도 할 일, 동명사는 둘 다 이미 한 일", 3, "understood", "high", "mmm", ["A는 앞으로 할머니께 전화해야 하는 거니까 아직 안 했고", "B는 이미 전화를 했던 일", "동명사는 둘 다 이미 한 일"], "1차에서는 형태만 설명했으나, 이번에는 형태가 나타내는 시간 관계까지 설명했습니다."),
    I("현우", "① A는 전화가 아직이고 B는 전화를 이미 했음 ② 뜻이 달라지는 방식이 remember랑 같음. to는 아직 안 한 일, ing는 이미 한 일", 3, "understood", "high", "mmm", ["A는 전화가 아직이고", "B는 전화를 이미 했음", "to는 아직 안 한 일, ing는 이미 한 일"], "1차에서 '뜻이 달라진다'고만 했던 부분을 이번에는 시간 관계로 구체적으로 설명했습니다."),
    I("유진", "① A의 전화는 앞으로 할 일, B의 전화는 생신날 이미 한 일 ② remember도 to는 할 일, ing는 한 일이라 같음. 1차 때는 remembered/remember 시제 차이라고 생각했는데 뒤에 오는 게 중요함", 3, "understood", "high", "mmm", ["A의 전화는 앞으로 할 일", "B의 전화는 생신날 이미 한 일", "remember도 to는 할 일, ing는 한 일이라 같음"], "1차의 '본동사 시제 차이' 설명을 스스로 정정하고, 뒤에 오는 형태가 시간 관계를 나타낸다고 설명했습니다."),
    I("재원", "① A는 아직 전화 안 했고 앞으로 하라는 말, B는 전화한 게 과거 ② remember to = 잊지 않고 할 일, remember -ing = 한 일 기억. forget도 똑같음", 3, "understood", "high", "mmm", ["A는 아직 전화 안 했고 앞으로 하라는 말", "B는 전화한 게 과거", "forget도 똑같음"], "1차에서 설명하지 않았던 to-V 쪽까지 포함해 세 기준을 모두 충족합니다."),
    I("도윤", "① A는 아직 안 한 전화고 B는 이미 한 전화. ② 1차 때 반대로 생각했는데 to가 앞으로 할 일, ing가 이미 한 일임. remember도 forget도 똑같이", 3, "understood", "high", "mmm", ["A는 아직 안 한 전화고 B는 이미 한 전화", "to가 앞으로 할 일, ing가 이미 한 일임"], "1차의 반대 해석을 스스로 정정하고 두 동사에 같은 원리를 적용했습니다."),
    I("서진", "① A: 전화 아직 안 함 → 해야 함 / B: 생신 때 전화함 → 그 기억 ② remember to도 앞으로 할 일, remember ing도 이미 한 일이라 같음", 2, "understood", "medium", "mmm", ["A: 전화 아직 안 함 → 해야 함", "B: 생신 때 전화함 → 그 기억", "remember to도 앞으로 할 일, remember ing도 이미 한 일이라 같음"], "1차의 반대 해석과 달리 A는 아직 하지 않은 일, B는 이미 한 일로 바르게 설명했습니다."),
    I("소윤", "① A는 전화를 아직 안 했고 B는 이미 했어요. 그래서 to랑 ing는 뜻이 달라요 ② remember도 마찬가지로 to는 할 일, ing는 한 일", 3, "understood", "high", "mmm", ["A는 전화를 아직 안 했고 B는 이미 했어요", "to랑 ing는 뜻이 달라요", "remember도 마찬가지로 to는 할 일, ing는 한 일"], "1차에서 '똑같다'고 했던 것과 달리 to와 -ing의 뜻이 다르다고 설명했습니다."),
    I("가은", "① A: not called yet, a future thing. B: already called her on her 90th birthday ② same rule as remember. to for future, ing for past", 3, "understood", "high", "mmm", ["A: not called yet, a future thing", "B: already called her on her 90th birthday", "same rule as remember. to for future, ing for past"], "1차의 'same meaning' 응답과 달리 두 전화의 시점 차이와 공통 원리를 설명했습니다."),
    I("시우", "① A는 앞으로 전화할 일이고 B는 이미 전화한 일. ② like와 달리 remember, forget은 to랑 ing의 뜻이 다름. to는 할 일, ing는 한 일", 3, "understood", "high", "mmm", ["A는 앞으로 전화할 일이고 B는 이미 전화한 일", "like와 달리 remember, forget은 to랑 ing의 뜻이 다름"], "1차에서 like에 빗대어 차이가 없다고 했던 생각을 정정하고, remember·forget은 뜻이 달라진다고 구분했습니다."),
    I("예준", "① A는 아직 전화 안 했고 B는 이미 했어요 ② remember도 to는 할 일이고 ing는 한 일이었던 것 같아요", 2, "understood", "medium", "mmm", ["A는 아직 전화 안 했고 B는 이미 했어요", "remember도 to는 할 일이고 ing는 한 일이었던 것 같아요"], "조심스러운 표현이지만 두 시점과 공통 원리를 바르게 설명했습니다. 1차 '판단 보류'에서 이해의 신호가 분명해졌습니다."),

    I("채원", "① A는 앞으로 할 전화 맞고, B는... never forget이 will이라 미래인데 전화도 미래인가요? 생신 때라서 과거 같기도 하고 헷갈려요 ② remember랑 같은 것 같은데 확실히는 모르겠어요", 1, "partial", "low", "mpn", ["A는 앞으로 할 전화 맞고", "never forget이 will이라 미래인데 전화도 미래인가요?", "확실히는 모르겠어요"], "A는 바르게 설명했지만, I'll never forget의 will 때문에 B의 전화 시점을 미래로 볼지 망설였습니다. 1차에서는 개념 이해였으므로, 본동사(will never forget)의 시점과 -ing가 가리키는 행동의 시점을 구분하는 짧은 확인이 필요합니다.", ["self_reported_uncertainty"]),
    I("다은", "① A는 앞으로 할머니께 전화하라는 거 ② 잘 모르겠음", 2, "partial", "medium", "mnn", ["A는 앞으로 할머니께 전화하라는 거", "잘 모르겠음"], "A의 전화가 앞으로의 일이라는 점은 설명했지만 B와 ②에 대한 설명은 없습니다.", ["self_reported_uncertainty"]),
    I("준서", "① A 전화 아직, B 전화 이미 함 ② 둘 다 to부정사랑 동명사가 목적어", 2, "partial", "medium", "mmn", ["A 전화 아직, B 전화 이미 함", "둘 다 to부정사랑 동명사가 목적어"], "1차와 달리 두 전화의 시점은 바르게 구분했지만, ②에서는 목적어 형태만 쓰고 remember와 같은 시간 관계는 설명하지 않았습니다.", ["form_only"], ["p5"]),
    I("건우", "① A는 to call이라 앞으로 할 전화고 B는 calling이라 이미 한 전화 ② 같은 점: 둘 다 to부정사, 동명사를 쓸 수 있음", 3, "partial", "high", "mmn", ["A는 to call이라 앞으로 할 전화고", "B는 calling이라 이미 한 전화", "둘 다 to부정사, 동명사를 쓸 수 있음"], "①에서는 형태를 시점과 연결해 설명했지만, ②의 공통점은 쓸 수 있는 형태로만 답했습니다.", ["form_only"], ["p5"]),
    I("나연", "① A는 아직 전화 안 했고 B는 생신 때 전화했음 ② 비슷함", 2, "partial", "medium", "mmn", ["A는 아직 전화 안 했고", "B는 생신 때 전화했음", "비슷함"], "두 전화의 시점은 바르게 구분했지만, remember와 무엇이 같은지는 '비슷함'으로만 답했습니다.", [], ["p5"]),
    I("승민", "① A는 전화해야 하는 거, B는 전화했던 거. 1차 때 같은 뜻이라 했는데 다른 거였음 ② remember도 둘 다 쓸 수 있음", 2, "partial", "medium", "mmn", ["A는 전화해야 하는 거, B는 전화했던 거", "1차 때 같은 뜻이라 했는데 다른 거였음", "remember도 둘 다 쓸 수 있음"], "1차의 '같은 뜻' 생각을 스스로 정정하고 두 시점을 구분했지만, ②에서는 형태가 모두 가능하다는 점만 썼습니다.", [], ["p5"]),
    I("민준", "① A는 앞으로 전화할 거고 B는 이미 했던 전화 ② remember랑 같아요", 2, "partial", "medium", "mmp", ["A는 앞으로 전화할 거고", "B는 이미 했던 전화", "remember랑 같아요"], "1차에서는 순서를 모르겠다고 했으나 이번에는 두 시점을 구분했습니다. remember와 같다고 했지만 무엇이 같은지는 설명하지 않았습니다.", [], ["p5"]),

    I("수아", "① A는 할머니께 전화했던 걸 잊지 말라는 거고 B는 할머니 생신 때 전화하는 걸 안 잊겠다는 거니까 앞으로 할 일 ② remember처럼 to는 이미 한 일", 2, "misconception", "medium", "xxx", ["A는 할머니께 전화했던 걸 잊지 말라는 거고", "B는 할머니 생신 때 전화하는 걸 안 잊겠다는 거니까 앞으로 할 일", "remember처럼 to는 이미 한 일"], "A를 이미 한 전화로, B를 앞으로 할 일로 설명했고 to를 '이미 한 일'로 일반화했습니다. 1차와 같은 반대 해석이 남아 있습니다.", [], ["p1"]),
    I("우진", "① B는 90번째 생신에 전화할 거라는 거 (미래). A는 전화한 걸 잊지 말라는 거 ② remember랑 같음", 2, "misconception", "medium", "xxn", ["B는 90번째 생신에 전화할 거라는 거 (미래)", "A는 전화한 걸 잊지 말라는 거"], "B를 앞으로 할 전화로, A를 이미 한 전화로 해석했습니다. 1차와 같은 패턴입니다.", [], ["p1"]),
    I("은호", "① A: You called her, so don't forget it. B: I will call her on her 90th birthday. ② to is past, ing is future, same as remember.", 3, "misconception", "high", "xxx", ["A: You called her, so don't forget it", "B: I will call her on her 90th birthday", "to is past, ing is future"], "A를 이미 한 전화, B를 앞으로 할 전화로 바꿔 쓰고 to=과거, -ing=미래로 일반화했습니다. 1차와 같은 반대 해석입니다.", [], ["p1"]),

    I("지안", "잘 모르겠어요", 1, "insufficient", "high", "nnn", ["잘 모르겠어요"], "스스로 모르겠다고 밝혔고 판단할 수 있는 내용이 없습니다.", ["self_reported_uncertainty"]),
    I("동현", "A 미래?", 1, "insufficient", "high", "nnn", [], "A를 미래와 연결하려는 시도는 보이지만 판단하기에 내용이 부족합니다.", ["too_short"]),
  ],

  round2Summary: {
    classSummary:
      "재평가에 응답한 29명 중 17명이 A의 전화는 아직 하지 않은 앞으로의 일, B의 전화는 이미 한 일로 구분하고 remember와 같은 원리임을 설명했습니다. 두 문장의 시간 순서를 반대로 이해(3명)하는 학생은 1차와 같은 학생들이며, 시점 구분은 맞지만 공통 원리 설명 부족(5명)인 학생과 I'll never forget의 will 때문에 B의 시점을 헷갈린 학생 1명은 추가 확인이 필요합니다. 이 결과는 가상 데이터이며 실제 학습 효과를 의미하지 않습니다.",
    patterns: [
      { key: "p1", kind: "misconception" as const, label: "두 문장의 시간 순서를 반대로 이해", description: "1차 진단과 같은 패턴입니다. forget to-V를 이미 한 일로, forget V-ing를 앞으로 할 일로 해석하는 학생이 남아 있습니다.", priorKey: "p1" },
      { key: "p5", kind: "gap" as const, label: "시점 구분은 맞지만 공통 원리 설명 부족", description: "두 전화의 시점은 바르게 구분했지만, remember와 무엇이 같은지를 형태(둘 다 쓸 수 있음)나 '같아요·비슷함'으로만 답해 원리를 일반화했는지 추가 확인이 필요합니다.", priorKey: null },
    ],
    recommendations: [
      {
        id: "rec1",
        title: "순서 카드 배열하기 (개별 확인)",
        targetPatternKeys: ["p1"],
        why: "말로 설명하기 전에 '기억/잊지 않음'과 '행동' 카드를 직접 순서대로 놓아 보면 to와 -ing의 순서를 스스로 점검할 수 있습니다. 해당 학생과 수업 후 짧게 진행합니다.",
        minutes: 4,
        steps: [
          "카드 두 장([기억·잊지 않음] / [전화])을 준비한다.",
          "Don't forget to call your grandmother.를 읽어 주고 두 카드를 일어나는 순서대로 놓게 한다 ([기억] → [전화]).",
          "I'll never forget calling my grandmother.로 같은 활동을 한다 ([전화] → [기억]).",
          "1차 문장(remember to lock / remember locking)으로 돌아가 같은 순서인지 확인하게 한다.",
        ],
        examples: [
          "Don't forget to call your grandmother. → [기억] → [전화] (전화는 아직 안 함)",
          "I'll never forget calling my grandmother on her 90th birthday. → [전화] → [기억] (전화는 이미 함)",
        ],
        ccqs: [
          "Don't forget to call her. — 지금 할머니께 전화했나요? (아니요, 아직)",
          "I'll never forget calling her. — 전화는 생신 때 이미 했나요? (네)",
        ],
        status: "suggested" as const,
      },
      {
        id: "rec2",
        title: "remember/forget 분류표로 원리 한 문장 정리",
        targetPatternKeys: ["p5"],
        why: "시점은 구분하지만 원리를 말하지 못하는 학생에게는 여러 문장을 'to / -ing' 칸에 나누고 공통점을 한 문장으로 쓰게 하는 활동이 일반화를 돕습니다. I'll never forget의 will 때문에 헷갈린 학생도 함께 확인할 수 있습니다.",
        minutes: 5,
        steps: [
          "네 문장을 보여 주고 '행동이 이미 일어났나?' 기준으로 O/X를 표시하게 한다.",
          "O 문장과 X 문장이 각각 to와 -ing 중 무엇인지 표에 정리하게 한다.",
          "문장틀로 원리를 쓰게 한다: 'remember와 forget 뒤에 to-V가 오면 ___, V-ing가 오면 ___.'",
          "I'll never forget ~ing에서 will은 '잊는 것'의 시점이고, -ing는 이미 한 일임을 짚어 준다.",
        ],
        examples: [
          "I remember meeting her at the party. (O)",
          "Remember to meet her at 3 o'clock. (X)",
          "I forgot to bring my umbrella. (X — 우산을 안 가져옴)",
          "I'll never forget seeing the ocean for the first time. (O)",
        ],
        ccqs: [
          "I forgot to bring my umbrella. — 지금 우산이 있나요? (아니요)",
          "I'll never forget seeing the ocean. — 바다를 본 건 이미 일어난 일인가요? (네)",
        ],
        status: "suggested" as const,
      },
    ],
  },
};
