// 쓰기 발자국: 고1 영어 쓰기 수행평가 예시 과제 3개 (직접 만든 과제). 교사가 고쳐 쓸 수 있는 출발점이다.
import { DEFAULT_POLICY } from "./policy";
import type { AiPolicy, RubricCriterion } from "./types";

export interface WriteTemplate {
  id: string;
  title: string;
  gradeLabel: "고등학교 1학년";
  prompt: string;
  minWords: number;
  maxWords: number;
  timeLimitMin: number;
  rubric: RubricCriterion[];
  policy: AiPolicy;
  /** 교사용 메모 (학생에게 보이지 않음) */
  teacherNote: string;
}

/** 과제와 상관없이 쓸 수 있는 기본 루브릭 (3기준 × 3단계) */
export const DEFAULT_RUBRIC: RubricCriterion[] = [
  {
    id: "c1",
    name: "과제 수행",
    levels: [
      { level: 3, descriptor: "과제가 요구한 내용을 모두 다루고, 주장이나 중심 내용마다 구체적인 이유나 예가 있다. 단어 수 조건을 지켰다." },
      { level: 2, descriptor: "과제가 요구한 내용을 대부분 다루지만, 이유나 예가 한두 곳에서 짧거나 일반적이다." },
      { level: 1, descriptor: "과제가 요구한 내용 중 빠진 것이 있거나, 이유·예 없이 주장만 있다. 단어 수가 크게 모자란다." },
    ],
  },
  {
    id: "c2",
    name: "구성과 연결",
    levels: [
      { level: 3, descriptor: "처음·가운데·끝이 분명하고, 연결어(because, for example, however 등)를 알맞게 써서 문장이 자연스럽게 이어진다." },
      { level: 2, descriptor: "순서는 알아볼 수 있지만, 연결어가 같은 것만 반복되거나 문장 사이가 한두 곳에서 끊긴다." },
      { level: 1, descriptor: "문장이 나열되어 있어 흐름을 따라가기 어렵다. 연결어가 거의 없거나 뜻에 맞지 않게 쓰였다." },
    ],
  },
  {
    id: "c3",
    name: "언어 사용",
    levels: [
      { level: 3, descriptor: "시제, 주어와 동사의 수 일치, 관사·복수형이 대부분 맞고, 틀린 곳이 있어도 뜻 전달에 지장이 없다. 과제에 맞는 어휘를 쓴다." },
      { level: 2, descriptor: "시제·수 일치·관사 오류가 여러 번 보이지만 뜻은 대부분 전달된다. 쉬운 어휘를 반복해서 쓴다." },
      { level: 1, descriptor: "오류가 많아 여러 문장에서 뜻을 알기 어렵다. 문장이 끝나지 않고 이어지거나(run-on) 우리말 어순이 그대로 드러난다." },
    ],
  },
];

export const WRITE_TEMPLATES: WriteTemplate[] = [
  {
    id: "email-principal",
    title: "교장 선생님께 보내는 제안 이메일",
    gradeLabel: "고등학교 1학년",
    prompt:
      "Write an email to your principal. Suggest ONE change that would make our school better. Explain why the change is needed and how it would help students. Use 80–120 words.\n" +
      "(안내: 교장 선생님께 학교를 더 좋게 만들 변화 한 가지를 제안하는 이메일을 쓰세요. 왜 필요한지, 학생에게 어떤 도움이 되는지 이유를 들어 설명합니다. 인사와 맺음말을 넣으세요.)",
    minWords: 80,
    maxWords: 120,
    timeLimitMin: 35,
    rubric: [
      {
        id: "c1",
        name: "과제 수행",
        levels: [
          { level: 3, descriptor: "바꾸고 싶은 점 한 가지를 분명히 제안하고, 필요한 이유와 학생에게 주는 도움을 각각 구체적인 예와 함께 쓴다." },
          { level: 2, descriptor: "제안은 분명하지만 이유나 도움 중 하나가 짧거나 '좋다', '편하다'처럼 일반적이다." },
          { level: 1, descriptor: "무엇을 바꾸자는 것인지 분명하지 않거나, 여러 가지를 나열만 하고 이유가 없다." },
        ],
      },
      {
        id: "c2",
        name: "구성과 연결",
        levels: [
          { level: 3, descriptor: "인사 → 자기소개와 제안 → 이유 → 맺음말의 이메일 형식을 갖추고, 연결어로 이유를 자연스럽게 잇는다." },
          { level: 2, descriptor: "이메일 형식은 갖췄지만 인사나 맺음말 중 하나가 빠졌거나, 이유 사이 연결이 어색하다." },
          { level: 1, descriptor: "이메일 형식이 드러나지 않고 문장이 순서 없이 나열되어 있다." },
        ],
      },
      {
        id: "c3",
        name: "언어 사용",
        levels: [
          { level: 3, descriptor: "제안하는 표현(I suggest, It would be better if 등)과 공손한 말투를 쓰고, 시제·수 일치·관사 오류가 드물다." },
          { level: 2, descriptor: "뜻은 통하지만 시제·수 일치·관사 오류가 여러 번 보이고, 명령하듯 말하는 문장이 있다." },
          { level: 1, descriptor: "오류가 많아 여러 문장에서 뜻을 알기 어렵거나, 우리말 표현을 그대로 옮긴 문장이 많다." },
        ],
      },
    ],
    policy: DEFAULT_POLICY,
    teacherNote:
      "구상 단계에서 '무엇을 바꿀지 한 가지'를 고르게 하는 것이 가장 중요합니다. 초안은 단어 찾기만, 고쳐쓰기는 문제 위치 피드백만 열어 두었습니다.",
  },
  {
    id: "opinion-seats",
    title: "의견 글: 자리를 스스로 정해도 될까?",
    gradeLabel: "고등학교 1학년",
    prompt:
      "Should students be allowed to choose their own seats in the classroom? Write a paragraph that gives your opinion. Support it with at least two reasons and one example from your school life. Use 100–140 words.\n" +
      "(안내: 교실 자리를 학생이 스스로 정해도 되는지 자기 의견을 쓰세요. 이유 두 가지 이상과 학교생활에서 겪은 예 하나를 넣습니다.)",
    minWords: 100,
    maxWords: 140,
    timeLimitMin: 35,
    rubric: [
      {
        id: "c1",
        name: "과제 수행",
        levels: [
          { level: 3, descriptor: "찬성·반대 의견이 첫 부분에 분명하고, 이유 두 가지와 자기 학교생활의 예가 모두 있다." },
          { level: 2, descriptor: "의견은 분명하지만 이유가 하나뿐이거나 예가 자기 경험이 아닌 일반적인 이야기다." },
          { level: 1, descriptor: "의견이 무엇인지 분명하지 않거나, 이유와 예가 없다." },
        ],
      },
      {
        id: "c2",
        name: "구성과 연결",
        levels: [
          { level: 3, descriptor: "의견 → 이유1 → 이유2 → 예 → 마무리 순서가 분명하고, First, Also, For example, In conclusion 같은 연결어를 알맞게 쓴다." },
          { level: 2, descriptor: "순서는 알아볼 수 있으나 마무리 문장이 없거나 연결어가 한두 개뿐이다." },
          { level: 1, descriptor: "이유와 예가 섞여 있어 글의 흐름을 따라가기 어렵다." },
        ],
      },
      {
        id: "c3",
        name: "언어 사용",
        levels: [
          { level: 3, descriptor: "의견 표현(I think, In my opinion)과 이유 표현(because, so)을 바르게 쓰고, 시제·수 일치 오류가 드물다." },
          { level: 2, descriptor: "뜻은 통하지만 오류가 여러 번 보이고 같은 표현을 반복한다." },
          { level: 1, descriptor: "오류가 많아 여러 문장에서 뜻을 알기 어렵다." },
        ],
      },
    ],
    policy: {
      stages: {
        "1": { modes: ["ask"], maxRequests: 3 },
        "2": { modes: ["words"], maxRequests: 3 },
        "3": { modes: ["locate"], maxRequests: 2 },
      },
      paste: "block",
    },
    teacherNote:
      "찬반이 갈리는 주제라 정답이 없습니다. 의견보다 이유와 예가 자기 경험에서 나왔는지를 구술 확인 때 물어보면 좋습니다.",
  },
  {
    id: "experience-difficulty",
    title: "경험 글: 어려움을 이겨 낸 때",
    gradeLabel: "고등학교 1학년",
    prompt:
      "Write about a time when you faced a difficulty and overcame it. Describe what happened, how you felt, what you did, and what you learned. Use the past tense. Use 90–130 words.\n" +
      "(안내: 어려움을 겪고 이겨 낸 경험을 쓰세요. 무슨 일이 있었는지, 어떤 기분이었는지, 어떻게 했는지, 무엇을 배웠는지를 과거 시제로 씁니다.)",
    minWords: 90,
    maxWords: 130,
    timeLimitMin: 35,
    rubric: [
      {
        id: "c1",
        name: "과제 수행",
        levels: [
          { level: 3, descriptor: "있었던 일, 느낌, 한 행동, 배운 점 네 가지가 모두 있고, 언제·어디서 같은 구체적인 내용이 들어 있다." },
          { level: 2, descriptor: "네 가지 중 하나가 빠졌거나, 배운 점이 '열심히 하자'처럼 일반적이다." },
          { level: 1, descriptor: "무슨 일이 있었는지만 쓰고 느낌·행동·배운 점이 거의 없다." },
        ],
      },
      {
        id: "c2",
        name: "구성과 연결",
        levels: [
          { level: 3, descriptor: "시간 순서가 분명하고 At first, Then, After that, Finally 같은 말로 사건을 자연스럽게 잇는다." },
          { level: 2, descriptor: "시간 순서는 알 수 있지만 and then만 반복하거나 한두 곳에서 순서가 헷갈린다." },
          { level: 1, descriptor: "사건 순서를 알기 어렵다." },
        ],
      },
      {
        id: "c3",
        name: "언어 사용",
        levels: [
          { level: 3, descriptor: "과거 시제를 대부분 바르게 쓰고(불규칙 동사 포함), 느낌을 나타내는 형용사를 알맞게 쓴다." },
          { level: 2, descriptor: "현재와 과거 시제가 여러 번 섞이지만 뜻은 통한다." },
          { level: 1, descriptor: "시제 오류와 문장 구조 오류가 많아 뜻을 알기 어렵다." },
        ],
      },
    ],
    policy: {
      stages: {
        "1": { modes: ["ask", "words"], maxRequests: 3 },
        "2": { modes: [], maxRequests: 0 },
        "3": { modes: ["locate"], maxRequests: 2 },
      },
      paste: "block",
    },
    teacherNote:
      "개인 경험이라 학생이 말하기 꺼리는 일이 있을 수 있습니다. 작은 어려움(시험, 운동, 이사 등)도 괜찮다고 미리 알려 주세요. 초안 단계는 AI를 꺼 두었습니다.",
  },
];

export const DEFAULT_TEMPLATE_ID = "email-principal";

export function getTemplate(id: string): WriteTemplate | undefined {
  return WRITE_TEMPLATES.find((t) => t.id === id);
}
