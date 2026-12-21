// 쓰기 발자국: "AI는 학생 대신 쓰지 않는다"를 코드로 강제하는 가드. 순수 함수.
// 규칙(DESIGN §7): 인용은 학생 글의 부분 문자열, 응답 속 연속 영어 단어(기본 5개 이상)는 학생 글이나 과제문에 있어야 한다.
import type { CoachReply, LocateItem, WordItem } from "./types";

const EN_WORD_RE = /[A-Za-z]+(?:['’\-][A-Za-z]+)*/g;
/** 영어 단어 사이에 있어도 '이어진 영어'로 보는 문자 (공백, 흔한 문장부호) */
const RUN_JOINER_RE = /^[\s,.;:!?"'“”‘’()\-–—]*$/;

interface RunWords {
  text: string;
  words: string[];
}

function runsOf(s: string): RunWords[] {
  const runs: RunWords[] = [];
  let cur: { start: number; end: number; words: string[] } | null = null;
  for (const m of s.matchAll(EN_WORD_RE)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (cur && RUN_JOINER_RE.test(s.slice(cur.end, start))) {
      cur.end = end;
      cur.words.push(m[0]);
    } else {
      if (cur) runs.push({ text: s.slice(cur.start, cur.end), words: cur.words });
      cur = { start, end, words: [m[0]] };
    }
  }
  if (cur) runs.push({ text: s.slice(cur.start, cur.end), words: cur.words });
  return runs;
}

/** minWords 개 이상 이어진 영어 단어 덩어리 (원문 그대로) */
export function englishRuns(s: string, minWords = 5): string[] {
  if (!s) return [];
  return runsOf(s)
    .filter((r) => r.words.length >= minWords)
    .map((r) => r.text);
}

const normWord = (w: string) => w.toLowerCase().replace(/’/g, "'");

/** 비교용: 출처 글의 영어 단어를 공백으로 이은 문자열 (앞뒤 공백 포함) */
function sourceIndex(sources: string[]): string {
  return sources.map((s) => " " + (s.match(EN_WORD_RE) ?? []).map(normWord).join(" ") + " ").join("|");
}

/**
 * text 안에 '출처에 없는 영어 연속 단어 minWords 개'가 있는지.
 * 덩어리의 모든 minWords 개 창(window)이 출처(학생 글·과제문)에 그대로 이어져 있어야 통과한다.
 * 그래서 학생 글 일부를 인용한 뒤 AI가 영어를 덧붙이는 경우도 잡는다.
 */
export function hasDisallowedEnglish(text: string, sources: string[], minWords = 5): boolean {
  if (!text) return false;
  const idx = sourceIndex(sources);
  for (const r of runsOf(text)) {
    if (r.words.length < minWords) continue;
    const ws = r.words.map(normWord);
    for (let i = 0; i + minWords <= ws.length; i++) {
      if (!idx.includes(" " + ws.slice(i, i + minWords).join(" ") + " ")) return true;
    }
  }
  return false;
}

// ---------- 인용 찾기 ----------

function normChar(c: string): string {
  if (c === "‘" || c === "’" || c === "`") return "'";
  if (c === "“" || c === "”") return '"';
  return c;
}

/** 공백을 하나로, 둥근 따옴표를 곧게. map[i] = 정규화 문자 i 의 원문 위치 */
function normalizeWithMap(s: string, lower: boolean): { text: string; map: number[] } {
  let text = "";
  const map: number[] = [];
  let lastSpace = false;
  for (let i = 0; i < s.length; i++) {
    let c = normChar(s[i]);
    if (/\s/.test(c)) {
      if (lastSpace) continue;
      c = " ";
      lastSpace = true;
    } else lastSpace = false;
    if (lower && c.toLowerCase().length === 1) c = c.toLowerCase();
    text += c;
    map.push(i);
  }
  return { text, map };
}

/**
 * AI가 준 인용을 학생 글에서 찾아 '원문 그대로의 부분 문자열'로 돌려준다. 없으면 null.
 * 공백 차이, 둥근/곧은 따옴표, (마지막 수단으로) 대소문자 차이, 인용 앞뒤의 따옴표·말줄임표는 허용한다.
 */
export function findQuote(quote: string, source: string): string | null {
  if (!quote || !source) return null;
  if (source.includes(quote) && quote.trim()) return quote;
  const q0 = quote
    .trim()
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
    .replace(/^(\.\.\.|…)\s*|\s*(\.\.\.|…)$/g, "")
    .trim();
  if (q0.length < 2) return null;
  for (const lower of [false, true]) {
    const src = normalizeWithMap(source, lower);
    const q = normalizeWithMap(q0, lower).text;
    const at = src.text.indexOf(q);
    if (at >= 0) {
      const start = src.map[at];
      const end = src.map[at + q.length - 1] + 1;
      return source.slice(start, end);
    }
  }
  return null;
}

// ---------- 코치 응답 ----------

export interface GuardContext {
  studentText: string;
  prompt: string;
}

const LOCATE_TYPES: LocateItem["type"][] = ["grammar", "vocabulary", "organization", "content", "mechanics"];
export const COACH_LIMITS = { askQuestions: 3, locateItems: 4, wordItems: 3, wordMaxEnglishWords: 3 } as const;

/**
 * 코치 응답 가드. 정책을 어긴 항목을 빼고, 남은 것이 없으면 reply = null.
 * - ask: 질문에 출처에 없는 영어 5단어 이상 → 제거. 최대 3개.
 * - locate: 인용이 학생 글에 없으면 제거(있으면 원문 그대로로 바꿈), 힌트에 출처에 없는 영어 4단어 이상 → 제거,
 *   같은 인용 중복 제거, 최대 4개. 잘한 점에 출처에 없는 영어 5단어 이상 → 빈 문자열.
 * - words: 단어는 영어 1~3단어만, 뜻에 출처에 없는 영어 5단어 이상 → 제거. 최대 3개.
 * removed = 뺀 항목 수 (잘한 점을 비운 경우 1 포함).
 */
export function guardCoach(reply: CoachReply, ctx: GuardContext): { reply: CoachReply | null; removed: number } {
  const sources = [ctx.studentText ?? "", ctx.prompt ?? ""];
  let removed = 0;

  if (reply.mode === "ask") {
    const kept: string[] = [];
    for (const raw of reply.questions ?? []) {
      const q = typeof raw === "string" ? raw.trim() : "";
      if (!q || hasDisallowedEnglish(q, sources, 5) || kept.length >= COACH_LIMITS.askQuestions || kept.includes(q)) {
        removed++;
        continue;
      }
      kept.push(q);
    }
    return { reply: kept.length ? { mode: "ask", questions: kept } : null, removed };
  }

  if (reply.mode === "locate") {
    const kept: LocateItem[] = [];
    for (const it of reply.items ?? []) {
      const quote = typeof it?.quote === "string" ? findQuote(it.quote, ctx.studentText ?? "") : null;
      const hint = typeof it?.hint === "string" ? it.hint.trim() : "";
      if (
        !quote ||
        !hint ||
        !LOCATE_TYPES.includes(it.type) ||
        hasDisallowedEnglish(hint, sources, 4) ||
        kept.some((k) => k.quote === quote) ||
        kept.length >= COACH_LIMITS.locateItems
      ) {
        removed++;
        continue;
      }
      kept.push({ quote, type: it.type, hint });
    }
    let strength = typeof reply.strength === "string" ? reply.strength.trim() : "";
    if (strength && hasDisallowedEnglish(strength, sources, 5)) {
      strength = "";
      removed++;
    }
    return { reply: kept.length ? { mode: "locate", items: kept, strength } : null, removed };
  }

  if (reply.mode === "words") {
    const kept: WordItem[] = [];
    for (const it of reply.items ?? []) {
      const word = typeof it?.word === "string" ? it.word.trim() : "";
      const nWords = (word.match(EN_WORD_RE) ?? []).length;
      const englishOnly = /^[A-Za-z][A-Za-z'’\- ]*$/.test(word);
      const meaning = typeof it?.meaning === "string" ? it.meaning.trim() : "";
      const pos = typeof it?.pos === "string" ? it.pos.trim() : "";
      if (
        !englishOnly ||
        nWords < 1 ||
        nWords > COACH_LIMITS.wordMaxEnglishWords ||
        !meaning ||
        hasDisallowedEnglish(meaning, sources, 5) ||
        hasDisallowedEnglish(pos, sources, 5) ||
        kept.some((k) => k.word.toLowerCase() === word.toLowerCase()) ||
        kept.length >= COACH_LIMITS.wordItems
      ) {
        removed++;
        continue;
      }
      kept.push({ word, pos, meaning });
    }
    return { reply: kept.length ? { mode: "words", items: kept } : null, removed };
  }

  return { reply: null, removed: 1 };
}

export interface VivaDraft {
  quote: string;
  question: string;
  lookFor: string;
}

/**
 * 구술 확인 질문 가드: 인용은 최종 글의 부분 문자열(원문 그대로로 바꿈), 질문·확인 포인트에
 * 최종 글에 없는 영어 8단어 이상이 있으면 제거, 같은 인용 중복 제거, 최대 3개.
 */
export function guardViva(qs: VivaDraft[], finalText: string): VivaDraft[] {
  const out: VivaDraft[] = [];
  for (const q of qs ?? []) {
    if (out.length >= 3) break;
    const quote = typeof q?.quote === "string" ? findQuote(q.quote, finalText) : null;
    const question = typeof q?.question === "string" ? q.question.trim() : "";
    const lookFor = typeof q?.lookFor === "string" ? q.lookFor.trim() : "";
    if (!quote || !question) continue;
    if (hasDisallowedEnglish(question, [finalText], 8) || hasDisallowedEnglish(lookFor, [finalText], 8)) continue;
    if (out.some((o) => o.quote === quote)) continue;
    out.push({ quote, question, lookFor });
  }
  return out;
}
