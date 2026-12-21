// 문장 해부실 (Sentence Surgery) — 순수 계산 모듈 (DOM 없음, vitest 에서 import 가능)
//
// 과제 한 문항(item) 모양
//   { s: "영어 문장", v: [본동사 단어 번호…], h: 주어 핵심어 번호,
//     sp: [[시작, 끝, "rel"], …],   // 묶음(끝 번호 포함). 서로 엇갈리면 안 되고, 안에 넣는 것은 된다.
//     ko: "해석(선택)", n: "덧붙임(선택)" }
// 단어 번호는 tokenize(s) 결과의 순서(0부터).
//
// 학생이 단어를 잘못 누르면, 그 단어가 교사가 표시한 구조 중 '어디'에 있었는지로
// 오개념 이름을 붙인다 (AI 없음, 아래 규칙표 그대로).

import { check4, seeded } from "../shared/core.js";

export const PREFIX = "SS1";
export const MAX_ITEMS = 5;
export const MAX_CHARS = 220;
export const MAX_VERB = 3;

/** 묶음 종류 (코드, 이름) — 순서가 곧 화면의 선택 순서 */
export const SPAN_TYPES = [
  ["rel", "관계절"],
  ["part", "분사구"],
  ["toinf", "to부정사구"],
  ["ger", "동명사구"],
  ["prep", "전치사구"],
  ["ncl", "명사절"],
  ["ins", "삽입구"],
  ["adv", "부사절"],
];
export const SPAN_NAME = Object.fromEntries(SPAN_TYPES);

// ---------- 단어 나누기 ----------

const LEAD = /^[("'“‘\[«]+/;
const TRAIL = /[.,!?;:)"'”’\]»…]+$/;

/**
 * 문장 → 단어 목록. 문장부호는 단어에 붙여 두되 word(누르는 글자)와 따로 보관한다.
 * 공백으로 떨어진 문장부호(— 등)는 앞 단어 뒤에 붙인다.
 * 반환: [{ word, lead, trail }]
 */
export function tokenize(sentence) {
  const out = [];
  let pendingLead = "";
  for (const piece of String(sentence || "").trim().split(/\s+/)) {
    if (!piece) continue;
    const lead = (piece.match(LEAD) || [""])[0];
    const rest = piece.slice(lead.length);
    const trail = (rest.match(TRAIL) || [""])[0];
    const word = rest.slice(0, rest.length - trail.length);
    if (!word || !/[A-Za-z0-9]/.test(word)) {
      // 단어가 없는 조각(—, -, … 등)
      if (out.length) out[out.length - 1].trail += " " + piece;
      else pendingLead += piece + " ";
      continue;
    }
    out.push({ word, lead: pendingLead + lead, trail });
    pendingLead = "";
  }
  return out;
}

/** 화면에 보일 글자(문장부호 포함) */
export const tokenText = (t) => t.lead + t.word + t.trail;

// ---------- 묶음(구조) ----------

/** 두 묶음이 엇갈리는지(일부만 겹침) */
function crosses(a, b) {
  return (a[0] < b[0] && b[0] <= a[1] && a[1] < b[1]) || (b[0] < a[0] && a[0] <= b[1] && b[1] < a[1]);
}

/** 묶음이 모두 제대로 들어가 있는지(겹치면 안쪽에 완전히 들어가야 함) */
export function spansWellNested(spans) {
  for (let i = 0; i < spans.length; i++)
    for (let j = i + 1; j < spans.length; j++) if (crosses(spans[i], spans[j])) return false;
  return true;
}

/** 단어 i 를 감싸는 묶음들(바깥 → 안쪽 순) */
export function spansAt(spans, i) {
  return (spans || [])
    .filter((s) => s[0] <= i && i <= s[1])
    .sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]) || a[0] - b[0]);
}

/** 단어 i 를 감싸는 가장 안쪽 묶음, 없으면 null */
export function innermost(spans, i) {
  const all = spansAt(spans, i);
  return all.length ? all[all.length - 1] : null;
}

/**
 * 시각적 구문 배치(해부 결과). 묶음마다 새 줄을 열고 깊이만큼 들여 쓴다.
 * 묶음이 끝나면 바깥 묶음의 남은 단어가 원래 깊이에서 이어진다.
 * 반환: [{ depth, type: 묶음코드|null(이어지는 줄), toks: [단어 번호…] }]
 */
export function layout(item) {
  const n = tokenize(item.s).length;
  const spans = [...(item.sp || [])].sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  // 트리 만들기
  const root = { a: 0, b: n - 1, type: null, kids: [] };
  const stack = [root];
  for (const [a, b, type] of spans) {
    while (stack.length > 1 && !(stack[stack.length - 1].a <= a && b <= stack[stack.length - 1].b)) stack.pop();
    const node = { a, b, type, kids: [] };
    stack[stack.length - 1].kids.push(node);
    stack.push(node);
  }
  const lines = [];
  const walk = (node, depth) => {
    let cur = null;
    let first = true;
    const open = () => {
      cur = { depth, type: first ? node.type : null, toks: [] };
      first = false;
      lines.push(cur);
    };
    let k = 0;
    for (let i = node.a; i <= node.b; i++) {
      const kid = node.kids[k];
      if (kid && kid.a === i) {
        if (first && node.type) open(); // 묶음이 다른 묶음으로 바로 시작하면 이름만 있는 줄
        cur = null;
        first = false;
        walk(kid, depth + 1);
        i = kid.b;
        k++;
        continue;
      }
      if (!cur) open();
      cur.toks.push(i);
    }
  };
  if (n > 0) walk(root, 0);
  return lines;
}

// ---------- 과제 검사 ----------

/** 문항 하나의 문제점 목록(한국어). 빈 배열이면 통과 */
export function itemProblems(item) {
  const p = [];
  const s = String(item?.s || "").trim();
  if (!s) return ["문장이 비어 있습니다."];
  if (s.length > MAX_CHARS) p.push(`문장이 ${MAX_CHARS}자를 넘습니다(${s.length}자).`);
  const n = tokenize(s).length;
  if (n < 2) p.push("단어가 너무 적습니다.");
  const v = item.v || [];
  if (!v.length) p.push("본동사를 표시해 주세요.");
  if (v.length > MAX_VERB) p.push(`본동사는 ${MAX_VERB}단어까지 고를 수 있습니다.`);
  if (v.some((i) => !Number.isInteger(i) || i < 0 || i >= n)) p.push("본동사 표시가 문장 범위를 벗어났습니다.");
  if (!Number.isInteger(item.h) || item.h < 0 || item.h >= n) p.push("주어 핵심어를 표시해 주세요.");
  else if (v.includes(item.h)) p.push("주어 핵심어와 본동사가 같은 단어입니다.");
  const sp = item.sp || [];
  for (const x of sp) {
    if (!Array.isArray(x) || !Number.isInteger(x[0]) || !Number.isInteger(x[1]) || x[0] < 0 || x[1] >= n || x[0] > x[1] || !SPAN_NAME[x[2]])
      { p.push("묶음 표시 중 잘못된 것이 있습니다."); break; }
  }
  if (!spansWellNested(sp)) p.push("묶음이 서로 엇갈립니다. 한 묶음은 다른 묶음 안에 완전히 들어가야 합니다.");
  return p;
}

/** 과제 전체 검사 */
export function taskProblems(task) {
  const items = task?.items || [];
  if (!items.length) return ["문장을 하나 이상 넣어 주세요."];
  if (items.length > MAX_ITEMS) return [`문장은 ${MAX_ITEMS}개까지입니다.`];
  const out = [];
  items.forEach((it, i) => itemProblems(it).forEach((m) => out.push(`${i + 1}번 문장: ${m}`)));
  return out;
}

/** 결과 코드가 같은 과제에서 나왔는지 확인하는 4자 */
export function taskCheck(task) {
  return check4(JSON.stringify((task.items || []).map((it) => [it.s, it.v, it.h, it.sp || []])));
}

// ---------- 오개념 규칙표 ----------
// id → { label: 오개념 이름, tip: 학생에게 보일 한 줄, lesson: 교사용 재지도 제안 }

export const RULES = {
  V_REL: {
    label: "관계절 속 동사를 본동사로 봄",
    tip: "who·which·that 뒤의 동사는 앞 명사를 꾸미는 말 속 동사예요. 관계절을 괄호로 묶고 남은 동사를 찾아보세요.",
    lesson: "관계사(who/which/that)부터 다음 동사 덩어리까지 괄호로 묶는 연습을 2~3문장 함께 하고, 괄호 밖에 남은 동사가 본동사임을 확인시킵니다.",
  },
  V_PART: {
    label: "분사(준동사)를 본동사로 봄",
    tip: "명사 바로 뒤의 -ed/-ing 덩어리는 명사를 꾸미는 분사구예요. 앞에 be·have가 없으면 본동사가 아닙니다.",
    lesson: "'명사 + p.p./-ing + …' 묶음을 찾아 '~된/~하는'으로 앞 명사에 붙여 읽게 하고, 그 뒤에 오는 시제 있는 동사를 따로 표시하게 합니다.",
  },
  V_TOINF: {
    label: "to부정사를 본동사로 봄",
    tip: "to + 동사원형은 시제가 없어서 본동사가 될 수 없어요.",
    lesson: "to부정사구 전체를 한 덩어리(명사·형용사·부사)로 묶고, 시제를 바꿔 볼 수 있는 동사만 본동사라는 기준을 연습합니다.",
  },
  V_GER: {
    label: "동명사를 본동사로 봄",
    tip: "문장 맨 앞의 -ing가 '~하는 것'이면 주어예요. 그 덩어리가 끝난 뒤의 동사를 찾으세요.",
    lesson: "문장 첫 -ing 덩어리에 '~하는 것은'을 붙여 읽게 하고, 덩어리 끝에서 처음 나오는 시제 있는 동사를 본동사로 찾게 합니다.",
  },
  V_NCL: {
    label: "명사절 속 동사를 본동사로 봄",
    tip: "that·whether·what 절 안의 동사는 절 속 동사예요. 절 전체를 명사 하나로 보세요.",
    lesson: "that/whether/wh- 절을 '~라는 것'으로 묶어 명사 하나처럼 다루고, 절 밖의 동사를 본동사로 찾는 연습을 합니다.",
  },
  V_ADV: {
    label: "부사절 속 동사를 본동사로 봄",
    tip: "when·because·if 로 시작하는 절은 덧붙은 정보예요. 주절에서 동사를 찾으세요.",
    lesson: "접속사(when/because/if/although)로 시작하는 절을 묶어 옆으로 빼고, 남은 주절의 주어·동사를 찾는 활동을 합니다.",
  },
  V_INS: {
    label: "삽입구 속 말을 본동사로 봄",
    tip: "콤마나 대시 사이의 말은 빼고 읽어도 문장이 됩니다.",
    lesson: "콤마·대시 사이 삽입구를 지우고 읽어 보게 한 뒤, 남은 문장에서 주어·동사를 찾게 합니다.",
  },
  V_PREP: {
    label: "전치사구 속 단어를 동사로 봄",
    tip: "전치사(of, in, near…) 뒤에는 명사가 와요. 전치사구를 묶고 넘어가세요.",
    lesson: "전치사 + 명사 덩어리를 먼저 지우는 '가지치기' 순서를 함께 연습합니다.",
  },
  V_PARTIAL: {
    label: "동사 덩어리 중 일부만 고름",
    tip: "조동사·have·be는 뒤 동사와 한 덩어리예요. has improved, will go처럼 함께 고르세요.",
    lesson: "조동사·완료·수동 형태(has p.p., is p.p., will + 동사원형)를 한 덩어리로 묶어 보는 짧은 확인을 합니다.",
  },
  V_OTHER: {
    label: "동사가 아닌 단어를 고름",
    tip: "시제가 있는 동사(현재형·과거형, 또는 조동사 + 동사)를 찾아보세요.",
    lesson: "'시제를 바꿔 볼 수 있는 단어가 본동사'라는 기준으로 품사 구분을 다시 짚습니다.",
  },
  S_NEAR: {
    label: "동사 바로 앞 명사를 주어로 봄 (수 일치 함정)",
    tip: "동사 바로 앞 명사가 주어라는 보장은 없어요. 꾸미는 덩어리를 묶으면 진짜 주어가 보입니다.",
    lesson: "주어와 동사 사이에 낀 꾸밈 덩어리를 묶어 지우고, 남은 명사와 동사의 수 일치(단수/복수)를 확인하는 문장을 몇 개 더 다룹니다.",
  },
  S_PREP: {
    label: "전치사구 속 명사를 주어로 봄 (of 뒤 명사 등)",
    tip: "of·in·with 뒤 명사는 주어가 될 수 없어요. 전치사구를 묶고 그 앞 명사를 보세요.",
    lesson: "'The number of …', 'One of …', 'A list of …' 같은 문장에서 of 앞 명사가 주어임을 확인하고, 동사의 수를 맞히게 합니다.",
  },
  S_REL: {
    label: "관계절 속 말을 주어로 봄",
    tip: "관계절은 앞 명사를 꾸미는 말이에요. 관계절 바로 앞 명사를 보세요.",
    lesson: "관계절을 괄호로 묶은 뒤 괄호 바로 앞 명사가 문장 주어임을 확인시킵니다.",
  },
  S_PART: {
    label: "분사구 속 말을 주어로 봄",
    tip: "분사구(-ed/-ing 덩어리)는 앞 명사를 꾸며요. 꾸밈을 받는 명사가 주어입니다.",
    lesson: "분사구를 묶어 '누가 ~된/~하는 것인지' 앞 명사와 연결하게 합니다.",
  },
  S_TOINF: {
    label: "to부정사구 속 명사를 주어로 봄",
    tip: "to부정사구가 주어일 때는 덩어리 전체가 주어이고, 핵심은 맨 앞 to예요.",
    lesson: "To + 동사원형 … 덩어리를 '~하는 것은'으로 묶어 주어 한 덩어리로 보게 합니다.",
  },
  S_GER: {
    label: "동명사구 속 명사를 주어로 봄",
    tip: "-ing로 시작하는 덩어리 전체가 주어이고, 핵심은 맨 앞 -ing예요.",
    lesson: "동명사구 안의 목적어(명사)와 문장 주어를 구별하는 연습을 합니다. 동명사 주어는 단수 취급이라는 점도 함께 짚습니다.",
  },
  S_NCL: {
    label: "명사절 속 주어를 문장 주어로 봄",
    tip: "that·whether·what 절 안의 주어는 절 속 주어예요.",
    lesson: "명사절을 한 덩어리로 묶고, 절 속 주어·동사와 문장 전체의 주어·동사를 두 층으로 나눠 표시하게 합니다.",
  },
  S_ADV: {
    label: "부사절 속 주어를 문장 주어로 봄",
    tip: "부사절의 주어가 아니라 주절의 주어를 찾으세요.",
    lesson: "부사절과 주절을 나눠 쓰고 각 절의 주어·동사를 따로 찾게 합니다.",
  },
  S_INS: {
    label: "삽입구 속 말을 주어로 봄",
    tip: "콤마·대시 사이 말을 빼고 다시 읽어 보세요.",
    lesson: "삽입구를 지운 문장에서 주어를 다시 찾게 합니다.",
  },
  S_REAL: {
    label: "가주어 It 대신 진주어를 고름",
    tip: "뜻으로는 맞는 생각이에요. 다만 문장의 주어 자리는 가주어 It이 차지하고, 진짜 내용은 뒤 to부정사·that절에 있습니다.",
    lesson: "It … to/that 구문에서 '자리 주어(It)'와 '내용 주어(to…/that…)'를 나눠 표시하게 하고, 진주어를 앞으로 옮겨 다시 써 보게 합니다.",
  },
  S_NOTHEAD: {
    label: "주어 덩어리에서 핵심어가 아닌 말을 고름",
    tip: "the, my 같은 꾸밈말이 아니라 덩어리의 중심 명사(대명사)를 고르세요.",
    lesson: "주어 덩어리에서 꾸밈말을 하나씩 지워 마지막에 남는 중심 명사를 찾게 합니다.",
  },
  S_AFTER: {
    label: "동사 뒤 말(목적어·보어)을 주어로 봄",
    tip: "평서문에서 주어는 보통 본동사 앞에 있어요.",
    lesson: "'누가/무엇이 + 동사 + 누구를/무엇을' 순서로 문장을 세 칸에 나눠 적는 활동을 합니다.",
  },
  S_VERB: {
    label: "동사를 주어로 고름",
    tip: "주어는 동작을 하는 쪽(명사·대명사)이에요.",
    lesson: "품사(명사/동사) 구분부터 짧게 다시 확인합니다.",
  },
};

const V_BY_TYPE = { rel: "V_REL", part: "V_PART", toinf: "V_TOINF", ger: "V_GER", ncl: "V_NCL", adv: "V_ADV", ins: "V_INS", prep: "V_PREP" };
const S_BY_TYPE = { rel: "S_REL", part: "S_PART", toinf: "S_TOINF", ger: "S_GER", ncl: "S_NCL", adv: "S_ADV", ins: "S_INS", prep: "S_PREP" };

/** 동사로 잘못 누른 단어 t 의 오개념 id */
export function diagnoseVerbToken(item, t) {
  const inner = innermost(item.sp, t);
  return inner ? V_BY_TYPE[inner[2]] : "V_OTHER";
}

/** 주어로 잘못 누른 단어 t 의 오개념 id (규칙 순서가 중요) */
export function diagnoseSubjectToken(item, t) {
  const toks = tokenize(item.s);
  const v = [...item.v].sort((a, b) => a - b);
  const firstV = v[0], lastV = v[v.length - 1];
  const sp = item.sp || [];
  if (item.v.includes(t)) return "S_VERB";
  // 가주어 It: 동사 뒤 to부정사구·명사절을 고른 경우
  if (toks[item.h] && toks[item.h].word.toLowerCase() === "it" && t > lastV &&
      spansAt(sp, t).some((s) => s[2] === "toinf" || s[2] === "ncl")) return "S_REAL";
  // 주어와 동사 사이에 낀 묶음의 마지막 단어, 또는 동사 바로 앞 단어(묶음 안)
  const between = sp.some((s) => s[0] > item.h && s[1] < firstV && s[1] === t);
  if (t < firstV && (between || (t === firstV - 1 && innermost(sp, t)))) return "S_NEAR";
  const inner = innermost(sp, t);
  if (inner) return S_BY_TYPE[inner[2]];
  return t > lastV ? "S_AFTER" : "S_NOTHEAD";
}

/**
 * 한 문항 채점(진단용). vt: 학생이 누른 본동사 번호들, st: 주어로 누른 번호
 * 본동사 판정
 *   ok   — 표시와 똑같이 고름
 *   part — 여러 단어 동사(has been 등) 중 일부만 고르고 틀린 단어는 없음
 *   no   — 그 밖. 표시에 없는 단어 중 가장 앞 단어로 오개념을 붙인다.
 * 반환: { v, s, vd, sd, vBad, }  vd/sd = 오개념 id 또는 null, vBad = 진단에 쓴 단어 번호
 */
export function judgeItem(item, vt, st) {
  const want = new Set(item.v);
  const got = [...new Set(vt || [])].sort((a, b) => a - b);
  const extra = got.filter((i) => !want.has(i));
  let v, vd = null, vBad = null;
  if (!extra.length && got.length === want.size && got.length > 0) v = "ok";
  else if (!extra.length && got.length > 0) { v = "part"; vd = "V_PARTIAL"; }
  else if (extra.length) { v = "no"; vBad = extra[0]; vd = diagnoseVerbToken(item, vBad); }
  else { v = "no"; vd = "V_OTHER"; }
  let s = "no", sd = null;
  if (st === item.h) s = "ok";
  else if (Number.isInteger(st)) sd = diagnoseSubjectToken(item, st);
  return { v, s, vd, sd, vBad };
}

// ---------- 결과 코드 ----------

/** 학생 결과 → 코드에 넣을 객체. answers: [{ v:[…], s: n }] */
export function packResult(task, who, answers) {
  return { w: who, k: taskCheck(task), a: answers.map((x) => [[...x.v].sort((a, b) => a - b), x.s]) };
}

/** 코드에서 꺼낸 객체가 이 과제에 맞는지 확인하고 답을 돌려준다. 문제가 있으면 null */
export function unpackResult(task, r) {
  if (!r || !Array.isArray(r.a) || r.a.length !== task.items.length) return null;
  const out = [];
  for (let i = 0; i < r.a.length; i++) {
    const n = tokenize(task.items[i].s).length;
    const x = r.a[i];
    if (!Array.isArray(x) || !Array.isArray(x[0]) || x[0].length > MAX_VERB) return null;
    if (!x[0].every((t) => Number.isInteger(t) && t >= 0 && t < n)) return null;
    if (!(Number.isInteger(x[1]) && x[1] >= 0 && x[1] < n)) return null;
    out.push({ v: x[0], s: x[1] });
  }
  return out;
}

// ---------- 학급 집계 ----------

const byLabel = (a, b) => String(a).localeCompare(String(b), "ko", { numeric: true });

/**
 * results: parseCodes 로 얻은 객체들.
 * 다른 과제의 코드는 mismatch, 모양이 이상한 코드는 invalid 로 세고 뺀다.
 */
export function aggregate(task, results) {
  const k = taskCheck(task);
  const items = task.items.map((it) => {
    const n = tokenize(it.s).length;
    return { n: 0, vCount: Array(n).fill(0), sCount: Array(n).fill(0), vOk: 0, vPart: 0, sOk: 0, both: 0 };
  });
  const mis = new Map();
  const students = [];
  let mismatch = 0, invalid = 0;
  for (const r of results) {
    if (r.k !== k) { mismatch++; continue; }
    const ans = unpackResult(task, r);
    if (!ans) { invalid++; continue; }
    const marks = [];
    ans.forEach((a, i) => {
      const it = task.items[i];
      const agg = items[i];
      const j = judgeItem(it, a.v, a.s);
      agg.n++;
      a.v.forEach((t) => agg.vCount[t]++);
      agg.sCount[a.s]++;
      if (j.v === "ok") agg.vOk++;
      if (j.v === "part") agg.vPart++;
      if (j.s === "ok") agg.sOk++;
      if (j.v === "ok" && j.s === "ok") agg.both++;
      for (const id of [j.vd, j.sd]) {
        if (!id) continue;
        if (!mis.has(id)) mis.set(id, { id, ...RULES[id], count: 0, who: new Set(), byItem: Array(task.items.length).fill(0) });
        const m = mis.get(id);
        m.count++;
        m.who.add(r.w || `(이름 없음 ${students.length + 1})`);
        m.byItem[i]++;
      }
      marks.push({ v: j.v, s: j.s });
    });
    students.push({ w: r.w || "(이름 없음)", marks });
  }
  students.sort((a, b) => byLabel(a.w, b.w));
  const misconceptions = [...mis.values()]
    .map((m) => ({ id: m.id, label: m.label, tip: m.tip, lesson: m.lesson, count: m.count, students: m.who.size,
      byItem: m.byItem, topItem: m.byItem.indexOf(Math.max(...m.byItem)) }))
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
  return { n: students.length, mismatch, invalid, items, misconceptions, students };
}

/** 규칙에 따라 만든 재지도 제안 (문장 목록) */
export function suggestions(task, agg) {
  if (!agg.n) return [];
  const out = [];
  const top = agg.misconceptions.slice(0, 3);
  top.forEach((m, i) => {
    const where = `${m.topItem + 1}번 문장`;
    out.push(`${i === 0 ? "가장 많이 나온" : "다음으로 많이 나온"} 오개념은 '${m.label}'입니다(${m.count}회, 학생 ${m.students}명, ${where}에서 가장 많음). ${m.lesson}`);
  });
  // 가장 어려웠던 문장
  let worst = -1, worstRate = 1;
  agg.items.forEach((it, i) => {
    const rate = it.n ? it.both / it.n : 1;
    if (rate < worstRate) { worstRate = rate; worst = i; }
  });
  if (worst >= 0 && worstRate < 0.6) {
    out.push(`${worst + 1}번 문장은 주어·본동사를 둘 다 찾은 학생이 ${Math.round(worstRate * 100)}%입니다. 수업 시작할 때 이 문장을 칠판에 다시 해부해 보는 것을 권합니다.`);
  }
  if (!top.length) out.push("모든 학생이 모든 문장의 주어·본동사를 찾았습니다. 더 긴 문장(묶음이 두세 겹인 문장)으로 넘어가도 좋겠습니다.");
  return out;
}

// ---------- 고1 예시 문장 (직접 지은 문장) ----------

export const SAMPLE_TITLE = "고1 긴 문장 해부 연습";

export const SAMPLES = [
  {
    s: "The students who live near the school often arrive late.",
    v: [8], h: 1, sp: [[2, 6, "rel"], [4, 6, "prep"]],
    ko: "학교 근처에 사는 학생들이 자주 늦게 도착한다.",
    n: "who live near the school 은 students 를 꾸미는 관계절입니다.",
  },
  {
    s: "Reading English novels every night has improved my vocabulary a lot.",
    v: [5, 6], h: 0, sp: [[0, 4, "ger"]],
    ko: "매일 밤 영어 소설을 읽는 것이 내 어휘력을 많이 늘려 주었다.",
    n: "동명사 주어는 단수로 받아 has 를 씁니다.",
  },
  {
    s: "The number of students in the science club has doubled since last year.",
    v: [8, 9], h: 1, sp: [[2, 7, "prep"], [4, 7, "prep"], [10, 12, "prep"]],
    ko: "과학 동아리 학생 수가 작년 이후로 두 배가 되었다.",
    n: "주어는 students 가 아니라 number 입니다. 그래서 have 가 아닌 has 가 옵니다.",
  },
  {
    s: "The letter written by my grandmother made everyone in the room cry.",
    v: [6], h: 1, sp: [[2, 5, "part"], [3, 5, "prep"], [8, 10, "prep"]],
    ko: "할머니가 쓰신 편지가 방 안의 모든 사람을 울게 했다.",
    n: "written 은 앞에 be·have 가 없으므로 letter 를 꾸미는 분사입니다.",
  },
  {
    s: "It is important to get enough sleep before an exam.",
    v: [1], h: 0, sp: [[3, 9, "toinf"], [7, 9, "prep"]],
    ko: "시험 전에 잠을 충분히 자는 것이 중요하다.",
    n: "It 은 가주어, to get enough sleep before an exam 이 진주어입니다. 주어 자리에는 It 이 있습니다.",
  },
];

export function sampleTask() {
  return { v: 1, title: SAMPLE_TITLE, items: SAMPLES.map((x) => ({ ...x, v: [...x.v], sp: x.sp.map((s) => [...s]) })) };
}

// ---------- 가상 학급 ----------
// 예시 문장에는 실제 교실에서 흔한 오답 쪽으로 무게를 준다(가상 자료임을 화면에 늘 표시).
// [본동사로 누른 단어들, 무게] / [주어로 누른 단어, 무게]
const SAMPLE_HINTS = {
  [SAMPLES[0].s]: { d: 0.5, vd: [[[3], 7], [[3, 8], 2], [[7], 1]], sd: [[6, 5], [2, 2], [0, 1]] },
  [SAMPLES[1].s]: { d: 0.25, vd: [[[0], 5], [[6], 4], [[2], 1]], sd: [[2, 6], [8, 2], [1, 1]] },
  [SAMPLES[2].s]: { d: 0.3, vd: [[[9], 2], [[8], 1]], sd: [[3, 8], [7, 3], [0, 1]] },
  [SAMPLES[3].s]: { d: 0.35, vd: [[[2], 8], [[11], 2]], sd: [[5, 7], [7, 1], [0, 1]] },
  [SAMPLES[4].s]: { d: 0.2, vd: [[[4], 6], [[2], 2]], sd: [[3, 5], [6, 3], [2, 1]] },
};

/** 예시가 아닌 문장에서 쓸 대략의 오답 후보(묶음 표시로부터) */
function guessHints(item) {
  const vd = [], sd = [];
  const firstV = Math.min(...item.v);
  for (const [a, b, type] of item.sp || []) {
    if (type === "rel" || type === "ncl" || type === "adv") { if (a + 1 <= b) vd.push([[a + 1], 3]); }
    else if (type === "part" || type === "ger") vd.push([[a], 3]);
    else if (type === "toinf") vd.push([[Math.min(a + 1, b)], 2]);
    if (b < firstV && a > item.h) sd.push([b, 3]);
    else if (type === "prep" && a > item.h && a < firstV) sd.push([b, 2]);
  }
  if (item.v.length > 1) vd.push([[Math.max(...item.v)], 2]);
  if (item.h > 0) sd.push([item.h - 1, 1]);
  return { d: 0.25, vd, sd };
}

function pick(rand, options) {
  const total = options.reduce((s, o) => s + o[1], 0);
  let x = rand() * total;
  for (const o of options) { x -= o[1]; if (x <= 0) return o[0]; }
  return options[options.length - 1][0];
}

/** 가상 학생 30명의 결과 객체(코드를 풀었을 때와 같은 모양). 같은 seed → 같은 결과 */
export function virtualResults(task, count = 30, seed = 20261221) {
  const rand = seeded(seed);
  const out = [];
  for (let s = 0; s < count; s++) {
    const ability = 0.4 + rand() * 0.55; // 0.4 ~ 0.95
    const a = task.items.map((it) => {
      const hint = SAMPLE_HINTS[it.s] || guessHints(it);
      const n = tokenize(it.s).length;
      const pv = Math.min(0.95, Math.max(0.05, ability - hint.d + 0.35));
      const ps = Math.min(0.95, Math.max(0.05, ability - hint.d + 0.4));
      let v = [...it.v];
      if (rand() > pv && hint.vd.length) v = [...pick(rand, hint.vd)];
      let sub = it.h;
      if (rand() > ps && hint.sd.length) sub = pick(rand, hint.sd);
      v = v.filter((t) => t >= 0 && t < n).sort((x, y) => x - y);
      if (!v.length) v = [...it.v];
      if (sub < 0 || sub >= n) sub = it.h;
      return [v, sub];
    });
    out.push({ w: `가상${String(s + 1).padStart(2, "0")}`, k: taskCheck(task), a });
  }
  return out;
}
