// ClassLens Labs 공통 모듈 — 서버 없이 동작하는 교실 도구의 뼈대.
//
// 흐름 (세 도구 모두 같음)
//   1) 교사가 과제를 만들면 과제 내용이 링크의 '#' 뒤에 담긴다 (taskLink).
//      '#' 뒤는 브라우저가 서버로 보내지 않으므로, 과제도 학생 답도 어디에도 저장되지 않는다.
//   2) 학생은 링크(또는 QR)로 열어 풀고, 끝나면 '결과 코드' 한 줄을 받는다 (makeCode).
//   3) 학생이 결과 코드를 구글 폼·클래스룸 댓글 등 학교가 이미 쓰는 곳에 붙여 넣는다.
//   4) 교사가 모인 코드를 한꺼번에 붙여 넣으면 학급 지도가 그려진다 (parseCodes).
//
// 이 파일은 브라우저와 Node(vitest) 양쪽에서 import 할 수 있도록 DOM 에 의존하지 않는다.
// DOM 도우미는 ui.js 에 있다.

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** UTF-8 문자열 → base64url (패딩 없음) */
export function toB64url(str) {
  const bytes = new TextEncoder().encode(str);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    if (b !== undefined) out += B64[(n >> 6) & 63];
    if (c !== undefined) out += B64[n & 63];
  }
  return out;
}

/** base64url → UTF-8 문자열. 잘못된 글자가 있으면 예외 */
export function fromB64url(s) {
  const vals = [];
  for (const ch of s) {
    const v = B64.indexOf(ch);
    if (v < 0) throw new Error("bad char");
    vals.push(v);
  }
  if (vals.length % 4 === 1) throw new Error("bad length");
  const bytes = [];
  for (let i = 0; i < vals.length; i += 4) {
    const n = (vals[i] << 18) | (vals[i + 1] << 12) | ((vals[i + 2] ?? 0) << 6) | (vals[i + 3] ?? 0);
    bytes.push((n >> 16) & 255);
    if (i + 2 < vals.length) bytes.push((n >> 8) & 255);
    if (i + 3 < vals.length) bytes.push(n & 255);
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes));
}

/** 짧은 확인 문자(4자). 붙여 넣다 잘리거나 바뀐 코드를 걸러 낸다. 보안 장치가 아니다. */
export function check4(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  let out = "";
  for (let i = 0; i < 4; i++) { out += B64[h & 63]; h >>>= 6; }
  return out;
}

// ---------- 과제 링크 ----------

/** 과제 객체 → 링크. base 는 도구 페이지 주소(# 앞부분). */
export function taskLink(base, task) {
  const body = toB64url(JSON.stringify(task));
  return `${base.split("#")[0]}#t=${body}.${check4(body)}`;
}

/** location.hash 에서 과제를 읽는다. 없거나 깨졌으면 null. */
export function readTask(hash) {
  const m = /^#?t=([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{4})$/.exec(hash || "");
  if (!m || check4(m[1]) !== m[2]) return null;
  try { return JSON.parse(fromB64url(m[1])); } catch { return null; }
}

// ---------- 결과 코드 ----------
// 모양: PREFIX-본문.확인4자   예) LG1-eyJ3Ijo….Ab3x
// PREFIX 는 도구와 형식 버전을 함께 나타낸다 (LG1 = 듣기 구멍 지도 v1).

export function makeCode(prefix, result) {
  const body = toB64url(JSON.stringify(result));
  return `${prefix}-${body}.${check4(prefix + body)}`;
}

/**
 * 아무 텍스트(구글 폼 내보내기, 댓글 복사 등)에서 결과 코드를 모두 찾는다.
 * 반환: { results: [...], bad: 깨진 코드 수, dup: 똑같은 코드 중복 수 }
 * 같은 학생 표시(who)가 여러 번 나오면 마지막 것만 쓴다(다시 제출한 경우) — replaced 로 센다.
 */
export function parseCodes(prefix, text) {
  const re = new RegExp(`${prefix}-([A-Za-z0-9_-]+)\\.([A-Za-z0-9_-]{4})`, "g");
  const seen = new Set();
  const byWho = new Map();
  const anon = [];
  let bad = 0, dup = 0, replaced = 0;
  for (const m of String(text || "").matchAll(re)) {
    if (seen.has(m[0])) { dup++; continue; }
    seen.add(m[0]);
    if (check4(prefix + m[1]) !== m[2]) { bad++; continue; }
    let r;
    try { r = JSON.parse(fromB64url(m[1])); } catch { bad++; continue; }
    if (!r || typeof r !== "object") { bad++; continue; }
    const who = typeof r.w === "string" ? r.w.trim() : "";
    if (who) {
      if (byWho.has(who)) replaced++;
      byWho.set(who, r);
    } else anon.push(r);
  }
  return { results: [...byWho.values(), ...anon], bad, dup, replaced };
}

// ---------- 작은 도우미 ----------

/** 학생 표시 정리: 실명 대신 번호·별명을 권장. 최대 12자, 공백 정리. */
export function cleanWho(s) {
  return String(s || "").replace(/\s+/g, " ").trim().slice(0, 12);
}

/** 결정적 의사난수(가상 학급 만들 때 같은 결과가 나오게) */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 비율 → "12명 (40%)" */
export function countLabel(n, total) {
  if (!total) return `${n}명`;
  return `${n}명 (${Math.round((n / total) * 100)}%)`;
}
