// 근거 지도 (Evidence Map) — 화면과 무관한 계산만 모아 둔 파일.
// 브라우저와 vitest 양쪽에서 import 한다. DOM 을 쓰지 않는다.
//
// 과제(task) 모양
//   { v:1, k:"em", title, q: 발문, s: [문장…], o: [선택지…], a: 정답 번호(0부터),
//     key: [정답 근거 문장 번호 1~2개], trap: [{ i: 문장 번호, t: 함정 유형 }] }
// 결과 코드 속 결과(result) 모양
//   { w: 번호·별명, c: 과제 확인 문자, a: 고른 답, e: [근거 문장 번호], f: 확신도(0 확실, 1 보통, 2 찍음, 없으면 -1) }

import { check4, makeCode, parseCodes, seeded } from "../shared/core.js";

export const PREFIX = "EM1";
export const MAX_CHARS = 900;
export const MAX_EVIDENCE = 2;

// ---------- 문장 나누기 ----------

// 마침표가 붙어도 문장이 끝나지 않는 약어 (소문자로 비교)
const ABBR = new Set([
  "mr", "mrs", "ms", "dr", "prof", "st", "jr", "sr", "vs", "etc", "e.g", "i.e", "cf", "fig", "no", "vol",
  "u.s", "u.k", "u.n", "a.m", "p.m", "approx", "dept", "est", "inc", "ltd", "co", "mt",
]);
// 문장을 끝낼 수도 있는 약어: 뒤가 대문자로 시작하면 문장 끝으로 본다
const ABBR_CAN_END = new Set(["etc", "a.m", "p.m", "u.s", "u.k", "inc", "ltd", "co"]);
// 뒤 단어가 대문자여도 문장 끝이 아닌 칭호
const TITLES = new Set(["mr", "mrs", "ms", "dr", "prof", "st", "jr", "sr", "mt"]);

/**
 * 영어 지문을 문장으로 나눈다.
 * - . ? ! 뒤에 (닫는 따옴표·괄호가 오고) 공백이 있고, 다음 글자가 대문자·숫자·여는 따옴표일 때만 자른다.
 *   → 3.5, "Stop!" he said 같은 경우는 자르지 않는다.
 * - Mr. Dr. e.g. U.S. 같은 약어 뒤에서는 자르지 않는다 (etc. U.S. 등은 뒤가 대문자면 자른다).
 * 완벽하지 않으므로 교사가 문장 목록을 직접 고칠 수 있게 한다.
 */
export function splitSentences(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (!t) return [];
  const out = [];
  let start = 0;
  const re = /[.?!]+["'”’)\]]*(?=\s+(["'“‘(\[]?)([A-Z0-9가-힣])|\s*$)/g;
  for (const m of t.matchAll(re)) {
    const end = m.index + m[0].length;
    if (m[0].startsWith(".") && !m[0].includes("?") && !m[0].includes("!")) {
      // 마침표 바로 앞 단어(약어 후보)
      const before = t.slice(start, m.index);
      const word = (/([A-Za-z](?:[A-Za-z.]*[A-Za-z])?)$/.exec(before) || [])[1] || "";
      const lw = word.toLowerCase();
      const atEnd = end >= t.length;
      if (!atEnd && ABBR.has(lw)) {
        const nextIsUpper = /^\s+["'“‘(\[]?[A-Z]/.test(t.slice(end));
        if (TITLES.has(lw) || !ABBR_CAN_END.has(lw) || !nextIsUpper) continue;
        // U.S. 뒤 대문자: 흔히 고유명사(“the U.S. Army”)보다 문장 끝이 많다고 보고 자른다
      }
      // 한 글자 대문자 + 마침표 (이니셜: J. K. Rowling)
      if (!atEnd && /^[A-Z]$/.test(word)) continue;
    }
    const piece = t.slice(start, end).trim();
    if (piece) out.push(piece);
    start = end;
  }
  const rest = t.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

// ---------- 함정 유형 ----------

export const TRAP_TYPES = {
  belief: {
    label: "통념 제시",
    student: "이 문장은 많은 사람이 흔히 믿는 생각을 소개하는 문장이에요. 이런 글은 뒤에서 But, However 같은 말로 글쓴이의 생각을 밝히는 경우가 많아서, 첫머리의 통념은 글쓴이의 주장이 아닐 때가 많습니다.",
    lesson: "‘통념 → 반박’ 구조 짧은 수업: Many people think… / However… 가 나오는 지문 두세 개에서 통념 문장과 글쓴이 주장 문장에 각각 다른 표시를 하게 해 보세요.",
  },
  concession: {
    label: "양보",
    student: "Of course, It is true that… 처럼 다른 의견을 일단 인정해 주는 문장(양보)이에요. 글쓴이의 진짜 주장은 보통 그 뒤 but, however 다음에 나옵니다.",
    lesson: "‘양보 → 주장’ 신호어 정리: Of course / It is true that / Admittedly 뒤에 오는 but·however 문장을 찾아 주장에 밑줄 긋는 연습을 해 보세요.",
  },
  example: {
    label: "예시",
    student: "구체적인 예를 드는 문장이에요. 예시는 주장을 뒷받침하지만, 예시만 보고 고르면 글 전체보다 좁은 선택지에 끌리기 쉬워요. 이 예가 무엇을 보여 주려는 것인지 앞뒤 문장에서 찾아보세요.",
    lesson: "‘예시 → 일반화’ 연습: 예시 문장을 하나 주고 ‘이 예가 증명하려는 한 문장’을 지문에서 찾게 하거나 직접 써 보게 해 보세요.",
  },
  detail: {
    label: "세부 정보",
    student: "글에 나오는 세부 정보(사실 하나, 숫자 등)예요. 선택지에 같은 단어가 보이면 끌리기 쉽지만, 세부 정보 하나가 글 전체의 요지가 되기는 어렵습니다.",
    lesson: "‘같은 단어 = 정답’ 함정 다루기: 지문 단어가 그대로 들어간 오답 선택지를 보여 주고, 그 단어가 글에서 맡은 역할(세부인지 중심인지)을 말하게 해 보세요.",
  },
};

export const CONFIDENCE = ["확실", "보통", "찍음"];

// ---------- 과제 ----------

/** 과제 확인 문자: 지문·정답 근거·정답이 같아야 같은 과제로 본다 */
export function taskCheck(task) {
  return check4(JSON.stringify([task.s, task.key, task.a]));
}

/** 과제 검사. 문제가 없으면 빈 배열, 있으면 교사에게 보여 줄 한국어 문장들 */
export function validateTask(task) {
  const errs = [];
  const s = Array.isArray(task?.s) ? task.s : [];
  const o = Array.isArray(task?.o) ? task.o : [];
  if (s.length < 2) errs.push("지문을 두 문장 이상 넣어 주세요.");
  if (s.join(" ").length > MAX_CHARS) errs.push(`지문이 ${MAX_CHARS}자를 넘습니다. 조금 줄여 주세요.`);
  if (!String(task?.q || "").trim()) errs.push("발문(예: 다음 글의 요지로 가장 적절한 것은?)을 넣어 주세요.");
  if (o.length < 3 || o.length > 5) errs.push("선택지는 3~5개가 필요합니다.");
  if (o.some((x) => !String(x).trim())) errs.push("비어 있는 선택지가 있습니다.");
  if (!Number.isInteger(task?.a) || task.a < 0 || task.a >= o.length) errs.push("정답 선택지를 골라 주세요.");
  const key = Array.isArray(task?.key) ? task.key : [];
  if (key.length < 1 || key.length > MAX_EVIDENCE) errs.push("정답 근거 문장을 1~2개 표시해 주세요.");
  if (key.some((i) => !Number.isInteger(i) || i < 0 || i >= s.length)) errs.push("정답 근거 문장 번호가 지문에 없습니다.");
  const trap = Array.isArray(task?.trap) ? task.trap : [];
  for (const tr of trap) {
    if (!Number.isInteger(tr?.i) || tr.i < 0 || tr.i >= s.length) errs.push("함정 문장 번호가 지문에 없습니다.");
    else if (key.includes(tr.i)) errs.push(`${tr.i + 1}번 문장이 정답 근거와 함정에 함께 표시되어 있습니다.`);
    if (!TRAP_TYPES[tr?.t]) errs.push("함정 유형을 골라 주세요.");
  }
  return errs;
}

export function trapAt(task, i) {
  return (task.trap || []).find((tr) => tr.i === i) || null;
}

// ---------- 학생 결과 ----------

/** 학생 결과 객체를 만든다 (결과 코드에 들어갈 내용) */
export function makeResult(task, who, answer, evidence, conf) {
  return { w: who, c: taskCheck(task), a: answer, e: [...evidence].sort((x, y) => x - y), f: Number.isInteger(conf) ? conf : -1 };
}

export function makeResultCode(task, who, answer, evidence, conf) {
  return makeCode(PREFIX, makeResult(task, who, answer, evidence, conf));
}

/** 2×2 칸: oo 답O근거O, ox 답O근거X, xo 답X근거O, xx 답X근거X */
export function classify(task, r) {
  const ansOk = r.a === task.a;
  const evOk = (r.e || []).some((i) => task.key.includes(i));
  return (ansOk ? "o" : "x") + (evOk ? "o" : "x");
}

/** 결과 하나가 이 과제에 맞는 모양인지 */
function wellFormed(task, r) {
  return Number.isInteger(r.a) && r.a >= 0 && r.a < task.o.length &&
    Array.isArray(r.e) && r.e.length >= 1 && r.e.length <= MAX_EVIDENCE &&
    r.e.every((i) => Number.isInteger(i) && i >= 0 && i < task.s.length);
}

/** 학생 본인에게 보여 줄 피드백 (점수 없음) */
export function studentFeedback(task, r) {
  const cell = classify(task, r);
  const msgs = {
    oo: "답과 근거 문장 모두 글의 중심을 짚었어요. 그 문장이 왜 답의 근거가 되는지 친구에게 한 문장으로 설명해 볼 수 있다면 충분히 이해한 거예요.",
    ox: "답은 맞았어요. 그런데 고른 근거 문장은 이 글의 핵심 문장과 달라요. 아래 ‘핵심 근거’ 문장을 읽고, 그 문장이 왜 답이 되는지 생각해 보세요.",
    xo: "근거 문장은 제대로 찾았어요. 그 문장의 뜻을 어떻게 읽었는지 한 번 더 살펴보면 답까지 닿을 수 있어요. 모르는 단어나 구조가 있었는지 확인해 보세요.",
    xx: "이번에는 답과 근거가 모두 다른 곳을 가리켰어요. 글이 어떤 흐름(예: 흔한 생각 → 반박, 예시 → 주장)으로 짜여 있는지 먼저 보면 핵심 문장을 찾기 쉬워요.",
  };
  const traps = (r.e || []).map((i) => trapAt(task, i)).filter(Boolean)
    .map((tr) => ({ i: tr.i, type: tr.t, label: TRAP_TYPES[tr.t].label, text: TRAP_TYPES[tr.t].student }));
  const extra = [];
  if (cell[0] === "o" && r.f === 2) extra.push("찍어서 맞혔다면 운도 실력이지만, 다음에도 맞히려면 핵심 근거 문장을 한 번 더 확인해 두세요.");
  if (cell === "ox" && r.f === 0) extra.push("확실하다고 골랐는데 근거가 달랐다면, 답을 고른 진짜 이유가 무엇이었는지 떠올려 보세요.");
  return { cell, answerOk: cell[0] === "o", evidenceOk: cell[1] === "o", message: msgs[cell], traps, extra };
}

// ---------- 학급 집계 ----------

export const CELLS = {
  oo: { title: "답 맞음 · 근거 맞음", move: "설명 역할 맡기기: 근거 문장이 왜 답이 되는지 짝에게 설명하게 하세요." },
  ox: { title: "답 맞음 · 근거 틀림", move: "운 또는 부분 이해일 수 있습니다. 정답 근거 문장을 다시 찾게 하고, 왜 그 문장인지 말하게 해 보세요." },
  xo: { title: "답 틀림 · 근거 맞음", move: "근거는 찾았지만 해석에서 막혔습니다. 그 문장을 함께 끊어 읽고 해석해 보세요." },
  xx: { title: "답 틀림 · 근거 틀림", move: "글 구조(통념 → 반박, 예시 → 주장 등)부터 다시 보세요. 신호어에 표시하며 읽는 연습이 도움이 됩니다." },
};

/** 번호순 정렬 (1번, 2번, 10번 …) */
export function byLabel(a, b) {
  return String(a.w || "").localeCompare(String(b.w || ""), "ko", { numeric: true });
}

/**
 * 붙여 넣은 텍스트 → 학급 집계.
 * 다른 과제의 코드(확인 문자가 다름)와 모양이 맞지 않는 코드는 빼고 수를 센다.
 */
export function analyzePaste(task, text) {
  const parsed = parseCodes(PREFIX, text);
  return { ...aggregate(task, parsed.results), bad: parsed.bad, dup: parsed.dup, replaced: parsed.replaced };
}

export function aggregate(task, results) {
  const tc = taskCheck(task);
  const used = [];
  let mismatch = 0, malformed = 0;
  for (const r of results) {
    if (r.c !== tc) { mismatch++; continue; }
    if (!wellFormed(task, r)) { malformed++; continue; }
    used.push(r);
  }
  const n = used.length;
  const cells = {};
  for (const k of Object.keys(CELLS)) cells[k] = { n: 0, conf: [0, 0, 0], noConf: 0 };
  const heat = task.s.map(() => 0);
  const options = task.o.map(() => ({ n: 0, ev: task.s.map(() => 0) }));
  const rows = [];
  for (const r of used) {
    const cell = classify(task, r);
    cells[cell].n++;
    if (r.f >= 0 && r.f <= 2) cells[cell].conf[r.f]++; else cells[cell].noConf++;
    for (const i of r.e) { heat[i]++; options[r.a].ev[i]++; }
    options[r.a].n++;
    rows.push({ w: r.w || "(표시 없음)", a: r.a, e: r.e, f: r.f, cell });
  }
  rows.sort(byLabel);
  return { total: n, mismatch, malformed, cells, heat, options: options.map((o, idx) => ({ ...o, top: topEvidence(o.ev), correct: idx === task.a })), rows };
}

/** 한 선택지를 고른 학생들이 가장 많이 근거로 고른 문장 (동점이면 앞 문장). 없으면 null */
export function topEvidence(ev) {
  let best = -1, bestN = 0;
  ev.forEach((c, i) => { if (c > bestN) { best = i; bestN = c; } });
  return best < 0 ? null : { i: best, n: bestN };
}

/**
 * 오답 선택지 ↔ 근거 문장 연결: 오답별로 그 오답을 고른 학생 수와 가장 많이 근거로 고른 문장.
 * 학생 수가 많은 오답부터.
 */
export function distractorLinks(task, agg) {
  return agg.options
    .map((o, idx) => ({ option: idx, n: o.n, top: o.top, trap: o.top ? trapAt(task, o.top.i) : null, isKey: o.top ? task.key.includes(o.top.i) : false }))
    .filter((x) => x.option !== task.a && x.n > 0)
    .sort((x, y) => y.n - x.n || x.option - y.option);
}

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

/**
 * 규칙에 따라 만든 재지도 제안. AI 가 아니라 아래 규칙으로만 만든다.
 * 반환: [{ title, why }]
 */
export function suggestions(task, agg) {
  const out = [];
  const n = agg.total;
  if (!n) return out;
  const c = agg.cells;
  const wrong = c.xo.n + c.xx.n;

  // 1) 오답 학생 가운데 같은 유형의 함정 문장을 근거로 고른 학생이 많으면 → 그 함정 유형 수업
  //    (예: 양보 문장이 두 개면 둘을 합쳐 센다. 한 학생은 유형마다 한 번만 센다)
  if (wrong >= 2) {
    const byType = {};
    for (const r of agg.rows.filter((r) => r.cell[0] === "x")) {
      const types = new Set(r.e.map((i) => trapAt(task, i)?.t).filter(Boolean));
      for (const t of types) byType[t] = (byType[t] || 0) + 1;
    }
    const ranked = Object.entries(byType).sort((x, y) => y[1] - x[1]);
    for (const [t, cnt] of ranked) {
      const share = pct(cnt, wrong);
      if (share < 30) break;
      const where = (task.trap || []).filter((tr) => tr.t === t).map((tr) => `${tr.i + 1}번`).join("·");
      out.push({
        title: TRAP_TYPES[t].lesson,
        why: `오답을 고른 ${wrong}명 중 ${cnt}명(${share}%)이 ‘${TRAP_TYPES[t].label}’ 함정 문장(${where})을 근거로 골랐습니다.`,
      });
    }
  }
  // 2) 답은 맞혔는데 근거가 다른 학생이 많으면
  const right = c.oo.n + c.ox.n;
  if (c.ox.n >= 2 && pct(c.ox.n, n) >= 15) {
    const guess = c.ox.conf[2];
    out.push({
      title: "정답률만 보고 넘어가지 마세요. 정답을 고른 학생에게도 ‘근거 문장 한 줄 대기’를 한 번 더 시켜 보세요.",
      why: `정답을 고른 ${right}명 중 ${c.ox.n}명은 근거로 다른 문장을 골랐습니다${guess ? ` (그중 ‘찍음’ ${guess}명)` : ""}.`,
    });
  }
  // 3) 근거는 맞았는데 답이 틀리면 → 해석 문제
  if (c.xo.n >= 2 && pct(c.xo.n, n) >= 10) {
    const k = task.key.map((i) => `${i + 1}번`).join("·");
    out.push({
      title: `정답 근거 문장(${k})을 함께 끊어 읽고 해석해 보세요. 문장을 찾는 것보다 뜻을 잡는 데서 막힌 학생들입니다.`,
      why: `${c.xo.n}명(${pct(c.xo.n, n)}%)이 근거 문장은 맞게 골랐지만 답은 다른 것을 골랐습니다.`,
    });
  }
  // 4) 정답 근거가 글 가운데에 있고, 그 문장을 고른 학생이 적으면
  const middle = task.key.every((i) => i > 0 && i < task.s.length - 1);
  if (middle && pct(c.oo.n + c.xo.n, n) < 60) {
    out.push({
      title: "핵심 문장이 글 가운데 있는 글입니다. However, But, Yet 같은 전환 신호어에 동그라미를 치고 그 뒤 문장을 먼저 읽는 연습을 해 보세요.",
      why: `정답 근거를 찾은 학생이 ${c.oo.n + c.xo.n}명(${pct(c.oo.n + c.xo.n, n)}%)입니다. 주제문이 글 첫머리가 아닌 가운데 있을 때 찾기 더 어렵다는 것은 오래 알려진 경향입니다.`,
    });
  }
  // 5) 대부분이 답과 근거를 모두 찾았으면
  if (pct(c.oo.n, n) >= 70) {
    out.push({
      title: "학급 전체를 다시 가르칠 필요는 낮아 보입니다. 나머지 학생만 짧게 모아 근거 문장을 함께 확인하세요.",
      why: `${c.oo.n}명(${pct(c.oo.n, n)}%)이 답과 근거를 모두 맞게 골랐습니다.`,
    });
  }
  if (!out.length) {
    out.push({ title: "눈에 띄게 몰린 곳이 없습니다. 위 2×2 칸의 학생 수를 보고 가장 많은 칸의 활동부터 해 보세요.", why: "규칙에 걸린 항목이 없습니다." });
  }
  return out;
}

// ---------- 가상 학급 ----------

/**
 * 가상 학생 30명 (항상 같은 결과). 실제 자료가 아니다.
 * lure: [[함정 문장 번호, 그 함정에 끌린 학생이 고를 오답 번호], …] (예시 과제에만 있음)
 */
export function virtualClass(task, { seed = 2026, lure } = {}) {
  const rnd = seeded(seed);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const wrongOpts = task.o.map((_, i) => i).filter((i) => i !== task.a);
  const nonKey = task.s.map((_, i) => i).filter((i) => !task.key.includes(i));
  const traps = (task.trap || []).map((tr) => tr.i);
  const lures = lure && lure.length ? lure : traps.map((i, k) => [i, wrongOpts[k % wrongOpts.length]]);
  const key0 = task.key[0];
  // 구성: 답O근거O 14 · 답O근거X 5 · 답X근거O 4 · 답X근거X 7 (그중 함정 근거 5)
  const plan = [
    ...Array(14).fill("oo"), ...Array(5).fill("ox"), ...Array(4).fill("xo"), ...Array(5).fill("trap"), ...Array(2).fill("xx"),
  ];
  // 섞기 (번호와 유형이 줄지어 맞지 않게)
  for (let i = plan.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [plan[i], plan[j]] = [plan[j], plan[i]]; }
  const tc = taskCheck(task);
  return plan.map((kind, idx) => {
    let a, e, f;
    if (kind === "oo") {
      a = task.a; e = rnd() < 0.3 && nonKey.length ? [key0, pick(nonKey)] : [pick(task.key)];
      f = rnd() < 0.6 ? 0 : rnd() < 0.8 ? 1 : 2;
    } else if (kind === "ox") {
      a = task.a; e = [pick(traps.length && rnd() < 0.5 ? traps : nonKey)];
      f = idx % 2 === 0 ? 2 : rnd() < 0.5 ? 1 : 2;
    } else if (kind === "xo") {
      a = pick(wrongOpts); e = [pick(task.key)]; f = rnd() < 0.5 ? 1 : 0;
    } else if (kind === "trap" && lures.length) {
      const [ti, oi] = rnd() < 0.6 ? lures[0] : pick(lures); a = oi; e = [ti]; f = rnd() < 0.6 ? 0 : 1;
    } else {
      a = pick(wrongOpts); e = [pick(nonKey)]; f = rnd() < 0.5 ? 2 : 1;
    }
    e = [...new Set(e)].sort((x, y) => x - y);
    return { w: `${idx + 1}번`, c: tc, a, e, f };
  });
}
