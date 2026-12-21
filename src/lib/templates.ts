// 교사가 '예시로 채우기'로 바로 쓸 수 있는 질문 템플릿 (클라이언트·서버 공용)

export type TemplateLevel = "basic" | "intermediate" | "advanced";
export type TemplateTopic = "tense" | "modal" | "voice" | "relative" | "verbal" | "conditional";

export interface LessonTemplate {
  id: string;
  label: string;
  level: TemplateLevel;
  topic: TemplateTopic;
  title: string;
  subject: string;
  gradeLabel: string;
  learningGoal: string;
  prompt: string;
  criteria: string[];
  expectedMisconceptions: string[];
  reassessment: {
    prompt: string;
    criteria: string[];
    /**
     * 학생별 재평가: 1차 결과에 따라 같은 질문 뒤에 덧붙이는 한 줄.
     * support = 1차에서 오개념 의심·판단 보류였던 학생에게 주는 도움말(정답을 알려 주지 않는 생각 거리),
     * challenge = 1차에서 개념 이해였던 학생에게 주는 선택 도전 과제. 평가 기준은 모든 학생이 같다.
     */
    personalized: { support: string; challenge: string };
  };
}

export const PRESENT_PERFECT: LessonTemplate = {
  id: "present-perfect",
  label: "고1 영어 · 현재완료 vs 단순과거",
  level: "intermediate",
  topic: "tense",
  title: "현재완료와 단순과거의 의미 차이",
  subject: "영어",
  gradeLabel: "고등학교 1학년",
  learningGoal: "현재완료와 단순과거의 의미 차이를 과거와 현재의 관계를 중심으로 설명하고, 상황에 맞는 형태를 고를 수 있다.",
  prompt:
    "A. I lived in London for three years.\nB. I have lived in London for three years.\n\n두 문장의 의미 차이를 자신의 말로 설명하세요. (한국어 또는 영어로 써도 됩니다)",
  criteria: [
    "단순과거(A)가 지금과 분리된 과거의 일정 기간을 나타낸다는 점을 설명한다.",
    "현재완료(B)가 이 맥락에서 과거부터 지금까지 이어지는 거주 상황으로 해석될 수 있음을 설명한다.",
    "두 문장의 의미 차이를 과거와 현재의 관계를 중심으로 설명한다.",
  ],
  expectedMisconceptions: [
    "두 문장의 의미가 같고 형태만 다르다고 생각함",
    "현재완료를 미래(앞으로 ~할 것)로 해석함",
    "현재완료를 더 오래된 과거 또는 '완전히 끝난 일'로 이해함",
    "의미 대신 have+p.p. 형태만 설명함",
  ],
  reassessment: {
    prompt:
      "A. She worked at the hospital for five years.\nB. She has worked at the hospital for five years.\n\n① 두 문장의 의미 차이를 설명하세요. 과거와 현재의 관계에 주목하세요.\n② 그녀가 지금도 그 병원에서 일하고 있다면 어느 문장이 알맞은가요? 이유도 쓰세요.",
    criteria: [
      "단순과거(A)가 지금과 분리된 과거의 근무 기간을 나타낸다는 점을 설명한다.",
      "현재완료(B)가 과거부터 지금까지 이어지는 근무 상황을 나타낸다는 점을 설명한다.",
      "지금도 일하는 상황에 B를 고르고, 그 이유를 과거와 현재의 연결로 설명한다.",
    ],
    personalized: {
      support: "각 문장만 듣고 그녀가 지금도 그 병원에서 일하는지 알 수 있을지 따져 보세요. 어느 문장이 지금과 이어져 있나요?",
      challenge: "(선택) She has worked at the hospital in 2015.가 어색한 이유를 설명하고, 자연스러운 문장으로 고쳐 보세요.",
    },
  },
};


// ── 질문 라이브러리 ─────────────────────────────────────────────
// 모두 '두 문장의 의미 차이를 자기 말로 설명하기' 형식. 형태가 아니라 의미를 묻는다.
// 평가 기준은 AI가 분류에 쓰는 유일한 근거이므로 개념 단위로 짧고 검증 가능하게 쓴다.

const PARTICIPLE_ADJECTIVE: LessonTemplate = {
  id: "participle-adjective",
  label: "고1 영어 · 감정 분사형 형용사 -ing vs -ed",
  level: "basic",
  topic: "verbal",
  title: "감정을 나타내는 -ing형과 -ed형 형용사",
  subject: "영어",
  gradeLabel: "고등학교 1학년",
  learningGoal: "감정 분사형 형용사에서 -ing형(감정을 일으킴)과 -ed형(감정을 느낌)의 의미 차이를 설명하고 상황에 맞게 고를 수 있다.",
  prompt:
    "A. The movie was boring.\nB. I was bored by the movie.\n\n두 문장에서 지루함을 '일으킨' 것과 '느낀' 것은 각각 누구(무엇)인가요? boring과 bored의 의미 차이를 자신의 말로 설명하세요. (한국어 또는 영어로 써도 됩니다)",
  criteria: [
    "-ing형(A, boring)이 감정을 일으키는 대상(영화)의 성질을 나타낸다는 점을 설명한다.",
    "-ed형(B, bored)이 감정을 느끼는 사람(나)의 상태를 나타낸다는 점을 설명한다.",
    "두 문장의 차이를 '감정을 일으키는 쪽과 느끼는 쪽'으로 설명한다.",
  ],
  expectedMisconceptions: [
    "두 형태가 같은 뜻이라고 생각함",
    "-ing형을 진행(지루해지고 있는 중)의 의미로 해석함",
    "-ed형을 과거 시제로 해석함",
    "감정을 일으키는 쪽과 느끼는 쪽을 반대로 이해함",
  ],
  reassessment: {
    prompt:
      "A. The news was shocking.\nB. Everyone was shocked by the news.\n\n① shocking과 shocked가 각각 무엇(누구)을 설명하는지 비교해 설명하세요.\n② 시험 결과를 보고 실망한 내 기분을 말하려면 I was disappointing.과 I was disappointed. 중 어느 것이 알맞은가요? 이유도 쓰세요.",
    criteria: [
      "shocking(A)이 충격을 주는 대상(소식)의 성질을 나타낸다는 점을 설명한다.",
      "shocked(B)가 충격을 느낀 사람들의 상태를 나타낸다는 점을 설명한다.",
      "내 기분을 말하는 상황에 disappointed를 고르고, '내가 감정을 느끼는 쪽'이라는 이유를 든다.",
    ],
    personalized: {
      support: "충격을 '준' 것과 '받은' 것이 각각 무엇(누구)인지 먼저 찾아보세요. 그다음 -ing와 -ed가 각각 어느 쪽을 설명하는지 확인해 보세요.",
      challenge: "(선택) interesting과 interested로 같은 상황을 두 문장으로 써 보고, I am interesting.이라고 하면 뜻이 어떻게 달라지는지 설명하세요.",
    },
  },
};

const MUSTNT_DONT_HAVE_TO: LessonTemplate = {
  id: "mustnt-dont-have-to",
  label: "고1 영어 · must not vs don't have to",
  level: "basic",
  topic: "modal",
  title: "must not과 don't have to의 의미 차이",
  subject: "영어",
  gradeLabel: "고등학교 1학년",
  learningGoal: "must not(금지)과 don't have to(불필요)의 의미 차이를 설명하고 상황에 맞게 쓸 수 있다.",
  prompt:
    "A. You must not wear a uniform today.\nB. You don't have to wear a uniform today.\n\n두 문장의 의미 차이를 자신의 말로 설명하세요. 오늘 교복을 입고 오면 각각 어떻게 되나요?",
  criteria: [
    "must not(A)이 '하면 안 된다'는 금지를 나타낸다는 점을 설명한다.",
    "don't have to(B)가 '할 필요가 없다(해도 되고 안 해도 된다)'는 뜻임을 설명한다.",
  ],
  expectedMisconceptions: ["don't have to를 금지(하면 안 된다)로 해석함", "두 문장이 같은 뜻이라고 생각함", "must not을 '꼭 해야 한다'로 해석함"],
  reassessment: {
    prompt:
      "A. You must not bring your phone to the exam.\nB. You don't have to bring your phone to the exam.\n\n① 두 문장의 차이를 설명하세요.\n② 시험장에 휴대폰을 가져오면 문제가 되는 상황은 어느 문장인가요? 이유도 쓰세요.",
    criteria: [
      "must not(A)이 금지를 나타낸다는 점을 설명한다.",
      "don't have to(B)가 필요 없음(선택)을 나타낸다는 점을 설명한다.",
      "문제가 되는 상황으로 A를 고르고 '금지'로 이유를 설명한다.",
    ],
    personalized: {
      support: "각 문장대로라면 휴대폰을 가져온 학생과 안 가져온 학생에게 각각 무슨 일이 생길지 따로 떠올려 보세요.",
      challenge: "(선택) 우리 학교 규칙으로 must not 문장과 don't have to 문장을 하나씩 영어로 써 보고, 둘이 어떻게 다른지 설명하세요.",
    },
  },
};

const ACTIVE_PASSIVE: LessonTemplate = {
  id: "active-passive",
  label: "고1 영어 · 능동태 vs 수동태",
  level: "basic",
  topic: "voice",
  title: "능동태와 수동태: 무엇에 초점을 두는가",
  subject: "영어",
  gradeLabel: "고등학교 1학년",
  learningGoal: "능동태와 수동태가 같은 사건을 다른 관점(행위자 중심/대상 중심)으로 표현한다는 점을 설명할 수 있다.",
  prompt:
    "A. Someone stole my bike last night.\nB. My bike was stolen last night.\n\n두 문장은 같은 사건을 말합니다. 그런데 무엇이 다른가요? 왜 B처럼 말할 수도 있는지 자신의 말로 설명하세요.",
  criteria: [
    "두 문장이 같은 사건(자전거를 도난당함)을 나타낸다는 점을 설명한다.",
    "수동태(B)가 행위를 당한 대상(자전거)에 초점을 두거나, 행위자를 모르거나 중요하지 않을 때 쓴다는 점을 설명한다.",
  ],
  expectedMisconceptions: ["수동태는 의미가 달라져 다른 사건을 말한다고 생각함", "자전거가 스스로 무언가를 했다고 해석함", "be+p.p. 형태만 설명함"],
  reassessment: {
    prompt:
      "A. The workers built this bridge in 1990.\nB. This bridge was built in 1990.\n\n① 두 문장의 공통점과 차이를 설명하세요.\n② 다리 안내판에 쓰기에 더 자연스러운 문장은 무엇인가요? 이유도 쓰세요.",
    criteria: [
      "두 문장이 같은 사건을 나타낸다는 점을 설명한다.",
      "수동태(B)가 대상(다리)에 초점을 둔다는 점을 설명한다.",
      "안내판에는 B를 고르고, 누가 지었는지보다 다리가 중요하다는 이유를 든다.",
    ],
    personalized: {
      support: "각 문장의 주어가 무엇인지 표시하고, 안내판을 읽는 사람이 무엇을 가장 알고 싶어 할지 생각해 보세요.",
      challenge: "(선택) 행위자를 꼭 밝혀야 하는 상황을 골라 'by + 행위자'가 들어간 수동태 문장을 영어로 쓰고, by를 넣은 이유를 설명하세요.",
    },
  },
};

const RELATIVE_RESTRICTIVE: LessonTemplate = {
  id: "relative-restrictive",
  label: "고1 영어 · 관계사 제한적 vs 계속적 용법",
  level: "intermediate",
  topic: "relative",
  title: "관계대명사의 제한적 용법과 계속적 용법",
  subject: "영어",
  gradeLabel: "고등학교 1학년",
  learningGoal: "콤마 유무에 따른 관계대명사 절의 의미 차이(대상을 한정하는가, 덧붙여 설명하는가)를 설명할 수 있다.",
  prompt:
    "A. My brother who lives in Seoul is a doctor.\nB. My brother, who lives in Seoul, is a doctor.\n\n두 문장을 보고, 말하는 사람에게 형제가 몇 명 있을지 생각해 보세요. 두 문장의 의미 차이를 자신의 말로 설명하세요.",
  criteria: [
    "A(콤마 없음)가 여러 형제 중 서울에 사는 형제를 골라 한정한다는 점(형제가 여러 명일 수 있음)을 설명한다.",
    "B(콤마 있음)가 형제에 대한 정보를 덧붙여 설명한다는 점(형제가 한 명이라는 해석)을 설명한다.",
  ],
  expectedMisconceptions: ["콤마는 의미 차이가 없는 문장부호일 뿐이라고 생각함", "두 용법의 해석을 반대로 이해함", "해석 순서(뒤에서부터/앞에서부터)만 설명함"],
  reassessment: {
    prompt:
      "A. The students who finished the test went home.\nB. The students, who finished the test, went home.\n\n① 두 문장의 차이를 설명하세요.\n② 시험을 끝내지 못한 학생이 교실에 남아 있다면 어느 문장이 알맞은가요? 이유도 쓰세요.",
    criteria: [
      "A가 시험을 끝낸 학생들만 골라 한정한다는 점을 설명한다.",
      "B가 학생들 전체에 대한 정보를 덧붙인다는 점을 설명한다.",
      "남은 학생이 있는 상황에 A를 고르고, '일부만 한정'으로 이유를 설명한다.",
    ],
    personalized: {
      support: "각 문장대로라면 집에 간 학생은 '전체'인가요, '일부'인가요? 콤마가 있을 때와 없을 때를 나눠서 따져 보세요.",
      challenge: "(선택) My father, who is a teacher, lives in Busan.에서 콤마를 빼면 왜 어색해지는지 설명하세요.",
    },
  },
};

const REMEMBER_TO_ING: LessonTemplate = {
  id: "remember-to-ing",
  label: "고1 영어 · remember to-V vs remember V-ing",
  level: "intermediate",
  topic: "verbal",
  title: "remember 뒤의 to부정사와 동명사",
  subject: "영어",
  gradeLabel: "고등학교 1학년",
  learningGoal: "remember to-V(앞으로 할 일을 기억함)와 remember V-ing(이미 한 일을 기억함)의 시간 관계 차이를 설명할 수 있다.",
  prompt:
    "A. I remembered to lock the door.\nB. I remember locking the door.\n\n두 문장에서 '문을 잠그는 일'은 기억하는 시점보다 먼저 일어났나요, 나중에 일어났나요? 의미 차이를 자신의 말로 설명하세요.",
  criteria: [
    "remember to-V(A)는 해야 할 일을 잊지 않고 (그 후에) 했다는 뜻임을 설명한다.",
    "remember V-ing(B)는 이미 한 일을 (나중에) 기억한다는 뜻임을 설명한다.",
    "두 문장의 차이를 '기억하는 시점과 행동의 순서'로 설명한다.",
  ],
  expectedMisconceptions: ["to부정사와 동명사가 같은 의미라고 생각함", "시간 순서를 반대로 이해함", "문법 형태(to+동사원형, -ing)만 설명함"],
  reassessment: {
    prompt:
      "A. Don't forget to call your grandmother.\nB. I'll never forget calling my grandmother on her 90th birthday.\n\n① 두 문장에서 '전화하기'가 일어나는 시점을 비교해 설명하세요.\n② forget 뒤의 to부정사와 동명사는 remember와 어떤 점이 같나요?",
    criteria: [
      "A에서 전화는 아직 하지 않은 앞으로의 일임을 설명한다.",
      "B에서 전화는 이미 한 과거의 일임을 설명한다.",
      "remember와 같은 시간 관계(to=앞으로 할 일, -ing=이미 한 일)를 설명한다.",
    ],
    personalized: {
      support: "말하는 '지금'을 기준으로, 각 문장에서 할머니께 전화하는 일이 이미 일어났는지 아직인지 시간선에 표시해 보세요.",
      challenge: "(선택) He stopped smoking.과 He stopped to smoke.의 차이를 설명하고, stop도 remember·forget과 같은 원리인지 생각해 보세요.",
    },
  },
};

const FIRST_VS_SECOND_CONDITIONAL: LessonTemplate = {
  id: "first-second-conditional",
  label: "고1 영어 · 조건문 vs 가정법 과거",
  level: "advanced",
  topic: "conditional",
  title: "조건문과 가정법 과거: 일어날 가능성",
  subject: "영어",
  gradeLabel: "고등학교 1학년",
  learningGoal: "직설법 조건문과 가정법 과거의 차이를 '말하는 사람이 보는 실현 가능성'으로 설명할 수 있다.",
  prompt:
    "A. If I have time tomorrow, I will help you.\nB. If I had time tomorrow, I would help you.\n\n두 문장 모두 '내일'의 이야기입니다. 말하는 사람은 각각 내일 시간이 있을 거라고 생각하나요? 의미 차이를 자신의 말로 설명하세요.",
  criteria: [
    "A(조건문)는 내일 시간이 생길 수 있는 실제 가능한 상황으로 본다는 점을 설명한다.",
    "B(가정법 과거)는 내일 시간이 없을 것 같다(실현 가능성이 낮다)고 보는 상황임을 설명한다.",
    "가정법 과거의 과거형(had)이 과거 시간이 아니라 현실과의 거리를 나타낸다는 점을 설명한다.",
  ],
  expectedMisconceptions: ["B를 과거에 일어난 일로 해석함", "두 문장이 같은 뜻이라고 생각함", "형태(If+과거, would+동사원형)만 설명함"],
  reassessment: {
    prompt:
      "A. If it rains this weekend, we will stay home.\nB. If I lived near the sea, I would swim every day.\n\n① B의 lived는 과거의 일을 말하나요? 설명하세요.\n② 두 문장에서 말하는 사람이 보는 가능성은 어떻게 다른가요?",
    criteria: [
      "B의 과거형이 과거 시간이 아니라 현재 사실과 반대(바다 근처에 살지 않음)를 나타낸다는 점을 설명한다.",
      "A는 실제로 일어날 수 있는 상황으로 본다는 점을 설명한다.",
      "두 문장의 차이를 실현 가능성(현실과의 거리)으로 설명한다.",
    ],
    personalized: {
      support: "말하는 사람이 지금 실제로 바다 근처에 사는지, 이번 주말에 비가 올 수 있는지를 각각 따져 보세요. 그 판단이 동사 형태와 어떻게 연결되나요?",
      challenge: "(선택) If I win the contest, ...와 If I won the lottery, ...를 자신의 이야기로 완성하고, 왜 다른 형태를 썼는지 설명하세요.",
    },
  },
};

const THIRD_CONDITIONAL: LessonTemplate = {
  id: "third-conditional",
  label: "고1 영어 · 가정법 과거 vs 과거완료",
  level: "advanced",
  topic: "conditional",
  title: "가정법 과거와 가정법 과거완료",
  subject: "영어",
  gradeLabel: "고등학교 1학년",
  learningGoal: "가정법 과거(현재 사실의 반대)와 가정법 과거완료(과거 사실의 반대)가 가리키는 시간을 구분해 설명할 수 있다.",
  prompt:
    "A. If I studied harder, I would pass the exam.\nB. If I had studied harder, I would have passed the exam.\n\n각 문장에서 시험은 이미 끝났나요, 아직인가요? 실제로는 어떤 상황인지 포함해 의미 차이를 자신의 말로 설명하세요.",
  criteria: [
    "A가 현재(또는 앞으로)의 상황에 대한 반대 가정임을 설명한다 (지금 열심히 하지 않음).",
    "B가 이미 지난 과거 상황에 대한 반대 가정임을 설명한다 (열심히 하지 않았고 시험에 떨어짐).",
  ],
  expectedMisconceptions: ["A를 과거 일로 해석함", "B를 앞으로의 계획이나 조언으로 해석함", "두 문장의 시간 차이 없이 형태만 설명함"],
  reassessment: {
    prompt:
      "A. If she knew his number, she would call him.\nB. If she had known his number, she would have called him.\n\n① 각 문장이 말하는 실제 사실을 쓰세요.\n② 두 문장이 가리키는 시간의 차이를 설명하세요.",
    criteria: [
      "A의 실제 사실(지금 번호를 모름)을 설명한다.",
      "B의 실제 사실(그때 번호를 몰라서 전화하지 않음)을 설명한다.",
      "A는 현재, B는 과거에 대한 반대 가정이라는 시간 차이를 설명한다.",
    ],
    personalized: {
      support: "각 문장에서 '번호를 모른다'는 사실이 지금의 일인지 지난 일인지 먼저 정해 보세요. 그녀는 실제로 전화를 했을까요?",
      challenge: "(선택) 최근에 후회했던 일을 가정법 과거완료 문장으로 영어로 쓰고, 실제로 일어난 일도 함께 쓰세요.",
    },
  },
};

const USED_TO: LessonTemplate = {
  id: "used-to",
  label: "고1 영어 · used to vs be used to",
  level: "advanced",
  topic: "verbal",
  title: "used to와 be used to -ing",
  subject: "영어",
  gradeLabel: "고등학교 1학년",
  learningGoal: "used to(과거의 습관·상태)와 be used to -ing(~에 익숙하다)의 의미 차이를 설명할 수 있다.",
  prompt:
    "A. I used to drive on the left.\nB. I am used to driving on the left.\n\n두 문장을 말한 사람은 지금도 왼쪽 차선으로 운전하나요? 의미 차이를 자신의 말로 설명하세요.",
  criteria: [
    "used to(A)가 과거에는 그랬지만 지금은 그렇지 않은 습관임을 설명한다.",
    "be used to -ing(B)가 '~하는 데 익숙하다'는 현재 상태임을 설명한다.",
  ],
  expectedMisconceptions: ["두 표현이 같은 뜻이라고 생각함", "be used to를 '사용되다'(수동태)로 해석함", "used to를 현재의 습관으로 해석함"],
  reassessment: {
    prompt:
      "A. She used to wake up at 5 a.m.\nB. She is used to waking up at 5 a.m.\n\n① 두 문장의 차이를 설명하세요.\n② 그녀가 지금은 7시에 일어난다면 어느 문장이 알맞은가요? 이유도 쓰세요.",
    criteria: [
      "A가 과거에 했지만 지금은 하지 않는 습관임을 설명한다.",
      "B가 지금 그 일에 익숙하다는 뜻임을 설명한다.",
      "지금 7시에 일어나는 상황에 A를 고르고, '지금은 하지 않음'으로 이유를 설명한다.",
    ],
    personalized: {
      support: "각 문장만 보고 그녀가 지금도 5시에 일어나는지 알 수 있는지 따져 보세요. B에서 to 뒤에 왜 -ing가 왔을까요?",
      challenge: "(선택) get used to -ing를 써서 '처음엔 힘들었지만 지금은 익숙해진' 경험을 영어 두 문장으로 써 보세요.",
    },
  },
};

export const TEMPLATES: LessonTemplate[] = [
  PARTICIPLE_ADJECTIVE,
  MUSTNT_DONT_HAVE_TO,
  ACTIVE_PASSIVE,
  PRESENT_PERFECT,
  RELATIVE_RESTRICTIVE,
  REMEMBER_TO_ING,
  FIRST_VS_SECOND_CONDITIONAL,
  THIRD_CONDITIONAL,
  USED_TO,
];

export const LEVELS: { id: TemplateLevel; label: string; sub: string }[] = [
  { id: "basic", label: "기본", sub: "중학 문법 다지기" },
  { id: "intermediate", label: "핵심", sub: "고1 공통영어 필수" },
  { id: "advanced", label: "심화", sub: "고1 어법·독해 도전" },
];

export const TOPICS: { id: TemplateTopic; label: string; en: string }[] = [
  { id: "tense", label: "시제", en: "TENSE" },
  { id: "modal", label: "조동사", en: "MODALS" },
  { id: "voice", label: "수동태", en: "VOICE" },
  { id: "relative", label: "관계사", en: "RELATIVES" },
  { id: "verbal", label: "준동사·표현", en: "VERBALS" },
  { id: "conditional", label: "가정법", en: "CONDITIONALS" },
];

export function findTemplate(id: string | null | undefined): LessonTemplate | undefined {
  return id ? TEMPLATES.find((t) => t.id === id) : undefined;
}

/** 진단 질문이 라이브러리 질문과 같으면 그 템플릿 (재평가 초안을 템플릿에서 가져오기 위해) */
export function templateForPrompt(prompt: string): LessonTemplate | undefined {
  return TEMPLATES.find((t) => t.prompt === prompt);
}
