// ClassLens Labs 화면 도우미 (브라우저 전용)
import { toCanvas } from "./qrcode.min.js";

/** 짧은 DOM 생성: h("div", {class:"x", onclick}, "글자", 자식…) */
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, String(v));
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export function mount(root, ...kids) {
  root.replaceChildren(...kids.flat(Infinity).filter(Boolean));
}

/** 복사 버튼: 성공하면 잠깐 "복사됨" */
export function copyButton(getText, label = "복사") {
  const btn = h("button", { class: "btn btn-ghost", type: "button" }, label);
  btn.addEventListener("click", async () => {
    const text = getText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = h("textarea", { style: { position: "fixed", opacity: "0" } });
      ta.value = text;
      document.body.append(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    btn.textContent = "복사됨";
    setTimeout(() => (btn.textContent = label), 1500);
  });
  return btn;
}

/** 링크 → QR 캔버스. 링크가 너무 길면(QR 용량 초과) 안내 문장을 돌려준다. */
export function qrBox(text, size = 220) {
  const canvas = h("canvas", { width: size, height: size, "aria-label": "과제 링크 QR 코드", role: "img" });
  const box = h("div", { class: "qr" }, canvas);
  toCanvas(canvas, text, { width: size, margin: 1, errorCorrectionLevel: "L" }, (err) => {
    if (err) box.replaceChildren(h("p", { class: "muted small" }, "지문이 길어 QR 코드에 다 담기지 않습니다. 링크를 클래스룸·메신저로 보내 주세요."));
  });
  return box;
}

/** 공통 상단 막대 */
export function appBar(toolName, { demo = false } = {}) {
  return h("header", { class: "appbar" },
    h("a", { class: "brand", href: "../" }, "ClassLens Labs"),
    h("span", { class: "tool" }, toolName),
    demo ? h("span", { class: "demo-tag" }, "가상 학급 예시") : null,
    h("span", { class: "spacer" }),
    h("span", { class: "privacy" }, "서버 저장 없음 · 이 기기 안에서만 계산"),
  );
}

/** 가상 데이터 안내 띠 */
export function demoNotice(text = "지금 보이는 학급 결과는 도구 사용법을 보여 주기 위해 지어낸 가상 학생 30명의 답입니다. 실제 학생 자료가 아닙니다.") {
  return h("div", { class: "notice notice-demo", role: "note" }, text);
}

/** 단순 탭 */
export function tabs(items, active, onPick) {
  return h("nav", { class: "tabs", role: "tablist" },
    items.map(([key, label]) => h("button", {
      class: "tab" + (key === active ? " on" : ""), role: "tab", type: "button",
      "aria-selected": key === active ? "true" : "false", onclick: () => onPick(key),
    }, label)));
}

/** 가로 막대 (값/최대값). 글자는 막대 밖, 본문 색 */
export function bar(value, max, cls = "") {
  const pct = max ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return h("span", { class: "bar " + cls }, h("span", { class: "bar-fill", style: { width: pct + "%" } }));
}
