// 쓰기 발자국: 가상 학급 24명 (가상 데이터). 같은 입력 → 항상 같은 결과 (시드 고정 난수).
// 학생 이름·글·기록은 모두 지어낸 것이다. AI 응답·피드백은 미리 써 둔 것(source = "precomputed")이며 guards.ts 를 통과한다.
// 두 가지 반:
// - 기본(aiDuringWriting=false): 쓰는 동안 AI 없음. 학생이 놓친 곳(fixes)은 고쳐지지 않은 채 남고, 제출 후 피드백 초안이 그곳을 짚는다.
// - aiDuringWriting=true: 단계별 도움 허용. 고쳐쓰기에서 '문제 위치만' 도움을 받고 반영·다르게 고침·그대로 둠이 기록된다.
// 글은 학생별 문장 목록으로 정하고, 스냅숏·사건은 5초 간격 입력을 흉내 내어 만든다.
import { SNAPSHOT_INTERVAL_MS } from "./policy";
import { getTemplate, DEFAULT_TEMPLATE_ID } from "./templates";
import type { AskReply, LocateItem, Review, Snapshot, Stage, SubmissionFeedback, TrailEvent, WordItem, WordsReply } from "./types";
import { splitSentences } from "./text";

export const DEMO_NOTE = "이 학급의 학생·글·기록은 모두 지어낸 가상 데이터입니다.";

export interface DemoStudent {
  nickname: string;
  planText: string;
  draftText: string;
  finalText: string;
  reflection: string;
  snapshots: Snapshot[];
  events: TrailEvent[];
  submitted: boolean;
  /** 제출 시각 (과제 시작 후 경과 ms). 미제출이면 null */
  submittedAtMs: number | null;
  /** 시나리오 이름 (테스트·설명용) */
  profile: DemoProfile;
  review?: Partial<Review>;
}

export interface DemoOptions {
  /** true = 쓰는 동안 단계별 AI 도움을 허용한 반. 기본 false (AI 없이 쓴 반) */
  aiDuringWriting?: boolean;
}

export type DemoProfile = "steady" | "applies_hints" | "own_way" | "burst_after_away" | "paste_blocked" | "unfinished" | "final_unlike_draft";

// ---------- 시드 난수 ----------
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
type Rng = () => number;
const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

// ---------- 학생별 글 재료 ----------

interface Fix {
  quote: string;
  type: LocateItem["type"];
  hint: string;
  /** applied: 인용 부분만 to 로 바꿈 · own: 인용이 든 문장 전체를 to 로 다시 씀 · keep: 그대로 · remove: 문장을 지움 */
  outcome: "applied" | "own" | "keep" | "remove";
  to?: string;
}

interface Spec {
  name: string;
  roman: string;
  profile: DemoProfile;
  plan: string; // " / " 는 줄바꿈
  intro: number;
  closing: number;
  body: string[];
  ask?: number; // 구상 단계 질문 응답 (ASK_REPLIES 번호)
  words?: { at: number; key: keyof typeof WORD_REPLIES };
  fixes?: Fix[];
  strength?: string;
  self?: { find: string; to: string }[];
  burst?: { at: number; count: number; awaySec: number };
  shortAway?: number; // 초안 중 짧은 이탈(초) — 확인 지점이 생기지 않는 정상 사례
  pasteBlocked?: number;
  finalBody?: string; // final_unlike_draft: 다시 쓴 최종 글 본문 (자기소개 포함 전체 문단)
  finalClosing?: string;
  unfinishedTail?: string;
  reflection: string;
  /** AI 없이 쓴 반에서의 한 줄 성찰 (없으면 reflection) */
  reflectionNoAi?: string;
  /** fixes 가 없는 학생의 제출 후 피드백 (최종 글 인용) */
  feedback?: { items: LocateItem[]; strength: string };
}

const INTROS = [
  "My name is {r} and I am a first grade student in class {c}.",
  "Hello, I am {r}, a student of grade 1.",
  "I am {r} from class {c} and I want to suggest one thing.",
  "My name is {r}. I am in first grade.",
  "I am writing this email because I have a idea for our school.",
];
const CLOSINGS = [
  "Thank you for reading my email.",
  "I hope you think about my idea. Thank you.",
  "Please think about it. Thank you for reading.",
  "I really hope this change will happen. Thank you.",
  "Thank you for your time.",
];

const ASK_REPLIES: { request: string; reply: AskReply }[] = [
  {
    request: "어떤 이유를 쓰면 설득력이 있을까요?",
    reply: {
      mode: "ask",
      questions: [
        "이 변화가 생기면 하루 중 언제가 가장 달라질까요?",
        "이 문제 때문에 직접 겪은 일이 있나요? 언제, 어디서였나요?",
        "교장 선생님이 걱정할 만한 점은 무엇이고, 어떻게 답할 수 있을까요?",
      ],
    },
  },
  {
    request: "이메일을 어떻게 시작해야 할지 모르겠어요.",
    reply: {
      mode: "ask",
      questions: ["교장 선생님께 쓰는 글이니 어떤 말투가 어울릴까요?", "자기소개에서 꼭 알려야 할 정보는 무엇일까요?"],
    },
  },
];

const WORD_REPLIES = {
  concentrate: {
    request: "집중하다",
    items: [
      { word: "concentrate", pos: "동사", meaning: "한 가지 일에 정신을 모으다. 무엇에 집중하는지는 뒤에 'on'을 붙여 말한다." },
      { word: "focus", pos: "동사", meaning: "초점을 맞추다. 'concentrate'와 뜻이 비슷하고 더 자주, 가볍게 쓴다." },
      { word: "pay attention", pos: "동사구", meaning: "주의를 기울이다. 수업이나 다른 사람의 말을 잘 듣는다는 뜻으로 자주 쓴다." },
    ],
  },
  reduce: {
    request: "줄이다",
    items: [
      { word: "reduce", pos: "동사", meaning: "양이나 크기를 줄이다. 쓰레기, 비용 같은 말과 자주 함께 쓴다." },
      { word: "cut down", pos: "동사구", meaning: "먹거나 쓰는 양을 줄이다. 말할 때 더 자주 쓰는 표현이다." },
      { word: "decrease", pos: "동사", meaning: "수나 양이 줄다, 줄이다. 글에서 많이 쓰고 조금 딱딱하게 들린다." },
    ],
  },
  prepare: {
    request: "준비하다",
    items: [
      { word: "prepare", pos: "동사", meaning: "미리 준비하다. 무엇을 위해 준비하는지는 'for'로 잇는다." },
      { word: "get ready", pos: "동사구", meaning: "준비를 마치다. 말할 때 더 자주 쓴다." },
      { word: "set up", pos: "동사구", meaning: "물건이나 자리를 차려 놓다. 행사장이나 장비를 준비할 때 쓴다." },
    ],
  },
  shade: {
    request: "그늘",
    items: [
      { word: "shade", pos: "명사", meaning: "햇빛이 가려져 시원한 곳. 나무 그늘은 이 단어를 쓴다." },
      { word: "shadow", pos: "명사", meaning: "물체 뒤에 생기는 어두운 모양, 그림자. 시원한 곳이라는 뜻은 약하다." },
    ],
  },
  healthy: {
    request: "건강을 지키다",
    items: [
      { word: "stay healthy", pos: "동사구", meaning: "건강한 상태를 유지하다. 'stay' 대신 'keep'을 쓰기도 한다." },
      { word: "keep fit", pos: "동사구", meaning: "운동으로 몸을 튼튼하게 유지하다. 운동 이야기에 어울린다." },
    ],
  },
} satisfies Record<string, { request: string; items: WordItem[] }>;

const SPECS: Spec[] = [
  {
    name: "서연",
    roman: "Seoyeon",
    profile: "steady",
    intro: 0,
    closing: 0,
    ask: 0,
    plan: "점심시간 늘리기 / 이유: 급식 줄이 김 (20분 기다림) / 쉬는 시간이 없음 → 오후 수업 졸림",
    body: [
      "I want to suggest that we have a longer lunch time.",
      "Now lunch time is only 50 minutes.",
      "But the line in the cafeteria is very long, so we wait about 20 minutes.",
      "After we eat, we have no time to rest or talk with friends.",
      "Many student feel tired in the afternoon class because of this.",
      "If lunch time is 10 minutes longer, we can eat slowly and take a rest.",
      "I think it will help us to focus on afternoon classes.",
    ],
    words: { at: 6, key: "concentrate" },
    fixes: [
      {
        quote: "Many student feel",
        type: "grammar",
        hint: "'student'가 여러 명을 가리킬 때 어떤 모양이 되어야 하는지 확인해 보세요.",
        outcome: "applied",
        to: "Many students feel",
      },
      { quote: "we wait about 20 minutes", type: "content", hint: "기다리는 시간이 왜 문제인지 한 문장 더 설명하면 이유가 분명해질 거예요.", outcome: "keep" },
    ],
    strength: "바꾸고 싶은 점과 이유가 처음부터 분명하게 드러나요.",
    reflection: "복수형 -s를 자주 빠뜨린다는 걸 알았다. 다음엔 쓰고 나서 명사를 한 번 더 보겠다.",
    reflectionNoAi: "점심시간이 왜 부족한지 기다리는 시간으로 설명하려고 했다.",
  },
  {
    name: "민준",
    roman: "Minjun",
    profile: "steady",
    intro: 2,
    closing: 1,
    plan: "층마다 정수기 / 지금 1층에만 있음 / 우리 반 4층 / 페트병 쓰레기 줄이기",
    body: [
      "I suggest to put a water purifier on every floor.",
      "Now there is only one water purifier in the first floor.",
      "Our classroom is in the fourth floor, so it takes long time to go there.",
      "In summer, many students buy drinks at the store and make a lot of plastic trash.",
      "If we have more water purifiers, students can drink water easily and we can reduce trash.",
      "It is good for our health and the environment too.",
    ],
    words: { at: 4, key: "reduce" },
    fixes: [
      {
        quote: "in the first floor",
        type: "grammar",
        hint: "몇 층에 있다고 말할 때 'floor' 앞에 쓰는 전치사를 다시 확인해 보세요.",
        outcome: "applied",
        to: "on the first floor",
      },
      { quote: "it takes long time", type: "grammar", hint: "'time' 앞에 빠진 말이 없는지 보세요.", outcome: "applied", to: "it takes a long time" },
    ],
    strength: "정수기가 환경에도 도움이 된다는 이유를 덧붙인 점이 좋아요.",
    reflection: "전치사 in과 on이 헷갈렸다. 층은 on을 쓴다는 걸 기억하겠다.",
    reflectionNoAi: "정수기가 환경에도 도움이 된다는 이유를 생각해 냈다.",
  },
  {
    name: "지우",
    roman: "Jiwoo",
    profile: "steady",
    intro: 3,
    closing: 2,
    plan: "도서관 7시까지 / 지금 4시 30분에 닫음 / 스터디카페 비쌈 / 조별 과제",
    body: [
      "I want the school library to open until 7 p.m.",
      "Now it closes at 4:30, right after classes end.",
      "Many students want to study after school but there is no quiet place.",
      "Some of my friends go to study cafe, but it is expensive.",
      "If the library is open longer, we can study and read books for free.",
      "Also we can do group projects there.",
    ],
    self: [
      { find: "go to study cafe", to: "go to a study cafe" },
      { find: "Also we can", to: "Also, we can" },
    ],
    reflection: "AI 없이 혼자 고쳐 봤다. 관사를 빼먹은 곳을 두 군데 찾았다.",
    feedback: {
      items: [
        {
          quote: "after school but there is no quiet place",
          type: "mechanics",
          hint: "두 문장을 'but'으로 이을 때 'but' 앞에 무엇을 넣으면 읽기 쉬운지 확인해 보세요.",
        },
        {
          quote: "Also, we can do group projects there.",
          type: "content",
          hint: "조별 과제를 도서관에서 하면 무엇이 좋은지 한 문장 더 설명하면 이유가 더 단단해져요.",
        },
      ],
      strength: "문 닫는 시간과 스터디카페 비용처럼 구체적인 사실로 문제를 보여 줬어요.",
    },
    reflectionNoAi: "혼자 다시 읽으면서 관사와 쉼표를 고쳤다.",
  },
  {
    name: "서준",
    roman: "Seojun",
    profile: "steady",
    intro: 1,
    closing: 3,
    plan: "에어컨 리모컨 반장이 관리 / 6월에 너무 더웠음 / 선생님들 바쁘심 / 수업 시간에만 사용",
    body: [
      "I think students should control the air conditioner in our classroom.",
      "In June, our classroom was very hot but we could not turn on the air conditioner.",
      "Teachers have the remote control and they are busy.",
      "So we sweated a lot and we can't concentrate.",
      "If the class president keep the remote control, we can use it when we need.",
      "We will use it only in class time and save energy.",
    ],
    fixes: [
      {
        quote: "we can't concentrate",
        type: "grammar",
        hint: "앞 문장들은 지난 6월 이야기예요. 시제를 맞춰 보세요.",
        outcome: "applied",
        to: "we couldn't concentrate",
      },
      { quote: "the class president keep", type: "grammar", hint: "주어가 한 사람일 때 동사 모양을 확인해 보세요.", outcome: "keep" },
    ],
    strength: "6월에 직접 겪은 일을 예로 들어서 이유가 구체적이에요.",
    reflection: "시제는 고쳤는데 keep은 못 고쳤다. 주어가 한 명이면 -s를 붙여야 한다.",
    reflectionNoAi: "6월에 있었던 일을 넣으니 이유를 쓰기 쉬웠다.",
  },
  {
    name: "하윤",
    roman: "Hayun",
    profile: "steady",
    intro: 0,
    closing: 4,
    ask: 0,
    plan: "교실마다 분리수거함 / 지금 쓰레기통 하나 / 페트병 종이 캔 섞임 / 작은 변화 큰 차이",
    body: [
      "I suggest putting recycling bins in every classroom.",
      "Now we have only one trash can in our class.",
      "Students throw plastic bottles, paper and cans in same trash can.",
      "This is bad for the environment.",
      "If we have recycling bins, we can learn how to recycle in everyday life.",
      "It is a small change but it can make a big difference.",
    ],
    fixes: [{ quote: "in same trash can", type: "grammar", hint: "'same' 앞에 늘 함께 쓰는 말이 있어요.", outcome: "applied", to: "in the same trash can" }],
    strength: "마지막 문장으로 제안의 의미를 잘 정리했어요.",
    reflection: "same 앞에는 the를 쓴다. 짧게 써서 단어 수를 더 채우고 싶다.",
    reflectionNoAi: "짧게 써서 단어 수를 더 채우고 싶다.",
  },
  {
    name: "도윤",
    roman: "Doyun",
    profile: "steady",
    intro: 2,
    closing: 0,
    plan: "자전거 보관소 지붕 / 비 오면 안장 젖음 / 지난주 체인 녹슴 / 운동하는 학생 늘어남",
    body: [
      "I want to suggest a roof for the bike parking area.",
      "Many students ride bicycle to school, including me.",
      "When it rains, our bikes get wet and the seats are dirty.",
      "Last week my bike chain got rusty because of the rain.",
      "A roof will protect our bikes and students will be happier to ride bikes.",
      "It can also make more students to exercise.",
    ],
    self: [{ find: "ride bicycle to school", to: "ride bicycles to school" }],
    fixes: [
      {
        quote: "make more students to exercise",
        type: "grammar",
        hint: "'make' 뒤에 오는 동사 모양을 다시 확인해 보세요.",
        outcome: "applied",
        to: "make more students exercise",
      },
    ],
    strength: "지난주에 겪은 일로 문제를 보여 준 점이 좋아요.",
    reflection: "make 다음에는 to를 쓰지 않는다는 걸 처음 알았다.",
    reflectionNoAi: "bicycle 뒤에 s를 붙여야 한다는 걸 다시 읽다가 찾았다.",
  },
  {
    name: "지민",
    roman: "Jimin",
    profile: "steady",
    intro: 3,
    closing: 1,
    plan: "쉬는 시간 15분 / 음악실 과학실 멀다 / 지각함 / 화장실",
    body: [
      "I suggest that break time between classes is 15 minutes.",
      "Now it is only 10 minutes.",
      "We have to move to other classrooms for some subjects like music and science.",
      "Sometimes we are late for class because the music room is far.",
      "Also we don't have enough time to go to the bathroom.",
      "With 15 minutes, we can prepare for next class better.",
    ],
    words: { at: 5, key: "prepare" },
    self: [{ find: "for next class", to: "for the next class" }],
    shortAway: 15,
    reflection: "단어 찾기로 prepare for를 알게 됐다. 이유를 하나 더 쓰고 싶었다.",
    feedback: {
      items: [
        { quote: "break time between classes is 15 minutes", type: "grammar", hint: "'suggest that' 뒤 문장에서 동사의 모양을 다시 확인해 보세요." },
        { quote: "Also we don't have", type: "mechanics", hint: "문장 맨 앞의 'Also' 뒤에 쉼표가 필요한지 확인해 보세요." },
      ],
      strength: "음악실·과학실 이동처럼 학교생활에서 바로 떠오르는 이유를 들었어요.",
    },
    reflectionNoAi: "이유를 하나 더 쓰고 싶었는데 시간이 부족했다.",
  },
  {
    name: "예준",
    roman: "Yejun",
    profile: "steady",
    intro: 0,
    closing: 2,
    plan: "건강 간식 자판기 / 6교시 후 배고픔 / 매점 없음, 외출 금지 / 우유 주스 견과류",
    body: [
      "I want our school to have a vending machine with healthy snack.",
      "Students get hungry after the sixth period.",
      "But there is no store in our school, and we cannot go out.",
      "A vending machine can sell milk, fruit juice and nuts.",
      "Then students can eat something healthy and study harder.",
      "I hope you agree with my idea.",
    ],
    fixes: [
      { quote: "with healthy snack.", type: "grammar", hint: "간식이 여러 종류일 때 어떻게 써야 할지 보세요.", outcome: "applied", to: "with healthy snacks." },
      { quote: "and study harder", type: "content", hint: "건강한 간식이 공부에 어떻게 도움이 되는지 조금 더 구체적으로 써 보면 좋아요.", outcome: "keep" },
    ],
    strength: "자판기에서 팔 물건을 구체적으로 적어서 제안이 잘 그려져요.",
    reflection: "간식이 어떻게 공부에 도움이 되는지는 더 생각해 봐야겠다.",
  },
  {
    name: "수아",
    roman: "Sua",
    profile: "steady",
    intro: 1,
    closing: 3,
    plan: "겨울 학교 후드티 허용 / 교복 재킷 얇음 / 패딩 벗으라고 하심 / 다른 학교도 있음",
    body: [
      "I suggest that students can wear school hoodie in winter.",
      "Our uniform jacket is too thin and the classroom is cold in the morning.",
      "Many students wear padding over the uniform, but teachers tell us to take it off.",
      "A school hoodie is warm and it still looks like a uniform.",
      "Other schools near us already have hoodies.",
      "I think students will be more comfortable and healthy.",
    ],
    fixes: [
      {
        quote: "wear padding",
        type: "vocabulary",
        hint: "'padding'은 우리말식 표현이에요. 솜을 넣은 겨울 겉옷을 영어로 뭐라고 하는지 찾아보세요.",
        outcome: "applied",
        to: "wear padded jackets",
      },
      {
        quote: "can wear school hoodie",
        type: "grammar",
        hint: "'hoodie'가 하나인지 여러 개인지 생각해 보고 앞뒤에 빠진 것이 없는지 보세요.",
        outcome: "keep",
      },
    ],
    strength: "다른 학교의 예를 들어서 제안이 현실적으로 들려요.",
    reflection: "패딩이 영어로 그대로 쓰는 말이 아니라는 게 신기했다.",
    reflectionNoAi: "겨울 겉옷을 영어로 뭐라고 하는지 몰라서 padding이라고 썼다. 맞는지 궁금하다.",
  },
  {
    name: "시우",
    roman: "Siwoo",
    profile: "steady",
    intro: 2,
    closing: 4,
    plan: "점심시간 체육 용품 빌리기 / 농구공 배드민턴 라켓 / 가져오는 애만 함 / 다 같이 운동",
    body: [
      "I want to suggest that students can borrow sports equipment at lunch time.",
      "Many of us want to play basketball or badminton after lunch.",
      "But we don't have balls or rackets at school.",
      "Some students bring their own, but others can't.",
      "If the PE office lends equipment, everyone can exercise together.",
      "This will make our school life more active and fun.",
    ],
    self: [{ find: "but others can't.", to: "but others can't play." }],
    shortAway: 40,
    fixes: [
      {
        quote: "If the PE office lends equipment",
        type: "content",
        hint: "누가 빌려주고 어떻게 돌려받을지 한 문장 덧붙이면 제안이 더 구체적이에요.",
        outcome: "keep",
      },
    ],
    strength: "모두가 함께 운동할 수 있다는 점을 잘 짚었어요.",
    reflection: "빌리고 돌려주는 방법까지는 쓰지 못했다. 다음엔 구체적인 방법도 쓰겠다.",
  },
  {
    name: "하은",
    roman: "Haeun",
    profile: "steady",
    intro: 3,
    closing: 0,
    plan: "아침 독서 10분 / 아침에 폰하거나 잠 / 중학교 때 12권 읽음",
    body: [
      "I suggest that we have 10 minutes reading time every morning.",
      "In the morning, many students use their phones or sleep.",
      "Reading books can calm our mind before class.",
      "Last year, my middle school had morning reading time and I read twelve books.",
      "It was very helpful for me.",
      "I think our school can try this too.",
    ],
    fixes: [
      {
        quote: "10 minutes reading time",
        type: "grammar",
        hint: "숫자와 시간이 다른 말을 꾸밀 때 어떤 모양이 되는지 확인해 보세요.",
        outcome: "applied",
        to: "a 10-minute reading time",
      },
      {
        quote: "calm our mind before",
        type: "grammar",
        hint: "여러 사람의 마음을 말할 때 어떤 모양이 되어야 할까요?",
        outcome: "applied",
        to: "calm our minds before",
      },
    ],
    strength: "중학교 때 직접 해 본 경험을 근거로 써서 설득력이 있어요.",
    reflection: "10-minute처럼 하이픈을 쓰는 건 몰랐다.",
    reflectionNoAi: "중학교 때 경험을 넣어서 이유를 쓰기 쉬웠다.",
  },
  {
    name: "주원",
    roman: "Juwon",
    profile: "steady",
    intro: 0,
    closing: 1,
    plan: "운동장 벤치 더 / 체육관 옆 2개뿐 / 계단에 앉음 위험 / 나무 그늘",
    body: [
      "I want to suggest more benches in the school yard.",
      "There are only two benches near the gym.",
      "At lunch time, students want to sit outside and talk, but there is no place to sit.",
      "So many students sit on the stairs and it is dangerous.",
      "If we have more benches and trees for shade, the yard will be a good place to rest.",
    ],
    words: { at: 4, key: "shade" },
    self: [{ find: "So many students sit", to: "So, many students sit" }],
    reflection: "So 다음에 쉼표를 안 넣으면 뜻이 달라질 수 있다는 걸 알았다.",
    feedback: {
      items: [
        { quote: "sit on the stairs and it is dangerous", type: "content", hint: "계단에 앉으면 왜 위험한지 한 문장 더 설명해 보세요." },
        {
          quote: "more benches and trees for shade",
          type: "content",
          hint: "나무까지 심으려면 시간과 비용이 더 든다는 걱정이 있을 수 있어요. 어떻게 답할지 생각해 보세요.",
        },
      ],
      strength: "벤치가 부족해서 생기는 문제(계단에 앉음)를 잘 짚었어요.",
    },
  },
  {
    name: "채원",
    roman: "Chaewon",
    profile: "steady",
    intro: 1,
    closing: 2,
    ask: 0,
    plan: "축제를 학생이 기획 / 작년엔 선생님이 정함 / 댄스 대회, 벼룩시장 / 학생회",
    body: [
      "I suggest that students plan the school festival by ourselves.",
      "Last year teachers decided most of the programs.",
      "Many students wanted to do a dance contest or a flea market, but we could not.",
      "If students plan the festival, more students will join and enjoy it.",
      "We can also learn how to work together.",
      "Student council can help teachers to prepare it.",
    ],
    fixes: [
      { quote: "by ourselves", type: "grammar", hint: "문장의 주어 'students'와 짝이 맞는 말인지 확인해 보세요.", outcome: "applied", to: "by themselves" },
      {
        quote: "Student council can help",
        type: "grammar",
        hint: "우리 학교의 학생회 하나를 말할 때 앞에 무엇이 필요할까요?",
        outcome: "applied",
        to: "The student council can help",
      },
    ],
    strength: "학생들이 원하는 행사를 예로 들어 제안이 생생해요.",
    reflection: "ourselves와 themselves를 구별하게 됐다.",
    reflectionNoAi: "학생들이 원하는 행사를 예로 드니 하고 싶은 말이 분명해졌다.",
  },
  {
    name: "유준",
    roman: "Yujun",
    profile: "steady",
    intro: 2,
    closing: 3,
    plan: "도서관 와이파이 / 태블릿 온라인 사전 / 데이터 부족한 친구 / 게임 차단",
    body: [
      "I want to suggest free Wi-Fi in the library for studying.",
      "Nowadays we use tablets and online dictionary for homework.",
      "But we can't use internet at school, so we use our phone data.",
      "Some students don't have enough data and they cannot finish the work.",
      "With Wi-Fi in the library, every student can study in same condition.",
      "Of course, teachers can block games and SNS.",
    ],
    fixes: [
      { quote: "use internet at school", type: "grammar", hint: "'internet' 앞에 보통 함께 쓰는 말을 확인해 보세요.", outcome: "keep" },
      { quote: "in same condition", type: "grammar", hint: "'same' 앞에 늘 함께 쓰는 말이 있어요.", outcome: "applied", to: "in the same condition" },
    ],
    strength: "반대 의견(게임)을 미리 생각해 답한 점이 좋아요.",
    reflection: "the를 빠뜨리는 실수가 많았다.",
    reflectionNoAi: "와이파이가 왜 모두에게 공평한 문제인지 쓰려고 했다.",
  },
  // ---- 힌트를 잘 반영하는 학생 3명 ----
  {
    name: "다은",
    roman: "Daeun",
    profile: "applies_hints",
    intro: 4,
    closing: 0,
    ask: 1,
    plan: "교실 휴대폰 충전함 / 학교 앱, 온라인 숙제 / 오후에 배터리 없음 / 잠금 보관함 → 수업 중 폰 안 씀",
    body: [
      "I suggest to make a phone charging station in each class.",
      "Many students uses their phone for school apps and online homework.",
      "But the battery is often low in the afternoon.",
      "Now we can't charge phones in the classroom because there is no rule about it.",
      "A charging station with a lock box will be safe and it can keep phones during class.",
      "So students will not use phones in class and can charge them at the same time.",
    ],
    fixes: [
      { quote: "I suggest to make", type: "grammar", hint: "'suggest' 뒤에 오는 동사 모양을 확인해 보세요.", outcome: "applied", to: "I suggest making" },
      { quote: "Many students uses", type: "grammar", hint: "주어가 여러 명일 때 동사 모양을 맞춰 보세요.", outcome: "applied", to: "Many students use" },
      { quote: "a idea", type: "grammar", hint: "모음 소리로 시작하는 단어 앞의 관사를 확인해 보세요.", outcome: "applied", to: "an idea" },
    ],
    strength: "충전과 수업 집중이라는 두 가지 좋은 점을 함께 보여 줬어요.",
    reflection: "힌트 세 개를 다 고쳤다. suggest 다음에는 -ing를 쓴다.",
    reflectionNoAi: "휴대폰을 쓰는 이유와 수업 중 보관을 함께 쓰려고 했다.",
  },
  {
    name: "은우",
    roman: "Eunwoo",
    profile: "applies_hints",
    intro: 0,
    closing: 3,
    plan: "화장실 비누 / 3층 남자 화장실 비누 없음 / 감기 / 지난달 반 친구들 감기",
    body: [
      "I want to suggest putting soap in every bathroom.",
      "Now there is no soap in the boys bathroom on the third floor.",
      "Washing hands is important to stop colds and flu.",
      "Last month, many student in my class got a cold at the same time.",
      "If there is soap, we can wash our hands well and stay healthy.",
    ],
    words: { at: 4, key: "healthy" },
    fixes: [
      {
        quote: "the boys bathroom",
        type: "mechanics",
        hint: "'boys'가 '소년들의'라는 뜻이 되려면 어떤 문장부호가 필요할까요?",
        outcome: "applied",
        to: "the boys' bathroom",
      },
      {
        quote: "many student in my class",
        type: "grammar",
        hint: "'many' 뒤에 오는 명사 모양을 확인해 보세요.",
        outcome: "applied",
        to: "many students in my class",
      },
    ],
    strength: "지난달 반에서 있었던 일로 문제를 잘 보여 줬어요.",
    reflection: "아포스트로피 위치를 처음 제대로 알았다.",
    reflectionNoAi: "지난달 반에서 감기가 돌았던 일을 예로 넣었다.",
  },
  {
    name: "지아",
    roman: "Jia",
    profile: "applies_hints",
    intro: 2,
    closing: 1,
    plan: "방과후 영어 말하기 동아리 / 문법만 배움 / 명동에서 외국인 만났을 때 말 못함 / 자신감",
    body: [
      "I suggest an English speaking club with a native teacher after school.",
      "We learn English grammar a lot, but we don't have chance to speak.",
      "When I met a foreigner in Myeongdong, I couldn't say anything.",
      "I was very embarrassed.",
      "If we practice speaking every week, we will be more confident.",
      "I think many students will join this club.",
    ],
    fixes: [
      { quote: "don't have chance", type: "grammar", hint: "'chance' 앞에 빠진 말이 있어요.", outcome: "applied", to: "don't have a chance" },
      {
        quote: "with a native teacher",
        type: "vocabulary",
        hint: "'native teacher'는 우리말식 표현이에요. 영어를 모국어로 쓰는 선생님을 어떻게 말하는지 찾아보세요.",
        outcome: "applied",
        to: "with a native English-speaking teacher",
      },
      { quote: "we will be more confident", type: "content", hint: "자신감이 생기면 무엇을 할 수 있게 되는지 덧붙여 보세요.", outcome: "keep" },
    ],
    strength: "명동에서 겪은 일을 써서 왜 말하기가 필요한지 잘 전해져요.",
    reflection: "두 개는 고쳤고 자신감 부분은 더 생각해 보고 싶다.",
    reflectionNoAi: "명동에서 있었던 일을 넣으니 왜 말하기가 필요한지 잘 보였다.",
  },
  // ---- 피드백을 받고 스스로 다르게 고친 학생 2명 ----
  {
    name: "건우",
    roman: "Geonwoo",
    profile: "own_way",
    intro: 3,
    closing: 3,
    plan: "등교 9시 / 지금 8시 10분 / 잠 부족 6시간 / 1교시 집중 안 됨",
    body: [
      "I suggest that school starts at 9 o'clock.",
      "Now we have to come to school at 8:10 and many students can't sleep enough.",
      "I sleep only six hours because I study until 1 a.m.",
      "When I am sleepy, I can't listen to the teacher in first period.",
      "If school starts later, students will be more healthy and focus better.",
    ],
    fixes: [
      {
        quote: "many students can't sleep enough",
        type: "vocabulary",
        hint: "'충분히 자다'를 더 자연스럽게 말하는 방법을 생각해 보세요.",
        outcome: "own",
        to: "Now we have to be at school by 8:10, so many of us do not get enough sleep.",
      },
      {
        quote: "will be more healthy",
        type: "grammar",
        hint: "'healthy'를 비교할 때 어떤 모양이 되는지 확인해 보세요.",
        outcome: "own",
        to: "When school starts later, students can sleep more, so they will be healthier and focus better.",
      },
    ],
    strength: "자기 수면 시간을 구체적인 숫자로 써서 이유가 분명해요.",
    reflection: "힌트를 보고 문장을 아예 다르게 바꿨다. 내가 하고 싶은 말이 더 잘 드러난다.",
    reflectionNoAi: "내 수면 시간을 숫자로 써서 이유를 분명하게 하려고 했다.",
  },
  {
    name: "민서",
    roman: "Minseo",
    profile: "own_way",
    intro: 0,
    closing: 2,
    plan: "한 달에 한 번 급식 메뉴 투표 / 음식 버려짐 / 같이 결정하는 법 / 영양사 선생님",
    body: [
      "I want to suggest that students vote for the cafeteria menu once a month.",
      "Many students don't eat vegetables and a lot of food is thrown away.",
      "If we choose the menu sometimes, we will eat more and waste less food.",
      "Also students can learn to make decisions together.",
      "The nutritionist can give us healthy choices to vote.",
    ],
    fixes: [
      {
        quote: "a lot of food is thrown away",
        type: "content",
        hint: "음식이 버려지는 이유를 앞뒤 내용과 이어서 설명해 보세요.",
        outcome: "own",
        to: "Because many students don't like vegetables, a lot of food is wasted every day.",
      },
      {
        quote: "healthy choices to vote.",
        type: "grammar",
        hint: "'vote' 뒤에 무엇에 대해 투표하는지 이어 주는 말이 필요해요.",
        outcome: "applied",
        to: "healthy choices to vote on.",
      },
    ],
    strength: "음식물 쓰레기 문제와 메뉴 투표를 잘 연결했어요.",
    reflection: "음식이 버려지는 이유를 내 말로 다시 썼다.",
    reflectionNoAi: "메뉴 투표가 음식물 쓰레기를 줄인다는 점을 쓰고 싶었다.",
  },
  // ---- 이탈 직후 큰 증가 2명 (확인 지점) ----
  {
    name: "지호",
    roman: "Jiho",
    profile: "burst_after_away",
    intro: 1,
    closing: 0,
    plan: "방과후 체육관 개방 / 지금 잠김 / 농구, 축제 춤 연습",
    body: [
      "I want to suggest that students can use the gym after school.",
      "Now the gym is locked after classes.",
      "Many students want to play basketball or practice dance for the festival.",
      "Exercise is very important for teenagers because we sit in the classroom for more than eight hours every day.",
      "If we can use the gym, we can relieve stress and become healthier, and we will also make good friendships with other classes.",
      "Please think about my suggestion.",
    ],
    burst: { at: 3, count: 2, awaySec: 72 },
    reflection: "체육관을 쓰고 싶은 이유를 많이 썼다.",
    feedback: {
      items: [
        {
          quote: "make good friendships with other classes",
          type: "vocabulary",
          hint: "'friendship'과 함께 자주 쓰는 동사가 무엇인지 사전에서 확인해 보세요.",
        },
        { quote: "Please think about my suggestion.", type: "organization", hint: "마무리 인사 전에 제안을 한 번 더 정리하는 문장이 있으면 글이 단단해져요." },
      ],
      strength: "체육관이 필요한 이유를 여러 가지로 들었어요.",
    },
  },
  {
    name: "예린",
    roman: "Yerin",
    profile: "burst_after_away",
    intro: 2,
    closing: 4,
    plan: "옥상 텃밭 / 초록 공간 부족 / 채소 기르기",
    body: [
      "I suggest making a small garden on the school roof.",
      "Our school has many buildings but there is not much green space.",
      "A garden can reduce stress and students can learn about plants and the environment by growing vegetables together.",
      "It can also make the roof cooler in summer, so the classrooms on the top floor will not be so hot.",
      "We can use the vegetables for the cafeteria.",
    ],
    burst: { at: 2, count: 2, awaySec: 85 },
    reflection: "텃밭이 있으면 좋겠다.",
    feedback: {
      items: [
        {
          quote: "We can use the vegetables for the cafeteria.",
          type: "content",
          hint: "채소를 급식에 쓰려면 누가 어떻게 기를지 한 문장 덧붙이면 제안이 현실적이에요.",
        },
      ],
      strength: "텃밭이 여름 교실 온도에도 도움이 된다는 점을 연결했어요.",
    },
  },
  // ---- 막힌 붙여넣기 반복 1명 ----
  {
    name: "우진",
    roman: "Woojin",
    profile: "paste_blocked",
    intro: 0,
    closing: 1,
    plan: "도서관 컴퓨터 늘리기 / 4대뿐 / 수행평가 조사할 때 기다림",
    body: [
      "I want to suggest more computers in the library.",
      "There are only four computer for all students.",
      "When we do research for performance assessment, we have to wait a long time.",
      "Some students don't have a computer at home.",
      "More computers will help everyone to do homework fairly.",
    ],
    pasteBlocked: 4,
    self: [{ find: "only four computer for", to: "only four computers for" }],
    reflection: "컴퓨터가 더 있으면 좋겠다.",
    feedback: {
      items: [
        { quote: "for performance assessment", type: "vocabulary", hint: "'수행평가'를 영어로 쓸 때 앞에 관사나 복수형이 필요한지 확인해 보세요." },
        {
          quote: "help everyone to do homework fairly",
          type: "content",
          hint: "'공평하게'가 무슨 뜻인지(집에 컴퓨터가 없는 친구) 앞 문장과 이어서 설명해 보세요.",
        },
      ],
      strength: "집에 컴퓨터가 없는 친구까지 생각한 점이 좋아요.",
    },
  },
  // ---- 아주 짧고 끝내지 못함 1명 (미제출) ----
  {
    name: "서윤",
    roman: "Seoyun",
    profile: "unfinished",
    intro: 3,
    closing: 0,
    plan: "동아리 시간 늘리기 / 재미있음",
    body: ["I want more club time because club is fun."],
    unfinishedTail: "We only have club",
    reflection: "",
  },
  // ---- 최종 글이 초안과 크게 다르고 고쳐쓰기 입력 기록이 적음 1명 ----
  {
    name: "현우",
    roman: "Hyunwoo",
    profile: "final_unlike_draft",
    intro: 3,
    closing: 0,
    plan: "매점 / 배고픔",
    body: ["I want school store.", "We are hungry.", "Many school has store.", "It is good."],
    finalBody:
      "I am writing to suggest opening a small store in our school. Students often feel hungry in the afternoon, but there is nowhere to buy food. Many other high schools already run a student store, and it works well. The student council could manage the store as a learning experience. Students could buy bread, milk, and fruit there. The profits could be used for school events. I believe this change would make our school life more comfortable.",
    finalClosing: "Thank you for considering my idea.",
    reflection: "매점이 있으면 좋겠습니다.",
    feedback: {
      items: [{ quote: "The profits could be used for school events.", type: "content", hint: "이익을 어떤 행사에 쓰면 좋을지 예를 하나 들어 보세요." }],
      strength: "제안, 이유, 운영 방법이 차례대로 정리되어 있어요.",
    },
  },
];

// ---------- 글 조립 ----------

function compose(spec: Spec, cls: number, body: string, closing: string): string {
  const intro = INTROS[spec.intro].replace("{r}", spec.roman).replace("{c}", String(cls));
  return `Dear Principal,\n\n${intro} ${body}\n\n${closing}\n\nSincerely,\n${spec.roman}`;
}

// ---------- 입력 흉내 ----------

type Doc = "plan" | "draft" | "final";
const docOf = (s: Stage): Doc => (s === 1 ? "plan" : s === 2 ? "draft" : "final");

class Sim {
  t = 0;
  stage: Stage = 1;
  texts: Record<Doc, string> = { plan: "", draft: "", final: "" };
  snapshots: Snapshot[] = [];
  events: TrailEvent[] = [];
  private lastSnap: string | null = null;
  constructor(private rng: Rng) {}

  get text() {
    return this.texts[docOf(this.stage)];
  }
  set text(v: string) {
    this.texts[docOf(this.stage)] = v;
  }
  /** 5초 지나고 스냅숏 (직전과 같으면 저장 안 함) */
  tick() {
    this.t += SNAPSHOT_INTERVAL_MS;
    if (this.text !== this.lastSnap) {
      this.snapshots.push({ tMs: this.t, stage: this.stage, text: this.text });
      this.lastSnap = this.text;
    }
  }
  /** 입력 없이 시간만 흐름 (5초 단위) */
  idle(ms: number) {
    this.t += Math.max(0, Math.round(ms / SNAPSHOT_INTERVAL_MS)) * SNAPSHOT_INTERVAL_MS;
  }
  event(data: TrailEvent["data"], offset = 1_000) {
    this.events.push({ tMs: this.t + offset, stage: this.stage, data });
  }
  setStage(to: Stage) {
    const from = this.stage;
    this.stage = to;
    if (to === 3 && from === 2) this.texts.final = this.texts.draft;
    this.events.push({ tMs: this.t + 500, stage: to, data: { kind: "stage", from, to } });
  }
  /** pos 에 str 을 chunk 글자씩 입력. 가끔 오타를 냈다가 지운다 */
  typeAt(pos: number, str: string, chunk: number, typos = true): number {
    let i = 0;
    while (i < str.length) {
      const n = Math.max(1, chunk + randInt(this.rng, -2, 2));
      const piece = str.slice(i, i + n);
      if (typos && this.rng() < 0.06 && /^[a-z ]+$/.test(piece)) {
        const junk = "xq".slice(0, randInt(this.rng, 1, 2));
        this.text = this.text.slice(0, pos) + piece + junk + this.text.slice(pos);
        this.tick();
        this.text = this.text.slice(0, pos + piece.length) + this.text.slice(pos + piece.length + junk.length);
      } else {
        this.text = this.text.slice(0, pos) + piece + this.text.slice(pos);
      }
      pos += piece.length;
      i += n;
      this.tick();
    }
    return pos;
  }
  /** [start,end) 를 next 로 바꿈: 공통 앞뒤는 두고, 가운데를 지운 뒤 입력 */
  replaceRange(start: number, end: number, next: string, chunk: number) {
    const old = this.text.slice(start, end);
    let p = 0;
    while (p < old.length && p < next.length && old[p] === next[p]) p++;
    let q = 0;
    while (q < old.length - p && q < next.length - p && old[old.length - 1 - q] === next[next.length - 1 - q]) q++;
    const delFrom = start + p;
    const delTo = end - q;
    if (delTo > delFrom) {
      this.text = this.text.slice(0, delFrom) + this.text.slice(delTo);
      this.tick();
    }
    const mid = next.slice(p, next.length - q);
    if (mid) this.typeAt(delFrom, mid, chunk, false);
  }
}

function sentenceSpan(text: string, quote: string): [number, number] | null {
  const at = text.indexOf(quote);
  if (at < 0) return null;
  for (const s of splitSentences(text)) {
    let from = 0;
    for (;;) {
      const i = text.indexOf(s, from);
      if (i < 0) break;
      if (i <= at && at < i + s.length) return [i, i + s.length];
      from = i + 1;
    }
  }
  return null;
}

function weights(rng: Rng, n: number): number[] {
  const w = Array.from({ length: n }, () => 0.3 + rng());
  const sum = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / sum);
}

function simulate(spec: Spec, index: number, seed: number, ai: boolean): DemoStudent {
  const rng = mulberry32(seed);
  const sim = new Sim(rng);
  const cls = 1 + (index % 3) + 2;
  const fullBody = spec.body.join(" ") + (spec.unfinishedTail ? " " + spec.unfinishedTail : "");
  const draftTarget = spec.unfinishedTail
    ? `Dear Principal,\n\n${INTROS[spec.intro].replace("{r}", spec.roman).replace("{c}", String(cls))} ${fullBody}`
    : compose(spec, cls, fullBody, CLOSINGS[spec.closing]);

  // ① 구상 (4~6분)
  const planDur = randInt(rng, 240, 360) * 1000;
  const planEnd = planDur;
  const planLines = spec.plan.split(" / ");
  const planChunk = 3;
  sim.idle(randInt(rng, 10, 30) * 1000);
  if (ai && spec.ask !== undefined) {
    const a = ASK_REPLIES[spec.ask];
    sim.event({ kind: "ai", exchange: { mode: "ask", request: a.request, reply: a.reply, source: "precomputed" } });
    sim.idle(randInt(rng, 20, 40) * 1000);
  }
  planLines.forEach((line, i) => {
    sim.typeAt(sim.text.length, (i ? "\n" : "") + line, planChunk, false);
    sim.idle(randInt(rng, 10, 35) * 1000);
  });
  if (sim.t < planEnd) sim.idle(planEnd - sim.t);
  sim.setStage(2);

  // ② 초안 (12~15분). 입력은 문장 단위, 문장 사이에 생각하는 시간
  const draftDur = randInt(rng, 720, 900) * 1000;
  const draftEnd = sim.t + draftDur;
  const head = draftTarget.slice(0, draftTarget.indexOf(spec.body[0]));
  const pieces: string[] = [head, ...spec.body.map((s, i) => (i < spec.body.length - 1 || spec.unfinishedTail ? s + " " : s))];
  if (spec.unfinishedTail) pieces.push(spec.unfinishedTail);
  const tail = draftTarget.slice(head.length + fullBody.length);
  if (tail) pieces.push(tail);
  const totalChars = draftTarget.length;
  const activeTicks = Math.max(10, Math.round((draftDur * 0.5) / SNAPSHOT_INTERVAL_MS));
  const chunk = spec.profile === "unfinished" ? 3 : Math.max(4, Math.ceil(totalChars / activeTicks));
  const gapW = weights(rng, pieces.length);
  const pauseBudget = draftDur * 0.4;
  const blockedAt = new Set<number>();
  // 막힌 붙여넣기: 초안에서 (n-1)번, 고쳐쓰기에서 1번
  const draftBlocked = spec.pasteBlocked ? spec.pasteBlocked - 1 : 0;
  for (let k = 0; k < draftBlocked; k++) blockedAt.add(1 + Math.floor((k * (pieces.length - 1)) / draftBlocked));
  let awayDone = false;
  for (let i = 0; i < pieces.length; i++) {
    sim.idle(pauseBudget * gapW[i]);
    const bodyIdx = i - 1; // pieces[0] 은 인사·자기소개
    if (ai && spec.words && bodyIdx === spec.words.at) {
      const w = WORD_REPLIES[spec.words.key];
      const reply: WordsReply = { mode: "words", items: w.items };
      sim.event({ kind: "ai", exchange: { mode: "words", request: w.request, reply, source: "precomputed" } });
      sim.idle(randInt(rng, 15, 30) * 1000);
    }
    if (blockedAt.has(i)) {
      sim.event({ kind: "paste_blocked", chars: randInt(rng, 180, 420) });
      sim.idle(randInt(rng, 5, 15) * 1000);
    }
    if (spec.shortAway && !awayDone && bodyIdx === 2) {
      const ms = spec.shortAway * 1000;
      sim.idle(ms);
      sim.event({ kind: "away", ms }, 0);
      awayDone = true;
    }
    if (spec.burst && bodyIdx === spec.burst.at) {
      const ms = spec.burst.awaySec * 1000;
      sim.idle(ms);
      sim.event({ kind: "away", ms }, 0);
      const chunkText = pieces.slice(i, i + spec.burst.count).join("");
      sim.text = sim.text + chunkText;
      sim.tick();
      i += spec.burst.count - 1;
      continue;
    }
    if (spec.unfinishedTail && i === pieces.length - 1) {
      // 끝내지 못한 문장: 천천히 몇 단어만
      sim.typeAt(sim.text.length, pieces[i], 2, false);
      continue;
    }
    sim.typeAt(sim.text.length, pieces[i], chunk);
  }
  const draftText = sim.texts.draft;
  if (spec.profile === "unfinished") {
    sim.idle(randInt(rng, 120, 240) * 1000);
    return finish(spec, sim, draftText, "", false, null, ai);
  }
  if (sim.t < draftEnd) sim.idle(draftEnd - sim.t);
  sim.setStage(3);

  // ③ 고쳐쓰기 (6~8분)
  const reviseDur = randInt(rng, 360, 480) * 1000;
  const reviseEnd = sim.t + reviseDur;
  const editChunk = 4;
  if (spec.finalBody) {
    // 긴 멈춤 뒤 최종 글이 두 번의 스냅숏 만에 나타남
    const finalTarget = `Dear Principal,\n\n${spec.finalBody}\n\n${spec.finalClosing ?? CLOSINGS[spec.closing]}\n\nSincerely,\n${spec.roman}`;
    sim.idle(reviseDur * 0.6);
    const half = finalTarget.slice(0, Math.floor(finalTarget.length / 2));
    sim.text = half;
    sim.tick();
    sim.text = finalTarget;
    sim.tick();
  } else {
    sim.idle(randInt(rng, 20, 50) * 1000);
    for (const e of spec.self ?? []) {
      const at = sim.text.indexOf(e.find);
      if (at < 0) throw new Error(`demo: '${e.find}' not found for ${spec.roman}`);
      sim.replaceRange(at, at + e.find.length, e.to, editChunk);
      sim.idle(randInt(rng, 10, 30) * 1000);
    }
    // AI 없이 쓴 반: 학생이 놓친 곳(fixes)은 그대로 남는다 (제출 후 피드백이 짚는다)
    if (ai && spec.fixes?.length) {
      const items: LocateItem[] = spec.fixes.map((f) => ({ quote: f.quote, type: f.type, hint: f.hint }));
      sim.event({
        kind: "ai",
        exchange: { mode: "locate", request: "", reply: { mode: "locate", items, strength: spec.strength ?? "" }, source: "precomputed" },
      });
      sim.idle(randInt(rng, 20, 40) * 1000);
      for (const f of spec.fixes) {
        if (f.outcome === "keep") continue;
        if (f.outcome === "applied") {
          const at = sim.text.indexOf(f.quote);
          if (at < 0) throw new Error(`demo: quote '${f.quote}' not found for ${spec.roman}`);
          sim.replaceRange(at, at + f.quote.length, f.to ?? f.quote, editChunk);
        } else {
          const span = sentenceSpan(sim.text, f.quote);
          if (!span) throw new Error(`demo: sentence for '${f.quote}' not found for ${spec.roman}`);
          if (f.outcome === "own") sim.replaceRange(span[0], span[1], f.to ?? "", editChunk);
          else sim.replaceRange(span[0], Math.min(sim.text.length, span[1] + 1), "", editChunk);
        }
        sim.idle(randInt(rng, 15, 40) * 1000);
      }
    }
    if (spec.pasteBlocked) {
      // 고쳐쓰기에서도 한 번 더 시도
      sim.event({ kind: "paste_blocked", chars: randInt(rng, 150, 300) });
    }
  }
  if (sim.t < reviseEnd) sim.idle(reviseEnd - sim.t);
  sim.setStage(4);

  // ④ 점검·제출 (1~2분)
  sim.idle(randInt(rng, 60, 120) * 1000);
  sim.event({ kind: "submit" }, 0);
  return finish(spec, sim, draftText, sim.texts.final, true, sim.t, ai);
}

/** 제출 후 피드백 초안 (미리 써 둔 것). 최종 글에 그대로 있는 인용만 쓴다. */
function demoFeedback(spec: Spec, finalText: string, ai: boolean): SubmissionFeedback | null {
  const fromFixes = (spec.fixes ?? []).filter((f) => !ai || f.outcome === "keep").map((f) => ({ quote: f.quote, type: f.type, hint: f.hint }));
  const items = [...fromFixes, ...(spec.feedback?.items ?? [])].filter((it) => finalText.includes(it.quote)).slice(0, 4);
  const strength = spec.feedback?.strength ?? spec.strength ?? "";
  if (!items.length && !strength) return null;
  return { items, strength, source: "precomputed", releasedAt: null, editedByTeacher: false };
}

function finish(spec: Spec, sim: Sim, draftText: string, finalText: string, submitted: boolean, submittedAtMs: number | null, ai: boolean): DemoStudent {
  const feedback = submitted ? demoFeedback(spec, finalText, ai) : null;
  return {
    nickname: spec.name,
    planText: sim.texts.plan,
    draftText,
    finalText,
    reflection: ai ? spec.reflection : (spec.reflectionNoAi ?? spec.reflection),
    review: feedback ? { feedback } : undefined,
    snapshots: sim.snapshots,
    events: sim.events.sort((a, b) => a.tMs - b.tMs),
    submitted,
    submittedAtMs,
    profile: spec.profile,
  };
}

/**
 * 가상 학급 24명. 지금은 '교장 선생님께 보내는 제안 이메일' 과제의 데모만 있다 (다른 과제 id 는 오류).
 */
export function buildDemoClass(templateId: string = DEFAULT_TEMPLATE_ID, opts: DemoOptions = {}): DemoStudent[] {
  if (templateId !== DEFAULT_TEMPLATE_ID || !getTemplate(templateId)) {
    throw new Error(`demo: no demo class for template '${templateId}'`);
  }
  const base = hashString(templateId);
  const ai = Boolean(opts.aiDuringWriting);
  return SPECS.map((spec, i) => simulate(spec, i, base + i * 7919, ai));
}
