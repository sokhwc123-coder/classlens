// 듣기 구멍 지도 — 순수 계산 모듈 (DOM 없음, vitest 에서 바로 import 가능)
//
// 하는 일
//   1) 지문과 학생 받아쓰기를 단어 단위로 맞춰 본다 (align).
//   2) 놓친 단어마다 '어떤 소리 현상' 때문일 수 있는지 규칙으로 표시한다 (tagsFor).
//   3) 결과 코드 여러 개를 모아 학급 지도를 만든다 (aggregate).
//
// 이 도구는 점수를 매기지 않는다. "어느 소리를 다시 가르칠지"를 보여 줄 뿐이다.

import { check4, seeded } from "../shared/core.js";

export const PREFIX = "LG1";
export const MAX_CHARS = 300;
export const MAX_SENTENCES = 4;

// ---------- 소리 현상 규칙 표 ----------
// 순서가 곧 우선순위(동률일 때 앞의 것을 대표 유형으로 쓴다).
export const TAGS = {
  weak: {
    label: "기능어 약형",
    tip: "강세 없는 기능어(a, the, of, to, and, can…)는 /ə/처럼 약해집니다. 문장을 강세 리듬에 맞춰 손뼉 치며 따라 읽게 해 보세요.",
    student: "a, the, of, to 같은 작은 단어는 약하고 빠르게 지나갑니다. 문장 리듬을 타며 '작은 단어가 있어야 할 자리'를 짐작해 보세요.",
  },
  contraction: {
    label: "축약",
    tip: "I'd, you'll, don't 같은 축약형은 한 덩어리로 들립니다. 축약형과 원래 꼴(I would, you will)을 짝지어 듣고 쓰게 해 보세요.",
    student: "I'd, it's, don't 처럼 줄어든 말은 한 덩어리로 들립니다. 끝에 붙는 'd, 'll, n't 소리에 귀 기울여 보세요.",
  },
  ending: {
    label: "어미 -ed/-s",
    tip: "끝소리 /t/ /d/ /s/ /z/는 다음 단어에 묻혀 잘 안 들립니다. 과거형·복수형 끝소리만 골라 듣는 짧은 활동을 해 보세요.",
    student: "단어 끝의 -ed, -s 소리는 짧게 스쳐 갑니다. 과거 이야기인지, 여러 개인지 생각하며 끝소리를 확인해 보세요.",
  },
  linking: {
    label: "연음",
    tip: "자음으로 끝난 단어 뒤에 모음으로 시작하는 단어가 오면 붙어서 한 단어처럼 들립니다(pick it up). 이어지는 구간을 덩어리째 따라 말하게 해 보세요.",
    student: "pick it up 처럼 앞 단어 끝 자음이 뒤 단어 모음과 붙으면 한 단어처럼 들립니다. 붙은 소리를 나눠 보세요.",
  },
  content: {
    label: "내용어",
    tip: "뜻을 담은 단어를 놓쳤다면 소리보다 어휘가 원인일 수 있습니다. 그 단어를 알고 있었는지 먼저 확인해 보세요.",
    student: "뜻을 담은 단어를 놓쳤다면 모르는 단어였는지 확인해 보세요. 아는 단어인데 안 들렸다면 강세 위치를 따라 말해 보세요.",
  },
};
export const TAG_ORDER = Object.keys(TAGS);

// 기능어(문장 속에서 보통 약하게 발음되는 단어). 짧고 투명한 목록이 목적이다.
export const FUNCTION_WORDS = new Set((
  "a an the of to for at in on with from by into as than " +
  "and or but so if that " +
  "can could will would shall should must " +
  "am is are was were be been do does did have has had " +
  "i me my you your he him his she her it its we us our they them their " +
  "some any there"
).split(" "));

// 축약형: 아포스트로피 뒤에 이 꼬리가 붙은 꼴
const CONTRACTION_RE = /^[a-z]+'(d|ll|s|re|ve|m)$|^[a-z]+n't$/;

// 모음 글자로 시작해도 자음 소리로 시작하는 단어(연음 규칙에서 뺀다)
const VOWEL_LETTER_BUT_CONSONANT = /^(uni|use|usu|eu|one|once|ewe)/;

// ---------- 정규화 ----------

/** 단어 하나 정규화: 소문자, 둥근 아포스트로피 통일, 문장부호 제거 */
export function normWord(w) {
  return String(w || "")
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc`´]/g, "'")
    .replace(/[^a-z0-9']/g, "")
    .replace(/^'+|'+$/g, "");
}

/** 비교용 열쇠: 아포스트로피까지 뺀다 (dont = don't, its = it's 로 본다) */
const key = (w) => w.replace(/'/g, "");

/** 지문 → 단어 목록. 화면에 보일 글자(text)와 정규화 꼴(norm), 뒤에 문장부호가 붙었는지(brk) */
export function scriptWords(script) {
  const out = [];
  for (const raw of String(script || "").split(/\s+/)) {
    const norm = normWord(raw);
    if (!norm) continue;
    out.push({ text: raw, norm, brk: /[.,!?;:—–-]["')\]]*$/.test(raw) });
  }
  return out;
}

// 구어체 줄임: 학생이 이렇게 써도 들은 것으로 본다
const INFORMAL = { wanna: ["want", "to"], gonna: ["going", "to"] };

/** 학생 답 → 비교용 단어 목록. wanna/gonna 는 풀어 쓰고 표시해 둔다 */
export function answerTokens(answer) {
  const out = [];
  for (const raw of String(answer || "").split(/[\s\-–—]+/)) {
    const norm = normWord(raw);
    if (!norm) continue;
    if (INFORMAL[norm]) for (const p of INFORMAL[norm]) out.push({ norm: p, via: norm });
    else out.push({ norm });
  }
  return out;
}

/** 지문 열쇠(과제 확인용 4글자). 다른 과제의 코드가 섞이면 이것으로 알아챈다 */
export function scriptKey(script) {
  return check4(scriptWords(script).map((w) => w.norm).join(" "));
}

// ---------- 글자 비교 ----------

/** 편집 거리(이웃 글자 자리바꿈도 1로 센다) */
export function editDistance(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[m][n];
}

/** -ed / -s 로 끝나는 내용어라면 줄기 후보들(ordered→order, arrived→arrive, books→book, stopped→stop). 아니면 [] */
export function endingStems(target) {
  const t = key(target);
  if (t.length < 4 || FUNCTION_WORDS.has(target) || CONTRACTION_RE.test(target)) return [];
  const stems = [];
  if (t.endsWith("ed")) {
    stems.push(t.slice(0, -2), t.slice(0, -1));
    if (t.length > 4 && t[t.length - 3] === t[t.length - 4]) stems.push(t.slice(0, -3)); // stopped → stop
    if (t.endsWith("ied")) stems.push(t.slice(0, -3) + "y"); // tried → try
  } else if (t.endsWith("s") && !/(ss|is|us)$/.test(t)) {
    stems.push(t.slice(0, -1));
    if (t.endsWith("es")) stems.push(t.slice(0, -2));
    if (t.endsWith("ies")) stems.push(t.slice(0, -3) + "y");
  }
  return stems.filter((x) => x.length >= 2);
}

/** -ed / -s 가 붙은 단어인데 학생이 줄기만 썼는가 */
export function isStemOnly(target, got) {
  return endingStems(target).includes(key(got));
}

/** 철자 실수: 5글자 이상 단어에서 한 글자만 다름 */
export function isSpellSlip(target, got) {
  const t = key(target), g = key(got);
  return t.length >= 5 && editDistance(t, g) === 1;
}

// ---------- 맞춰 보기 (단어 단위 동적 계획법) ----------
// 상태 글자: h 들음 · s 철자 실수 · e 어미 빠짐(줄기만 씀) · r 다른 단어로 씀 · m 빠짐
export const STATUS = {
  h: { label: "들음", cls: "heard" },
  s: { label: "철자 실수", cls: "spell" },
  e: { label: "어미 빠짐", cls: "missed" },
  r: { label: "다른 단어", cls: "missed" },
  m: { label: "빠짐", cls: "missed" },
};
export const isMiss = (c) => c === "m" || c === "r" || c === "e";

function pairCost(target, got) {
  if (key(target) === key(got)) return { cost: 0, st: "h" };
  if (isStemOnly(target, got)) return { cost: 0.5, st: "e" };
  if (isSpellSlip(target, got)) return { cost: 0.5, st: "s" };
  return { cost: 1, st: "r" };
}

/**
 * 지문과 학생 답을 맞춘다.
 * 반환: { words: [{text, norm, st, got?, via?}], extra: 지문에 없는 단어 수, informal: [쓴 구어체 줄임] }
 */
export function align(script, answer) {
  const S = scriptWords(script), A = answerTokens(answer);
  const m = S.length, n = A.length;
  const D = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) D[i][0] = i;
  for (let j = 0; j <= n; j++) D[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + pairCost(S[i - 1].norm, A[j - 1].norm).cost);
    }
  }
  // 거꾸로 따라가며 짝을 정한다 (같은 비용이면 짝짓기 > 지문 단어 빠짐 > 답의 군더더기 순)
  const words = S.map((w) => ({ ...w, st: "m" }));
  let i = m, j = n, extra = 0;
  const informal = new Set();
  const eq = (x, y) => Math.abs(x - y) < 1e-9;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const p = pairCost(S[i - 1].norm, A[j - 1].norm);
      if (eq(D[i][j], D[i - 1][j - 1] + p.cost)) {
        const w = words[i - 1];
        w.st = p.st;
        if (p.st !== "h") w.got = A[j - 1].norm;
        if (A[j - 1].via) { w.via = A[j - 1].via; informal.add(A[j - 1].via); }
        i--; j--; continue;
      }
    }
    if (i > 0 && eq(D[i][j], D[i - 1][j] + 1)) { i--; continue; }
    extra++; j--;
  }
  return { words, extra, informal: [...informal] };
}

// ---------- 소리 현상 표시 ----------

const endsWithConsonantSound = (w) => {
  const t = key(w);
  if (!t) return false;
  const last = t[t.length - 1];
  if (/[bcdfgjklmnpqrstvxz]/.test(last)) return true;
  // take, like, have 처럼 '자음+e' 로 끝나는 긴 단어는 자음 소리로 끝난다고 본다 (the, he, be 같은 짧은 단어는 제외)
  return last === "e" && t.length > 3 && /[bcdfgjklmnpqrstvz]/.test(t[t.length - 2]);
};
const startsWithVowelSound = (w) => {
  const t = key(w);
  if (!/^[aeiou]/.test(t)) return false;
  return !VOWEL_LETTER_BUT_CONSONANT.test(t);
};

/**
 * 지문 i번째 단어의 소리 현상 표시(규칙 기반, 여러 개 가능).
 * st 가 'e'(줄기만 씀)이면 '어미 -ed·-s' 도 붙인다.
 * 연음 규칙(단순화): 앞 단어가 자음 소리로 끝나고, 사이에 문장부호가 없고, 이 단어가 모음 글자로 시작하면 연음.
 */
export function tagsFor(words, i, st) {
  const w = words[i];
  const tags = [];
  const fn = FUNCTION_WORDS.has(w.norm);
  const con = CONTRACTION_RE.test(w.norm);
  if (con) tags.push("contraction");
  else if (fn) tags.push("weak");
  if (st === "e") tags.push("ending");
  const prev = words[i - 1];
  if (prev && !prev.brk && endsWithConsonantSound(prev.norm) && startsWithVowelSound(w.norm)) tags.push("linking");
  if (!fn && !con) tags.push("content");
  return tags;
}

/** 한 학생의 놓친 단어에서 유형별 개수 */
export function tagCounts(words, statuses) {
  const c = Object.fromEntries(TAG_ORDER.map((t) => [t, 0]));
  statuses.split("").forEach((st, i) => {
    if (isMiss(st)) for (const t of tagsFor(words, i, st)) c[t]++;
  });
  return c;
}

/** 개수가 가장 많은 유형(동률이면 표 순서). 하나도 없으면 null */
export function topTag(counts) {
  let best = null;
  for (const t of TAG_ORDER) if (counts[t] > 0 && (best === null || counts[t] > counts[best])) best = t;
  return best;
}

// ---------- 과제 ----------

/** 과제 객체 정리·검사. 문제가 있으면 { error } */
export function makeTask({ title, script, mode = "tts", rate = 0.9, plays = 3, voice = "en-US" }) {
  const s = String(script || "").replace(/\s+/g, " ").trim();
  if (!s) return { error: "영어 지문을 입력하세요." };
  if (s.length > MAX_CHARS) return { error: `지문은 ${MAX_CHARS}자 이내로 써 주세요. (지금 ${s.length}자)` };
  const sentences = s.split(/(?<=[.!?])\s+/).filter(Boolean).length;
  if (sentences > MAX_SENTENCES) return { error: `문장은 ${MAX_SENTENCES}개까지 넣을 수 있습니다. (지금 ${sentences}개)` };
  if (scriptWords(s).length < 3) return { error: "단어가 너무 적습니다. 3단어 이상 써 주세요." };
  if (/[가-힣]/.test(s)) return { error: "지문에는 영어만 써 주세요." };
  return {
    v: 1,
    title: String(title || "").trim().slice(0, 40) || "받아쓰기",
    script: s,
    mode: mode === "teacher" ? "teacher" : "tts",
    rate: rate === 0.75 ? 0.75 : 0.9,
    plays: Math.max(1, Math.min(5, Math.round(Number(plays) || 3))),
    voice: voice === "en-GB" ? "en-GB" : "en-US",
  };
}

// 고1 예시 지문: 연음·축약·약형·-ed 가 많이 들어가도록 직접 쓴 짧은 글
export const SAMPLES = [
  {
    id: "parcel",
    title: "택배 찾으러 가기",
    script: "I ordered a lot of books last week. They arrived at the store, so I'm going to pick them up after school. Do you want to come with me?",
  },
  {
    id: "camping",
    title: "비 온 주말",
    script: "We wanted to go camping, but it rained all weekend. My dad said we'd try again next month. I can't wait to sleep in a tent and look at the stars.",
  },
  {
    id: "club",
    title: "동아리 안내 방송",
    script: "The science club meets in the library on Fridays. If you're interested, fill out the form and hand it in by Wednesday. You'll need a pen and an old notebook.",
  },
];

// ---------- 결과 코드 내용 ----------

/** 학생 결과 → 코드에 담을 객체 (w 번호·별명, k 지문 확인 글자, s 단어별 상태, p 재생 횟수) */
export function resultFor(task, who, answer, playsUsed) {
  const a = align(task.script, answer);
  return {
    align: a,
    code: { w: who, k: scriptKey(task.script), s: a.words.map((w) => w.st).join(""), p: playsUsed },
  };
}

// ---------- 학급 모으기 ----------

/**
 * 결과 객체들(parseCodes 의 results) → 학급 지도 자료
 * 다른 과제의 코드(k 다름, 단어 수 다름, 모양 이상)는 빼고 mismatch 로 센다.
 */
export function aggregate(task, results) {
  const words = scriptWords(task.script);
  const k = scriptKey(task.script);
  const n = words.length;
  const ok = [];
  let mismatch = 0;
  for (const r of results) {
    if (!r || r.k !== k || typeof r.s !== "string" || r.s.length !== n || !/^[hserm]+$/.test(r.s)) { mismatch++; continue; }
    ok.push(r);
  }
  const total = ok.length;
  const perWord = words.map((w, i) => {
    let miss = 0, spell = 0;
    const byTag = {};
    for (const r of ok) {
      const st = r.s[i];
      if (st === "s") spell++;
      if (isMiss(st)) {
        miss++;
        for (const t of tagsFor(words, i, st)) byTag[t] = (byTag[t] || 0) + 1;
      }
    }
    const base = tagsFor(words, i, "m");
    const tags = TAG_ORDER.filter((t) => base.includes(t) || byTag[t]);
    return { i, text: w.text, norm: w.norm, miss, spell, rate: total ? miss / total : 0, tags, byTag };
  });
  const tagTotals = Object.fromEntries(TAG_ORDER.map((t) => [t, 0]));
  for (const r of ok) {
    const c = tagCounts(words, r.s);
    for (const t of TAG_ORDER) tagTotals[t] += c[t];
  }
  const tagRank = TAG_ORDER.map((t) => ({ tag: t, count: tagTotals[t] }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count || TAG_ORDER.indexOf(a.tag) - TAG_ORDER.indexOf(b.tag));
  const topWords = perWord.filter((w) => w.miss > 0)
    .sort((a, b) => b.miss - a.miss || a.i - b.i)
    .slice(0, 5);
  const students = ok.map((r) => {
    const heard = r.s.split("").filter((c) => c === "h" || c === "s").length;
    return {
      who: r.w || "(표시 없음)",
      heardPct: Math.round((heard / n) * 100),
      spell: r.s.split("").filter((c) => c === "s").length,
      top: topTag(tagCounts(words, r.s)),
      plays: Number.isFinite(r.p) ? r.p : null,
    };
  }).sort((a, b) => a.who.localeCompare(b.who, "ko", { numeric: true }));
  return { total, mismatch, words: perWord, tagRank, topWords, students, suggestions: suggest(tagRank, perWord) };
}

/** 규칙에 따라 만든 재지도 제안 3줄 (상위 유형의 팁 + 실제로 많이 놓친 단어 예) */
export function suggest(tagRank, perWord) {
  const lines = [];
  for (const { tag } of tagRank.slice(0, 3)) {
    const ex = perWord.filter((w) => w.miss > 0 && w.tags.includes(tag))
      .sort((a, b) => b.miss - a.miss || a.i - b.i).slice(0, 3).map((w) => w.norm);
    lines.push({ tag, text: `${TAGS[tag].label}: ${TAGS[tag].tip}`, examples: ex });
  }
  return lines;
}

// ---------- 가상 학급 ----------

/**
 * 가상 학생 30명의 결과 코드 내용. 같은 지문이면 늘 같은 결과(결정적).
 * 기능어·축약·연음 단어를 내용어보다 더 자주 놓치도록 만들었다 — 도구 사용법을 보여 주기 위한 지어낸 자료다.
 */
export function virtualClass(task, size = 30) {
  const words = scriptWords(task.script);
  const k = scriptKey(task.script);
  let seed = 0;
  for (const ch of k) seed = seed * 64 + ch.charCodeAt(0);
  const rnd = seeded(seed);
  const out = [];
  for (let s = 0; s < size; s++) {
    const ability = 0.45 + rnd() * 1.1; // 작을수록 잘 듣는 학생
    let st = "";
    words.forEach((w, i) => {
      const tags = tagsFor(words, i, "m");
      let p = 0.05;
      if (tags.includes("weak")) p = 0.28;
      if (tags.includes("contraction")) p = 0.34;
      if (tags.includes("linking")) p += 0.14;
      const endingWord = endingStems(w.norm).length > 0;
      p *= ability;
      const r = rnd();
      if (endingWord && r < 0.3 * ability) st += "e";
      else if (r < p) st += rnd() < 0.75 ? "m" : "r";
      else if (w.norm.length >= 6 && !tags.includes("weak") && rnd() < 0.08) st += "s";
      else st += "h";
    });
    out.push({ w: `${String(s + 1).padStart(2, "0")}번`, k, s: st, p: task.mode === "teacher" ? 0 : 1 + Math.floor(rnd() * task.plays) });
  }
  return out;
}
