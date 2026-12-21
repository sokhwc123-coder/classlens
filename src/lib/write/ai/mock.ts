import type { CoachReply, LocateItem, WordItem } from "../types";
import type { CoachContext, VivaContext, VivaDraft, WriteAiProvider } from "./provider";

/**
 * 테스트·체험 전용 규칙 기반 공급자 (AI 아님).
 * AI_PROVIDER=mock 이거나 데모 과제에서 방문자가 도움을 요청할 때 쓴다. 화면에는 "체험용 예시 응답 (AI 아님)".
 * 결정론적이며, 학생 글에서 그대로 잘라 낸 인용과 한국어 문장만 만든다 (새 영어 문장을 만들지 않는다).
 */
export class MockWriteProvider implements WriteAiProvider {
  readonly name = "mock" as const;
  readonly model = "rule-based-mock";

  async coach(ctx: CoachContext): Promise<{ reply: CoachReply; usage: { inputTokens: number; outputTokens: number } }> {
    const usage = { inputTokens: 0, outputTokens: 0 };
    if (ctx.mode === "ask") return { reply: mockAsk(ctx), usage };
    if (ctx.mode === "locate") return { reply: mockLocate(ctx.studentText), usage };
    return { reply: { mode: "words", items: mockWords(ctx.question) }, usage };
  }

  async viva(ctx: VivaContext): Promise<{ questions: VivaDraft[]; usage: { inputTokens: number; outputTokens: number } }> {
    const sents = sentences(ctx.finalText).filter((s) => wordCount(s) >= 4);
    const byLen = [...sents].sort((a, b) => wordCount(b) - wordCount(a));
    const picked: string[] = [];
    for (const s of [...sents.filter((s) => LINKERS.test(s)), ...byLen]) {
      if (!picked.includes(s)) picked.push(s);
      if (picked.length === 3) break;
    }
    const questions = picked.map((quote, i) => ({
      quote,
      question: ["이 문장에서 하고 싶었던 말을 우리말로 설명해 볼래요?", "이 문장을 쓸 때 왜 이 단어를 골랐나요? 다른 말로 바꾼다면?", "이 생각의 이유나 예를 하나 더 말해 볼래요?"][i]!,
      lookFor: ["문장 뜻을 자기 말로 설명하는지", "단어 선택의 이유나 비슷한 다른 표현을 말하는지", "글에 쓴 내용과 이어지는 이유·예를 말하는지"][i]!,
    }));
    return { questions, usage: { inputTokens: 0, outputTokens: 0 } };
  }
}

const LINKERS = /\b(because|however|although|so|therefore|but|also|first|second|finally|for example)\b/i;

function sentences(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
function wordCount(s: string) {
  return (s.match(/[A-Za-z0-9’']+/g) ?? []).length;
}
/** 인용용으로 앞 단어 몇 개만 (원문 부분 문자열 유지) */
function head(s: string, maxWords = 8): string {
  const m = s.match(new RegExp(`^\\s*(?:\\S+\\s+){0,${maxWords - 1}}\\S+`));
  return (m ? m[0] : s).trim();
}

function mockAsk(ctx: CoachContext): CoachReply {
  const text = ctx.studentText.trim();
  const qs: string[] = [];
  if (!text) {
    qs.push("이 과제에서 내가 가장 하고 싶은 말은 한 문장으로 무엇인가요?");
    qs.push("그렇게 생각하게 된 나의 경험이 있나요?");
  } else {
    qs.push("지금 쓴 내용 중 가장 중요한 생각은 무엇인가요? 그 이유를 하나 더 떠올려 볼까요?");
    if (!/\b(because|so|for example)\b|때문|예를 들/i.test(text)) qs.push("읽는 사람이 '왜?'라고 물으면 어떤 예나 이유로 답할 수 있을까요?");
    else qs.push("글을 읽을 사람은 누구인가요? 그 사람이 가장 궁금해할 점은 무엇일까요?");
  }
  qs.push("처음-가운데-끝에 각각 어떤 내용을 둘지 순서를 정해 볼까요?");
  return { mode: "ask", questions: qs.slice(0, 3) };
}

function mockLocate(text: string): CoachReply {
  const items: LocateItem[] = [];
  const sents = sentences(text);
  for (const s of sents) {
    if (items.length >= 3) break;
    if (/(^|\s)i(\s|')/.test(s)) {
      const q = s.match(/(^|\s)(i)(\s|')/);
      if (q) {
        items.push({ quote: head(s, 6), type: "mechanics", hint: "나를 뜻하는 단어가 어떻게 쓰였는지, 대문자 규칙을 확인해 보세요." });
        continue;
      }
    }
    // 고1 쓰기에서 자주 나오는 오류 몇 가지 (테스트·체험용 규칙. 실제 AI 를 흉내 내지 않는다)
    const common: [RegExp, LocateItem["type"], string][] = [
      [/\b(students|people|children|teachers|we|they|many \w+s)\s+(has|is|was|does)\b/i, "grammar", "주어가 여러 명일 때 동사의 모양이 맞는지 확인해 보세요."],
      [/\b(am|is|are)\s+agree\b/i, "grammar", "'agree'는 그 자체로 동사입니다. 앞에 be동사가 필요한지 확인해 보세요."],
      [/\b(didn't|did not|don't|doesn't)\s+\w+ed\b/i, "grammar", "didn't/don't 뒤에 오는 동사의 모양을 확인해 보세요."],
      [/\ba\s+(apple|hour|idea|important|interesting|old|area|example|English)\b/i, "grammar", "뒤에 오는 단어의 첫소리를 보고 a와 an 중 무엇이 맞는지 확인해 보세요."],
      [/\bmore\s+(better|easier|happier|bigger|healthier)\b/i, "grammar", "비교하는 말이 두 번 겹쳐 있지 않은지 확인해 보세요."],
    ];
    const hit = common.find(([re]) => re.test(s));
    if (hit) {
      items.push({ quote: s.match(hit[0])![0], type: hit[1], hint: hit[2] });
      continue;
    }
    if (/\b(he|she|it)\s+(have|do|go|like|want|make|need)\b/i.test(s)) {
      items.push({ quote: s.match(/\b(he|she|it)\s+(have|do|go|like|want|make|need)\b/i)![0], type: "grammar", hint: "주어가 한 사람(3인칭 단수)일 때 현재형 동사의 모양을 확인해 보세요." });
      continue;
    }
    if ((s.match(/\bvery\b/gi) ?? []).length >= 2) {
      items.push({ quote: head(s, 6), type: "vocabulary", hint: "같은 꾸밈말이 반복됩니다. 뜻을 더 분명하게 하는 다른 단어가 있을지 생각해 보세요." });
      continue;
    }
    if (wordCount(s) > 28) {
      items.push({ quote: head(s, 6), type: "organization", hint: "한 문장에 생각이 많이 들어 있습니다. 나눌 수 있는 곳이 있는지 살펴보세요." });
      continue;
    }
    if (!/[.!?]$/.test(s) && wordCount(s) >= 3) {
      items.push({ quote: head(s, 6), type: "mechanics", hint: "문장이 끝나는 곳의 문장부호를 확인해 보세요." });
      continue;
    }
  }
  if (items.length === 0 && sents.length > 0 && !/\b(because|so|for example|however)\b/i.test(text)) {
    items.push({ quote: head(sents[0]!, 6), type: "content", hint: "이 생각을 뒷받침하는 이유나 예가 글에 있는지 확인해 보세요." });
  }
  const strength = sents.length === 0 ? "아직 글이 없습니다. 먼저 몇 문장을 써 본 뒤 다시 요청해 보세요." : sents.length >= 4 ? "여러 문장으로 생각을 이어 가고 있습니다." : "하고 싶은 말을 영어로 시작했습니다.";
  return { mode: "locate", items, strength };
}

/** 한국어 뜻 → 영어 단어 후보 (작은 사전). 없으면 빈 목록 → "도움을 만들지 못했어요" */
const DICT: { keys: string[]; items: WordItem[] }[] = [
  { keys: ["중요"], items: [{ word: "important", pos: "형용사", meaning: "중요한 — 가장 일반적인 말" }, { word: "essential", pos: "형용사", meaning: "꼭 필요한 — 없으면 안 될 때" }, { word: "crucial", pos: "형용사", meaning: "결정적인 — 결과를 좌우할 만큼 중요할 때" }] },
  { keys: ["개선", "나아지", "좋게"], items: [{ word: "improve", pos: "동사", meaning: "개선하다, 더 좋게 만들다 — 가장 일반적" }, { word: "upgrade", pos: "동사", meaning: "시설·장비를 더 좋은 것으로 바꾸다" }, { word: "fix", pos: "동사", meaning: "고장 난 것을 고치다 — 구어적" }] },
  { keys: ["시설"], items: [{ word: "facilities", pos: "명사(복수)", meaning: "시설 — 학교 건물·설비 전체를 말할 때" }, { word: "equipment", pos: "명사(셀 수 없음)", meaning: "장비 — 기계·도구" }] },
  { keys: ["불편"], items: [{ word: "uncomfortable", pos: "형용사", meaning: "몸이나 마음이 편하지 않은" }, { word: "inconvenient", pos: "형용사", meaning: "이용하기 번거로운 — 시간·장소·제도가 불편할 때" }] },
  { keys: ["제안"], items: [{ word: "suggest", pos: "동사", meaning: "제안하다 — 부드럽게 의견을 낼 때" }, { word: "propose", pos: "동사", meaning: "공식적으로 제안하다" }, { word: "suggestion", pos: "명사", meaning: "제안 — suggest 의 명사형" }] },
  { keys: ["걱정"], items: [{ word: "worried", pos: "형용사", meaning: "걱정하는 — 사람의 감정" }, { word: "concern", pos: "명사/동사", meaning: "우려, 관심사 — 조금 더 격식 있는 말" }] },
  { keys: ["행복", "기쁜", "기뻐"], items: [{ word: "happy", pos: "형용사", meaning: "행복한, 기쁜 — 가장 일반적" }, { word: "glad", pos: "형용사", meaning: "(어떤 일 때문에) 기쁜 — 서술적으로 주로 씀" }, { word: "delighted", pos: "형용사", meaning: "아주 기쁜 — 격식 있고 강한 말" }] },
  { keys: ["경험"], items: [{ word: "experience", pos: "명사/동사", meaning: "경험(하다) — 셀 때는 한 번의 경험" }, { word: "memory", pos: "명사", meaning: "기억, 추억 — 떠오르는 장면" }] },
  { keys: ["도움", "돕"], items: [{ word: "help", pos: "동사/명사", meaning: "돕다, 도움 — 가장 일반적" }, { word: "support", pos: "동사/명사", meaning: "지지하다, 뒷받침하다 — 꾸준히 돕는 느낌" }, { word: "assist", pos: "동사", meaning: "보조하다 — 격식 있는 말" }] },
  { keys: ["환경"], items: [{ word: "environment", pos: "명사", meaning: "환경 — 자연환경이나 주변 상황" }, { word: "surroundings", pos: "명사(복수)", meaning: "주위, 둘레 — 눈에 보이는 주변" }] },
  { keys: ["의견", "생각"], items: [{ word: "opinion", pos: "명사", meaning: "의견 — 개인의 판단" }, { word: "view", pos: "명사", meaning: "관점, 견해 — 조금 더 넓은 시각" }, { word: "idea", pos: "명사", meaning: "생각, 아이디어 — 새로 떠올린 것" }] },
  { keys: ["이유"], items: [{ word: "reason", pos: "명사", meaning: "이유 — 가장 일반적" }, { word: "cause", pos: "명사", meaning: "원인 — 어떤 일이 일어나게 한 것" }] },
  { keys: ["문제"], items: [{ word: "problem", pos: "명사", meaning: "문제 — 해결해야 할 어려움" }, { word: "issue", pos: "명사", meaning: "쟁점, 문제 — 논의할 거리" }] },
  { keys: ["급식", "점심"], items: [{ word: "school lunch", pos: "명사구", meaning: "학교 급식" }, { word: "cafeteria", pos: "명사", meaning: "급식실, 구내식당" }] },
  { keys: ["도서관"], items: [{ word: "library", pos: "명사", meaning: "도서관" }] },
  { keys: ["동아리"], items: [{ word: "club", pos: "명사", meaning: "동아리 — 가장 일반적" }, { word: "club activities", pos: "명사구", meaning: "동아리 활동" }] },
  { keys: ["스트레스"], items: [{ word: "stress", pos: "명사/동사", meaning: "스트레스(를 주다)" }, { word: "pressure", pos: "명사", meaning: "압박, 부담 — 해야 한다는 부담감" }] },
  { keys: ["자랑", "뿌듯"], items: [{ word: "proud", pos: "형용사", meaning: "자랑스러운, 뿌듯한 — be proud of 로 씀" }] },
  { keys: ["포기"], items: [{ word: "give up", pos: "동사구", meaning: "포기하다 — 일상적" }, { word: "quit", pos: "동사", meaning: "그만두다 — 하던 일을 멈출 때" }] },
  { keys: ["극복"], items: [{ word: "overcome", pos: "동사", meaning: "극복하다 — 어려움을 이겨 내다" }, { word: "get over", pos: "동사구", meaning: "(병·슬픔 등을) 이겨 내다 — 구어적" }] },
];

function mockWords(question: string): WordItem[] {
  const q = question.trim();
  if (!q) return [];
  for (const d of DICT) if (d.keys.some((k) => q.includes(k))) return d.items.slice(0, 3);
  return [];
}
