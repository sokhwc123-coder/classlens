// 쓰기 발자국: 영어 글 다루기 (단어 수, 문장 나누기, 비교용 정규화). 순수 함수.

/**
 * 영어 단어 하나로 보는 패턴.
 * - U.S. / e.g. 같은 점 약어 = 1단어
 * - don't, well-known = 1단어 (아포스트로피·하이픈으로 이어진 것)
 * - 3.5, 1,000 = 1단어
 * 한국어·문장부호는 세지 않는다.
 */
const WORD_RE = /(?:[A-Za-z]\.){2,}|[A-Za-z]+(?:['’\-][A-Za-z]+)*|\d+(?:[.,]\d+)*/g;

export function countWords(text: string): number {
  if (!text) return 0;
  const m = text.match(WORD_RE);
  return m ? m.length : 0;
}

/** 비교용 단어 목록 (소문자, 곧은 아포스트로피) */
export function wordTokens(text: string): string[] {
  if (!text) return [];
  const m = text.match(WORD_RE);
  return m ? m.map((w) => w.toLowerCase().replace(/’/g, "'")) : [];
}

/** 절대 문장 끝으로 보지 않는 약어 (뒤에 이름·예시가 온다) */
const ABBR_NEVER_END = new Set(["mr.", "mrs.", "ms.", "dr.", "prof.", "st.", "jr.", "sr.", "e.g.", "i.e.", "vs.", "cf."]);
/** 뒤에 대문자가 오면 문장 끝으로 보는 약어 */
const ABBR_MAYBE_END = new Set(["etc.", "a.m.", "p.m.", "u.s.", "u.k.", "u.s.a."]);
const CLOSERS = "\"'”’)]";

/**
 * 문장 나누기. 반환하는 각 문장은 원문의 부분 문자열(앞뒤 공백만 잘라 냄)이다.
 * - . ? ! 뒤(닫는 따옴표·괄호 포함) 공백이나 글 끝이면 문장 끝
 * - 줄바꿈은 항상 문장 끝 (인사말 "Dear Principal," 같은 줄)
 * - Mr. / Dr. / e.g. / i.e. 는 끝이 아님. etc. / a.m. / U.S. 는 뒤가 대문자일 때만 끝
 * - 3.5 같은 숫자는 나누지 않음
 * - "school.And" 처럼 공백 없이 대문자가 붙으면 나눔 (학생 글의 흔한 입력 실수)
 * - 말줄임표(...)는 뒤가 대문자일 때만 끝
 */
export function splitSentences(text: string): string[] {
  if (!text) return [];
  const out: string[] = [];
  let start = 0;
  const push = (end: number) => {
    const s = text.slice(start, end).trim();
    if (s) out.push(s);
    start = end;
  };
  const n = text.length;
  let i = 0;
  while (i < n) {
    const ch = text[i];
    if (ch === "\n" || ch === "\r") {
      push(i);
      i++;
      start = i;
      continue;
    }
    if (ch === "." || ch === "?" || ch === "!") {
      // 연속 부호 (?! / ... ) 묶기
      let j = i;
      while (j + 1 < n && (text[j + 1] === "." || text[j + 1] === "?" || text[j + 1] === "!")) j++;
      let k = j;
      while (k + 1 < n && CLOSERS.includes(text[k + 1])) k++;
      const after = k + 1 < n ? text[k + 1] : "";
      const nextNonSpace = nextNonSpaceChar(text, k + 1);
      const isEllipsis = j > i && text.slice(i, j + 1).replace(/[^.]/g, "").length >= 2 && !/[?!]/.test(text.slice(i, j + 1));
      let boundary = false;
      if (after === "" || /\s/.test(after)) {
        boundary = true;
        if (ch === "." && i === j) {
          const tok = prevToken(text, i);
          if (ABBR_NEVER_END.has(tok)) boundary = false;
          else if (ABBR_MAYBE_END.has(tok)) boundary = /[A-Z]/.test(nextNonSpace);
        }
        if (isEllipsis) boundary = nextNonSpace === "" || /[A-Z]/.test(nextNonSpace);
      } else if (/[A-Z]/.test(after) && i > 0 && /[a-z]/.test(text[i - 1]) && k === j) {
        // "school.And" — 공백 없이 붙은 다음 문장
        boundary = true;
      }
      if (boundary) {
        push(k + 1);
        i = k + 1;
        continue;
      }
      i = k + 1;
      continue;
    }
    i++;
  }
  push(n);
  return out;
}

function nextNonSpaceChar(text: string, from: number): string {
  for (let i = from; i < text.length; i++) if (!/\s/.test(text[i])) return text[i];
  return "";
}

/** 마침표 위치 i 까지의 마지막 토큰 (소문자, 여는 따옴표·괄호 제거) */
function prevToken(text: string, i: number): string {
  let s = i;
  while (s > 0 && !/\s/.test(text[s - 1])) s--;
  return text.slice(s, i + 1).replace(/^["'“‘(\[]+/, "").toLowerCase();
}

/**
 * 비교용 정규화: 소문자, 둥근 따옴표 → 곧은 따옴표, 문장부호 제거(단어 안 아포스트로피는 유지), 공백 하나로.
 * 초안·최종 문장 비교와 인용 대조에 쓴다.
 */
export function normalizeForMatch(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\p{L}\p{N}'\s]/gu, " ")
    .replace(/(^|\s)'+|'+(?=\s|$)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** 정규화한 단어 집합의 Jaccard 유사도 (0~1) */
export function tokenJaccard(a: string, b: string): number {
  const A = new Set(normalizeForMatch(a).split(" ").filter(Boolean));
  const B = new Set(normalizeForMatch(b).split(" ").filter(Boolean));
  if (A.size === 0 && B.size === 0) return 1;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

/** 단어 단위 편집 거리를 긴 쪽 길이로 나눈 값 (0 = 같음, 1 = 전부 다름) */
export function tokenEditRatio(a: string, b: string): number {
  const x = normalizeForMatch(a).split(" ").filter(Boolean);
  const y = normalizeForMatch(b).split(" ").filter(Boolean);
  const m = Math.max(x.length, y.length);
  if (m === 0) return 0;
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[y.length] / m;
}
