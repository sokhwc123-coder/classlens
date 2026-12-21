// 쓰기 발자국: AI 없이 만드는 구술 확인 질문 (규칙 기반, 결정적). 인용은 최종 글의 부분 문자열.
import type { VivaDraft } from "./guards";
import { countWords, normalizeForMatch, splitSentences, tokenJaccard } from "./text";

/** 연결어와 그 연결어가 나타내는 관계. 앞에 있을수록 먼저 고른다 */
const CONNECTORS: { word: string; relation: string }[] = [
  { word: "however", relation: "대조" },
  { word: "although", relation: "양보·대조" },
  { word: "because", relation: "이유" },
  { word: "for example", relation: "예시" },
  { word: "for instance", relation: "예시" },
  { word: "therefore", relation: "결과" },
  { word: "as a result", relation: "결과" },
  { word: "in addition", relation: "덧붙임" },
  { word: "though", relation: "양보·대조" },
  { word: "so", relation: "결과" },
  { word: "but", relation: "대조" },
  { word: "first", relation: "순서" },
  { word: "second", relation: "순서" },
  { word: "finally", relation: "순서" },
  { word: "also", relation: "덧붙임" },
  { word: "if", relation: "조건" },
  { word: "when", relation: "때" },
];

/** 순서 연결어는 문장 첫머리에 있을 때만 연결어로 본다 ("first grade" 같은 경우 제외) */
const START_ONLY = new Set(["first", "second", "finally", "also"]);

function findConnector(sentence: string): { word: string; relation: string; asWritten: string } | null {
  for (const c of CONNECTORS) {
    const body = c.word.replace(/ /g, "\\s+");
    const re = START_ONLY.has(c.word)
      ? new RegExp(`^["'“‘(]?(${body})(?=$|[^A-Za-z'’])`, "i")
      : new RegExp(`(?:^|[^A-Za-z'’])(${body})(?=$|[^A-Za-z'’])`, "i");
    const m = sentence.match(re);
    if (m) return { ...c, asWritten: m[1] };
  }
  return null;
}

/** 학교 글에서 너무 흔해 '뜻을 아는지' 물을 가치가 적은 단어 */
const COMMON = new Set(
  "school schools student students teacher teachers because classroom classes principal friends people about there their these those would should could think other every something really".split(" "),
);

/** 흔한 단어를 뺀 가장 긴 단어 (5글자 이상), 없으면 null */
function keyWord(sentence: string): string | null {
  const ws = sentence.match(/[A-Za-z]+(?:['’\-][A-Za-z]+)*/g) ?? [];
  let best: string | null = null;
  for (const w of ws) {
    if (w.length < 5 || COMMON.has(w.toLowerCase())) continue;
    if (!best || w.length > best.length) best = w;
  }
  return best;
}

/**
 * 규칙 기반 구술 질문 (가능하면 정확히 3개, 같은 입력 → 같은 결과).
 * (a) 연결어(however, because, so, for example, 문장 첫머리의 First …)가 있는 문장 → 왜 그 연결어를 썼고 무엇을 잇는지
 * (b) 가장 긴 문장 → 우리말로 설명하기
 * (c) 초안에서 가장 많이 바뀐 문장(초안의 비슷한 문장과 Jaccard ≥ 0.3, 완전히 같지는 않음) → 처음엔 어떻게 썼고 왜 바꿨는지
 *     단, 최종 글의 절반 이상이 초안에 짝이 없는 새 문장이면 가장 긴 새 문장 → 어떻게 떠올렸고 무슨 뜻인지
 * (d) 부족하면: 7글자 이상 가장 긴 단어 → 뜻과 고른 이유, 그다음 남은 긴 문장 → 우리말 설명
 * 3단어 미만 문장은 쓰지 않는다. 인용이 겹치지 않게 고른다.
 */
export function ruleViva(finalText: string, draftText: string): VivaDraft[] {
  const sentences = splitSentences(finalText).filter((s) => countWords(s) >= 3);
  const used = new Set<string>();
  const out: VivaDraft[] = [];
  const take = (q: VivaDraft) => {
    used.add(q.quote);
    out.push(q);
  };

  // (a) 연결어
  for (const s of sentences) {
    const c = findConnector(s);
    if (c) {
      take({
        quote: s,
        question: `이 문장에 쓴 '${c.asWritten}' 앞뒤의 내용은 서로 어떤 관계인가요? 왜 이 말을 넣었는지 말해 보세요.`,
        lookFor: `'${c.asWritten}' 앞뒤 내용의 관계(${c.relation})를 자기 말로 설명하는지 들어 보세요.`,
      });
      break;
    }
  }

  // (c) 가장 많이 바뀐 문장 — 과정 확인에 가장 쓸모 있으므로 (b)보다 먼저 고른다
  const draftSentences = splitSentences(draftText);
  const draftNorm = new Set(draftSentences.map(normalizeForMatch));
  let changed: string | null = null;
  let maxChange = 0;
  const brandNew: string[] = [];
  for (const s of sentences) {
    if (draftNorm.has(normalizeForMatch(s))) continue;
    let bestSim = 0;
    for (const d of draftSentences) bestSim = Math.max(bestSim, tokenJaccard(s, d));
    if (bestSim < 0.3) {
      brandNew.push(s); // 초안에 짝이 없는 새 문장
      continue;
    }
    if (!used.has(s) && 1 - bestSim > maxChange) {
      maxChange = 1 - bestSim;
      changed = s;
    }
  }
  let changedQ: VivaDraft | null = null;
  const newCandidates = brandNew.filter((s) => !used.has(s));
  if (draftSentences.length > 0 && brandNew.length >= 2 && brandNew.length * 2 >= sentences.length && newCandidates.length) {
    // (c') 최종 글 대부분이 초안에 없던 새 문장일 때: 가장 긴 새 문장을 어떻게 썼는지 묻는다
    const pick = newCandidates.reduce((a, b) => (countWords(b) > countWords(a) ? b : a));
    used.add(pick);
    changedQ = {
      quote: pick,
      question: "이 문장은 초안에 없던 문장입니다. 고쳐쓰기 때 어떻게 떠올렸고, 무슨 뜻인지 말해 보세요.",
      lookFor: "문장을 쓰게 된 과정과 뜻을 자기 말로 설명하는지 들어 보세요.",
    };
  } else if (changed) {
    used.add(changed);
    changedQ = {
      quote: changed,
      question: "이 문장을 처음엔 어떻게 썼고, 왜 바꿨나요?",
      lookFor: "초안의 해당 문장과 비교해 무엇을 왜 바꿨는지 자기 말로 설명하는지 들어 보세요.",
    };
  }

  // (b) 가장 긴 문장 (단어 수, 같으면 앞 문장)
  const byLength = sentences
    .map((s, i) => ({ s, i, n: countWords(s) }))
    .sort((a, b) => b.n - a.n || a.i - b.i);
  const longest = byLength.find((x) => !used.has(x.s));
  if (longest) {
    const key = keyWord(longest.s);
    take({
      quote: longest.s,
      question: "이 문장을 우리말로 설명해 보세요.",
      lookFor: key
        ? `문장 전체의 뜻을 우리말로 말하는지, 특히 '${key}'의 뜻을 아는지 들어 보세요.`
        : "문장 전체의 뜻을 우리말로 말하는지 들어 보세요.",
    });
  }

  if (changedQ) take(changedQ);

  // (d) 보충: 긴 단어
  if (out.length < 3) {
    const words = sentences
      .flatMap((x) => x.match(/[A-Za-z]+(?:['’\-][A-Za-z]+)*/g) ?? [])
      .filter((w) => w.replace(/['’\-]/g, "").length >= 7 && !COMMON.has(w.toLowerCase()));
    let best: string | null = null;
    for (const w of words) if (!best || w.length > best.length) best = w;
    if (best && !used.has(best)) {
      take({
        quote: best,
        question: `이 글에 쓴 단어 '${best}'의 뜻은 무엇인가요? 왜 이 단어를 골랐는지 말해 보세요.`,
        lookFor: "단어의 뜻을 알고, 글 속에서 쓴 이유를 말하는지 들어 보세요.",
      });
    }
  }
  // 보충: 남은 긴 문장
  for (const x of byLength) {
    if (out.length >= 3) break;
    if (used.has(x.s)) continue;
    take({
      quote: x.s,
      question: "이 문장을 우리말로 설명해 보세요.",
      lookFor: "문장의 뜻과, 앞 문장과 어떻게 이어지는지 말하는지 들어 보세요.",
    });
  }
  return out.slice(0, 3);
}
