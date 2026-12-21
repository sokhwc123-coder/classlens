// 근거 지도 화면. 계산은 logic.js, 공통 도우미는 ../shared/ 에 있다.
import { taskLink, readTask, cleanWho, countLabel } from "../shared/core.js";
import { h, mount, copyButton, qrBox, appBar, demoNotice, tabs } from "../shared/ui.js";
import {
  splitSentences, validateTask, trapAt, TRAP_TYPES, CONFIDENCE, CELLS, MAX_CHARS, MAX_EVIDENCE,
  makeResultCode, studentFeedback, analyzePaste, aggregate, distractorLinks, suggestions, virtualClass,
} from "./logic.js";
import { SAMPLES } from "./samples.js";

const TOOL = "근거 지도";
const NUM = ["①", "②", "③", "④", "⑤"];
const LIMIT = "이 도구는 학생이 ‘어느 문장을 근거로 골랐는지’만 압니다. 그 문장을 왜 골랐는지, 실제로 어떻게 해석했는지는 학생과 이야기해 확인해야 합니다.";
const root = document.getElementById("app");
const pageBase = () => location.href.split("#")[0];

// ================= 학생 화면 =================

function studentView(task) {
  const st = { who: "", a: -1, e: [], f: -1, done: null, warn: "" };

  function sentenceList({ interactive, showKey }) {
    return h("ol", { class: "em-passage", "aria-label": "지문 문장" }, task.s.map((txt, i) => {
      const picked = st.e.includes(i);
      const isKey = showKey && task.key.includes(i);
      const tags = [
        picked ? h("span", { class: "em-tag em-tag-pick" }, "내 근거") : null,
        isKey ? h("span", { class: "em-tag em-tag-key" }, "핵심 근거") : null,
      ];
      const body = [h("span", { class: "em-num" }, i + 1), h("span", { class: "em-text" }, txt, ...tags)];
      return h("li", {},
        interactive
          ? h("button", { type: "button", class: "em-sent" + (picked ? " on" : ""), "aria-pressed": picked ? "true" : "false",
              "data-i": i, onclick: () => toggle(i) }, body)
          : h("div", { class: "em-sent static" + (picked ? " on" : "") + (isKey ? " key" : "") }, body));
    }));
  }

  function toggle(i) {
    st.warn = "";
    if (st.e.includes(i)) st.e = st.e.filter((x) => x !== i);
    else if (st.e.length >= MAX_EVIDENCE) st.warn = "근거는 2문장까지 고를 수 있어요. 하나를 다시 눌러 풀고 고르세요.";
    else st.e = [...st.e, i];
    render();
  }

  function missing() {
    const m = [];
    if (!cleanWho(st.who)) m.push("번호 또는 별명");
    if (st.a < 0) m.push("답");
    if (!st.e.length) m.push("근거 문장");
    return m;
  }

  function render() {
    const y = window.scrollY;
    mount(root, appBar(TOOL), h("main", {}, st.done ? doneView() : formView()));
    window.scrollTo(0, y);
  }

  function formView() {
    const miss = missing();
    return [
      h("h1", { class: "page-title" }, task.title || "읽기 과제"),
      h("p", { class: "lead" }, "글을 읽고 답을 고른 뒤, 그 답을 고른 ‘근거 문장’을 지문에서 눌러 주세요."),
      h("div", { class: "card" },
        h("label", { for: "who" }, "번호 또는 별명"),
        (() => {
          const inp = h("input", { id: "who", type: "text", maxlength: 12, autocomplete: "off", placeholder: "예: 12번" });
          inp.value = st.who;
          inp.addEventListener("input", () => { st.who = inp.value; syncSubmit(); });
          return inp;
        })(),
        h("p", { class: "hint" }, "실명 대신 번호를 쓰세요. 선생님만 알아볼 수 있으면 됩니다.")),
      h("div", { class: "card" },
        h("p", { class: "em-q" }, task.q),
        h("p", { class: "hint em-step" }, "답을 고른 뒤, 그 답의 근거가 된 문장을 눌러 표시하세요 (1~2문장)."),
        sentenceList({ interactive: true }),
        st.warn ? h("p", { class: "notice notice-warn", role: "alert" }, st.warn) : null,
        h("h3", {}, "답 고르기"),
        h("div", { class: "em-opts", role: "radiogroup", "aria-label": "선택지" }, task.o.map((o, i) =>
          h("button", { type: "button", role: "radio", class: "em-opt" + (st.a === i ? " on" : ""), "aria-checked": st.a === i ? "true" : "false",
            onclick: () => { st.a = i; render(); } }, h("span", { class: "em-optnum" }, NUM[i]), h("span", {}, o)))),
        h("p", { class: "em-evline" + (st.e.length ? "" : " empty") },
          st.e.length ? `내가 고른 근거 문장: ${st.e.slice().sort((a, b) => a - b).map((i) => i + 1 + "번").join(", ")}`
            : "근거 문장을 아직 고르지 않았어요. 위 지문에서 문장을 눌러 주세요.")),
      h("div", { class: "card" },
        h("h3", { style: { marginTop: 0 } }, "얼마나 자신 있나요? (고르지 않아도 됩니다)"),
        h("div", { class: "row" }, CONFIDENCE.map((c, i) =>
          h("button", { type: "button", class: "btn " + (st.f === i ? "" : "btn-ghost"), "aria-pressed": st.f === i ? "true" : "false",
            onclick: () => { st.f = st.f === i ? -1 : i; render(); } }, c))),
        h("p", { class: "hint" }, "잘 모르겠으면 ‘찍음’을 골라도 괜찮아요. 점수와 상관없고, 솔직하게 고를수록 선생님이 다시 설명할 곳을 더 정확히 찾을 수 있어요.")),
      h("div", { class: "row" },
        h("button", { type: "button", class: "btn", id: "submit", disabled: miss.length > 0, onclick: submit }, "제출하고 확인하기"),
        h("span", { class: "muted small", id: "miss" }, miss.length ? `아직: ${miss.join(", ")}` : "")),
    ];
  }

  function syncSubmit() {
    const miss = missing();
    const btn = document.getElementById("submit");
    const span = document.getElementById("miss");
    if (btn) btn.disabled = miss.length > 0;
    if (span) span.textContent = miss.length ? `아직: ${miss.join(", ")}` : "";
  }

  function submit() {
    if (missing().length) return;
    const who = cleanWho(st.who);
    const code = makeResultCode(task, who, st.a, st.e, st.f);
    const fb = studentFeedback(task, { a: st.a, e: st.e, f: st.f });
    st.done = { code, fb, who };
    render();
    window.scrollTo(0, 0);
  }

  function doneView() {
    const { code, fb, who } = st.done;
    return [
      h("h1", { class: "page-title" }, "제출한 내용 확인"),
      h("p", { class: "lead" }, `${who} · 이 확인 내용은 나만 봅니다.`),
      h("div", { class: "card em-fb" },
        h("div", { class: "row" },
          h("span", { class: "pill " + (fb.answerOk ? "pill-ok" : "pill-mis") }, fb.answerOk ? "답: 맞음" : "답: 다름"),
          h("span", { class: "pill " + (fb.evidenceOk ? "pill-ok" : "pill-mis") }, fb.evidenceOk ? "근거: 핵심 문장과 겹침" : "근거: 핵심 문장과 다름")),
        h("p", {}, fb.message),
        fb.answerOk ? null : h("p", { class: "small" }, `이 글의 답: ${NUM[task.a]} ${task.o[task.a]}`),
        fb.extra.map((t) => h("p", { class: "small" }, t)),
        fb.traps.map((tr) => h("div", { class: "notice notice-warn" },
          h("b", {}, `${tr.i + 1}번 문장은 ‘${tr.label}’ 문장이에요. `), tr.text))),
      h("div", { class: "card" },
        h("h3", { style: { marginTop: 0 } }, "결과 코드"),
        h("p", { class: "code-out", id: "result-code" }, code),
        h("div", { class: "row" }, copyButton(() => code, "결과 코드 복사")),
        h("p", { class: "hint" }, "선생님이 알려 준 곳(구글 폼·클래스룸 댓글 등)에 붙여 넣으세요. 코드에는 번호·별명, 고른 답, 근거 문장 번호, 자신감만 들어 있습니다.")),
      h("div", { class: "card" },
        h("h3", { style: { marginTop: 0 } }, "지문 다시 보기"),
        sentenceList({ interactive: false, showKey: true })),
      h("button", { type: "button", class: "btn btn-ghost", onclick: () => { st.done = null; render(); } }, "답 고쳐서 다시 내기"),
      h("p", { class: "hint" }, "다시 내면 새 결과 코드가 나옵니다. 선생님 화면에서는 같은 번호의 마지막 코드만 셉니다."),
    ];
  }

  render();
}

// ================= 교사 화면 =================

const T = {
  tab: "make",
  draft: blankDraft(),
  linked: null, // 링크를 만든 과제 (학급 결과는 이 과제 기준)
  lure: null, // 예시 과제를 그대로 쓸 때만 (가상 학급용)
  link: "",
  stale: false,
  paste: "",
  demo: false,
  out: null,
  brokenLink: false,
};

function blankDraft() {
  return { title: "", q: "다음 글의 요지로 가장 적절한 것은?", passage: "", s: [], o: ["", "", "", "", ""], a: -1, key: [], trap: {} };
}

function draftFromTask(task) {
  const trap = {};
  for (const tr of task.trap || []) trap[tr.i] = tr.t;
  const o = [...task.o];
  while (o.length < 5) o.push("");
  return { title: task.title || "", q: task.q, passage: task.s.join(" "), s: [...task.s], o, a: task.a, key: [...task.key], trap };
}

/** 초안 → 과제. 빈 선택지는 빼고 정답 번호를 맞춘다 */
function buildTask(d) {
  const kept = d.o.map((x, i) => [x.trim(), i]).filter(([x]) => x);
  const a = kept.findIndex(([, i]) => i === d.a);
  const s = d.s.map((x) => x.trim()).filter(Boolean);
  const trap = Object.entries(d.trap).filter(([i, t]) => t && Number(i) < s.length).map(([i, t]) => ({ i: Number(i), t }))
    .sort((x, y) => x.i - y.i);
  return { v: 1, k: "em", title: d.title.trim(), q: d.q.trim(), s, o: kept.map(([x]) => x), a, key: [...d.key].filter((i) => i < s.length).sort((x, y) => x - y), trap };
}

function teacherRender() {
  const y = window.scrollY;
  mount(root,
    appBar(TOOL, { demo: T.demo && T.tab === "class" }),
    h("main", {},
      h("h1", { class: "page-title" }, "근거 지도"),
      h("p", { class: "lead" }, "주제·요지·제목 문제에서 답과 함께 ‘이 답을 고른 근거 문장’을 받습니다. 맞힌 답 뒤에 숨은 찍기와, 틀린 답 뒤에 숨은 ‘근거는 찾았는데 해석에서 막힘’을 나눠 봅니다."),
      h("hr", { class: "title-rule" }),
      T.brokenLink ? h("div", { class: "notice notice-warn" }, "링크가 잘렸거나 바뀌어 과제를 열 수 없습니다. 선생님께 링크를 다시 받아 주세요. (아래는 교사용 화면입니다)") : null,
      tabs([["make", "과제 만들기"], ["class", "학급 결과"]], T.tab, (k) => { T.tab = k; teacherRender(); }),
      T.tab === "make" ? makeView() : classView()),
    h("footer", { class: "labs-foot" }, LIMIT));
  window.scrollTo(0, y);
}

// ---------- 과제 만들기 ----------

function pickSample(s) {
  T.draft = draftFromTask(s.task);
  T.lure = s.lure;
  makeLink();
}

function makeLink() {
  const task = buildTask(T.draft);
  const errs = validateTask(task);
  if (errs.length) { T.errs = errs; teacherRender(); return; }
  T.errs = [];
  T.linked = task;
  T.link = taskLink(pageBase(), task);
  T.stale = false;
  T.out = null; T.demo = false;
  teacherRender();
}

function edited() {
  if (T.link && !T.stale) {
    T.stale = true;
    T.lure = null;
    const box = document.getElementById("stale");
    if (box) box.hidden = false;
  }
}

function makeView() {
  const d = T.draft;
  const field = (id, label, value, onInput, attrs = {}) => {
    const inp = h(attrs.multiline ? "textarea" : "input", { id, type: attrs.multiline ? null : "text", rows: attrs.rows, placeholder: attrs.placeholder });
    inp.value = value;
    inp.addEventListener("input", () => { onInput(inp.value); edited(); attrs.after?.(); });
    return [h("label", { for: id }, label), inp];
  };
  const counter = h("span", { class: "hint", id: "count" }, `${d.passage.length} / ${MAX_CHARS}자`);
  const marks = h("div", { id: "marks" });
  const listBox = h("textarea", { id: "sentences", rows: Math.max(4, d.s.length + 1), "aria-describedby": "sent-hint" });
  listBox.value = d.s.join("\n");
  listBox.addEventListener("input", () => {
    d.s = listBox.value.split("\n");
    d.key = d.key.filter((i) => i < d.s.length);
    edited(); renderMarks(marks);
  });
  renderMarks(marks);

  return [
    h("div", { class: "card" },
      h("h2", { style: { marginTop: 0 } }, "1. 예시 과제로 시작하기"),
      h("p", { class: "hint" }, "고1 모의고사 형식을 본떠 새로 쓴 지문입니다. 고르면 바로 학생용 링크가 만들어지고, 아래에서 고칠 수도 있습니다."),
      h("div", { class: "em-samples" }, SAMPLES.map((s) =>
        h("button", { type: "button", class: "btn btn-ghost em-sample", "data-sample": s.id, onclick: () => pickSample(s) }, s.label)))),
    h("div", { class: "card" },
      h("h2", { style: { marginTop: 0 } }, "2. 과제 만들기·고치기"),
      field("title", "제목 (학생 화면 맨 위, 선택)", d.title, (v) => (d.title = v), { placeholder: "예: 3월 모의고사 대비 요지 1" }),
      field("q", "발문", d.q, (v) => (d.q = v)),
      field("passage", "영어 지문", d.passage, (v) => (d.passage = v), { multiline: true, rows: 6, after: () => {
        const n = d.passage.length;
        counter.textContent = `${n} / ${MAX_CHARS}자`;
        counter.className = "hint" + (n > MAX_CHARS ? " em-over" : "");
      } }),
      h("div", { class: "row" }, counter,
        h("button", { type: "button", class: "btn btn-ghost", onclick: () => {
          d.s = splitSentences(d.passage); d.key = []; d.trap = {};
          listBox.value = d.s.join("\n"); listBox.rows = Math.max(4, d.s.length + 1);
          edited(); renderMarks(marks);
        } }, "문장 나누기")),
      h("label", { for: "sentences" }, "문장 목록 (한 줄에 한 문장)"),
      listBox,
      h("p", { class: "hint", id: "sent-hint" }, "자동으로 나눈 결과가 어색하면 여기서 줄을 직접 나누거나 합치세요. 학생 화면에는 이 줄 단위로 번호가 붙습니다."),
      h("h3", {}, "정답 근거와 함정 표시"),
      h("p", { class: "hint" }, "정답 근거는 1~2문장. 함정은 그럴듯하지만 답에서 멀어지게 하는 문장(예: Many people think…, Of course…)에 유형을 골라 주세요."),
      marks,
      h("h3", {}, "선택지와 정답"),
      h("p", { class: "hint" }, "3~5개. 비워 둔 칸은 빠집니다. 왼쪽 동그라미로 정답을 고르세요."),
      h("div", { class: "em-optedit" }, d.o.map((o, i) => {
        const r = h("input", { type: "radio", name: "correct", id: `ok${i}`, "aria-label": `${NUM[i]} 정답` });
        r.checked = d.a === i;
        r.addEventListener("change", () => { d.a = i; edited(); });
        const inp = h("input", { type: "text", id: `opt${i}`, "aria-label": `선택지 ${NUM[i]}` });
        inp.value = o;
        inp.addEventListener("input", () => { d.o[i] = inp.value; edited(); });
        return h("div", { class: "em-optrow" }, h("label", { class: "em-radio", for: `ok${i}` }, r, NUM[i]), inp);
      }))),
    h("div", { class: "card" },
      h("h2", { style: { marginTop: 0 } }, "3. 학생에게 보내기"),
      h("button", { type: "button", class: "btn", onclick: makeLink }, T.link ? "고친 내용으로 링크 다시 만들기" : "학생용 링크 만들기"),
      T.errs?.length ? h("div", { class: "notice notice-warn", role: "alert" }, h("ul", { class: "em-errs" }, T.errs.map((e) => h("li", {}, e)))) : null,
      T.link ? linkBox() : null),
  ];
}

function renderMarks(box) {
  const d = T.draft;
  const rows = d.s.map((txt, i) => {
    if (!txt.trim()) return null;
    const cb = h("input", { type: "checkbox", id: `key${i}` });
    cb.checked = d.key.includes(i);
    cb.addEventListener("change", () => {
      if (cb.checked) {
        if (d.key.length >= 2) { cb.checked = false; alert("정답 근거는 2문장까지 표시할 수 있습니다."); return; }
        d.key = [...d.key, i];
        delete d.trap[i];
      } else d.key = d.key.filter((x) => x !== i);
      edited(); renderMarks(box);
    });
    const sel = h("select", { id: `trap${i}`, "aria-label": `${i + 1}번 문장 함정 유형`, disabled: d.key.includes(i) },
      h("option", { value: "" }, "함정 아님"),
      Object.entries(TRAP_TYPES).map(([k, v]) => h("option", { value: k }, `함정: ${v.label}`)));
    sel.value = d.trap[i] || "";
    sel.addEventListener("change", () => { if (sel.value) d.trap[i] = sel.value; else delete d.trap[i]; edited(); renderMarks(box); });
    return h("tr", { class: d.key.includes(i) ? "em-row-key" : d.trap[i] ? "em-row-trap" : "" },
      h("td", { class: "em-n" }, i + 1),
      h("td", {}, txt),
      h("td", {}, h("label", { class: "em-check", for: `key${i}` }, cb, "정답 근거")),
      h("td", {}, sel));
  });
  box.replaceChildren(d.s.some((x) => x.trim())
    ? h("div", { class: "em-scroll" }, h("table", { class: "data em-marks" },
        h("thead", {}, h("tr", {}, h("th", {}, "번호"), h("th", {}, "문장"), h("th", {}, "정답 근거"), h("th", {}, "함정"))),
        h("tbody", {}, rows)))
    : h("p", { class: "muted small" }, "지문을 넣고 ‘문장 나누기’를 누르면 여기에 문장이 나옵니다."));
}

function linkBox() {
  return h("div", { class: "em-link" },
    h("div", { class: "notice notice-warn", id: "stale", hidden: !T.stale }, "링크를 만든 뒤 내용을 고쳤습니다. 고친 내용을 보내려면 링크를 다시 만드세요. 학급 결과는 마지막으로 만든 링크의 과제 기준입니다."),
    h("p", { class: "small" }, h("b", {}, "지금 과제: "), T.linked.title || "(제목 없음)", ` · ${T.linked.q}`),
    h("div", { class: "grid2" },
      h("div", {},
        h("p", { class: "code-out em-linktext", id: "task-link" }, T.link),
        h("div", { class: "row" },
          copyButton(() => T.link, "링크 복사"),
          h("a", { class: "btn btn-ghost", href: T.link, target: "_blank", rel: "noopener" }, "학생 화면 열어 보기"),
          h("button", { type: "button", class: "btn btn-teal", onclick: () => { T.tab = "class"; teacherRender(); window.scrollTo(0, 0); } }, "학급 결과로")),
        h("p", { class: "hint" }, "링크의 # 뒤에 과제가 담겨 있어 서버에 아무것도 저장되지 않습니다."),
        h("p", { class: "hint" }, "학생은 결과 코드를 받아 구글 폼·클래스룸 댓글 등에 붙여 넣습니다. 그 내용을 모아 ‘학급 결과’ 탭에 붙여 넣으세요. 나중에 결과를 볼 때는 이 링크도 함께 붙여 넣으면 과제를 다시 불러옵니다.")),
      h("div", {}, qrBox(T.link))));
}

// ---------- 학급 결과 ----------

function classView() {
  const ta = h("textarea", { id: "paste", rows: 7, placeholder: "구글 폼 응답(CSV)이나 클래스룸 댓글을 통째로 붙여 넣으세요. EM1- 로 시작하는 코드만 골라 읽습니다." });
  ta.value = T.paste;
  ta.addEventListener("input", () => (T.paste = ta.value));
  const run = () => {
    T.paste = ta.value; T.demo = false;
    // 붙여 넣은 글 안에 과제 링크가 있으면 그 과제를 쓴다
    const m = /#t=([A-Za-z0-9_-]+\.[A-Za-z0-9_-]{4})/.exec(T.paste);
    const fromLink = m ? readTask("#t=" + m[1]) : null;
    if (fromLink && fromLink.k === "em" && !validateTask(fromLink).length) {
      if (!T.linked || JSON.stringify(fromLink) !== JSON.stringify(T.linked)) { T.linked = fromLink; T.lure = null; T.link = taskLink(pageBase(), fromLink); }
    }
    T.out = T.linked ? analyzePaste(T.linked, T.paste) : null;
    teacherRender();
  };
  const demo = () => {
    if (!T.linked) { const s = SAMPLES[0]; T.draft = draftFromTask(s.task); T.lure = s.lure; T.linked = buildTask(T.draft); T.link = taskLink(pageBase(), T.linked); }
    T.demo = true;
    T.out = { ...aggregate(T.linked, virtualClass(T.linked, { lure: T.lure })), bad: 0, dup: 0, replaced: 0 };
    teacherRender();
  };
  return [
    T.linked
      ? h("p", { class: "small" }, h("b", {}, "지금 과제: "), T.linked.title || "(제목 없음)", ` · ${T.linked.q}`)
      : h("div", { class: "notice" }, "먼저 ‘과제 만들기’에서 과제를 고르거나 만드세요. 지난번에 보낸 과제라면, 그 과제 링크를 결과 코드와 함께 아래 칸에 붙여 넣어도 됩니다."),
    h("div", { class: "card no-print" },
      h("label", { for: "paste", style: { marginTop: 0 } }, "모은 결과 붙여 넣기"),
      ta,
      h("div", { class: "row", style: { marginTop: "10px" } },
        h("button", { type: "button", class: "btn", id: "run", onclick: run }, "결과 보기"),
        h("button", { type: "button", class: "btn btn-ghost", id: "demo", onclick: demo }, "가상 학급 30명으로 미리 보기"),
        h("button", { type: "button", class: "btn btn-ghost", onclick: () => { T.paste = ""; T.out = null; T.demo = false; teacherRender(); } }, "지우기"))),
    T.out ? classMap(T.linked, T.out) : null,
  ];
}

function classMap(task, g) {
  const n = g.total;
  return h("section", { id: "map", "aria-label": "학급 근거 지도" },
    T.demo ? demoNotice() : null,
    T.demo ? null : h("div", { class: "stat-row" },
      stat(g.total, "읽은 코드", "read"), stat(g.bad, "깨진 코드", "bad"), stat(g.dup, "중복", "dup"), stat(g.replaced, "다시 제출로 바뀐", "replaced")),
    g.mismatch ? h("div", { class: "notice notice-warn", id: "mismatch" }, `다른 과제의 결과 코드 ${g.mismatch}개는 뺐습니다. 지문이나 정답 근거가 다른 링크로 푼 학생이 있는지 확인해 주세요.`) : null,
    g.malformed ? h("div", { class: "notice notice-warn" }, `모양이 맞지 않는 코드 ${g.malformed}개는 뺐습니다.`) : null,
    !n ? h("div", { class: "notice" }, "이 과제의 결과 코드를 찾지 못했습니다. EM1- 로 시작하는 코드가 들어 있는지 확인해 주세요.") : [
      h("div", { class: "row no-print em-printrow" },
        h("button", { type: "button", class: "btn btn-ghost", onclick: () => window.print() }, "인쇄"),
        h("span", { class: "muted small" }, T.demo ? "가상 학생 30명 · 실제 자료 아님" : `학생 ${n}명 기준`)),
      h("h2", {}, "1. 답과 근거, 네 칸으로 보기", T.demo ? h("span", { class: "demo-tag em-demo-inline" }, "가상") : null),
      matrix(g, n),
      h("h2", {}, "2. 학급이 근거로 고른 문장"),
      heatPassage(task, g, n),
      h("h2", {}, "3. 선택지별 분포와 오답의 근거"),
      optionView(task, g, n),
      h("h2", {}, "4. 재지도 제안 ", h("span", { class: "pill pill-hold" }, "규칙에 따라 만든 제안")),
      h("div", { class: "card" }, h("ol", { class: "em-sug" }, suggestions(task, g).map((s) =>
        h("li", {}, h("b", {}, s.title), h("div", { class: "muted small" }, "근거: ", s.why))))),
      h("h2", {}, "5. 학생별 (번호순)", T.demo ? h("span", { class: "demo-tag em-demo-inline" }, "가상") : null),
      rowsTable(task, g),
    ]);
}

function stat(v, label, id) {
  return h("div", { class: "stat", "data-stat": id }, h("b", {}, v), h("span", {}, label));
}

function matrix(g, n) {
  const cell = (k) => {
    const c = g.cells[k];
    const conf = CONFIDENCE.map((name, i) => `${name} ${c.conf[i]}`).join(" · ") + (c.noConf ? ` · 안 고름 ${c.noConf}` : "");
    return h("div", { class: `em-cell em-cell-${k}`, "data-cell": k },
      h("div", { class: "em-cell-title" }, CELLS[k].title),
      h("div", { class: "em-cell-n" }, h("b", { "data-count": k }, c.n), h("span", {}, `명 (${n ? Math.round((c.n / n) * 100) : 0}%)`)),
      h("div", { class: "small muted" }, "자신감: ", conf),
      h("p", { class: "em-move" }, CELLS[k].move));
  };
  return h("div", { class: "em-matrix" },
    h("div", { class: "em-ax em-ax-corner" }),
    h("div", { class: "em-ax" }, "근거 맞음"), h("div", { class: "em-ax" }, "근거 틀림"),
    h("div", { class: "em-ax em-ax-row" }, "답 맞음"), cell("oo"), cell("ox"),
    h("div", { class: "em-ax em-ax-row" }, "답 틀림"), cell("xo"), cell("xx"));
}

function heatPassage(task, g, n) {
  return h("div", { class: "card" },
    h("p", { class: "hint", style: { marginTop: 0 } }, "왼쪽 칸이 진할수록 많은 학생이 근거로 고른 문장입니다. 숫자는 그 문장을 근거로 고른 학생 비율입니다 (한 학생이 2문장까지 고를 수 있어 합이 100%를 넘을 수 있습니다)."),
    h("ol", { class: "em-heat" }, task.s.map((txt, i) => {
      const p = n ? Math.round((g.heat[i] / n) * 100) : 0;
      const tr = trapAt(task, i);
      const isKey = task.key.includes(i);
      return h("li", { class: "em-heatrow" + (isKey ? " key" : ""), "data-heat": i },
        h("div", { class: "em-heatbox", style: { background: `color-mix(in srgb, var(--teal) ${Math.min(100, p)}%, #fff)`, color: p >= 50 ? "#fff" : "var(--ink)" } },
          h("b", {}, `${p}%`), h("span", {}, `${g.heat[i]}명`)),
        h("div", { class: "em-heattext" },
          h("span", { class: "em-num" }, i + 1),
          isKey ? h("span", { class: "em-tag em-tag-key" }, "정답 근거") : null,
          tr ? h("span", { class: "em-tag em-tag-trap" }, `함정 · ${TRAP_TYPES[tr.t].label}`) : null,
          " ", txt));
    })));
}

function optionView(task, g, n) {
  const max = Math.max(1, ...g.options.map((o) => o.n));
  const links = new Map(distractorLinks(task, g).map((l) => [l.option, l]));
  return h("div", { class: "card" },
    h("ul", { class: "em-optlist" }, g.options.map((o, i) => {
      const l = links.get(i);
      return h("li", { "data-option": i },
        h("div", { class: "em-optline" },
          h("span", { class: "em-optnum" }, NUM[i]),
          h("span", { class: "em-opttext" }, task.o[i], o.correct ? h("span", { class: "pill pill-ok em-inline" }, "정답") : null),
          h("span", { class: "em-optbar" }, h("span", { class: "bar" + (o.correct ? " em-bar-ok" : "") }, h("span", { class: "bar-fill", style: { width: `${(o.n / max) * 100}%` } })),
            h("span", { class: "small" }, countLabel(o.n, n)))),
        l && l.top ? h("p", { class: "em-link-ev small" },
          h("b", {}, "이 오답을 고른 학생들이 가장 많이 근거로 고른 문장: "),
          `${l.top.i + 1}번 (${l.n}명 중 ${l.top.n}명) `,
          l.trap ? h("span", { class: "em-tag em-tag-trap" }, `함정 · ${TRAP_TYPES[l.trap.t].label}`) : null,
          l.isKey ? h("span", { class: "em-tag em-tag-key" }, "정답 근거") : null,
          h("span", { class: "muted" }, ` “${clip(task.s[l.top.i])}”`),
          l.isKey ? h("span", { class: "muted" }, " — 정답 근거를 보고도 이 답을 골랐습니다. 그 문장의 해석을 확인해 보세요.") : null) : null);
    })));
}

function rowsTable(task, g) {
  return h("div", { class: "em-scroll" }, h("table", { class: "data", id: "rows" },
    h("thead", {}, h("tr", {}, ["번호·별명", "고른 답", "근거 문장", "답", "근거", "자신감"].map((t) => h("th", {}, t)))),
    h("tbody", {}, g.rows.map((r) => h("tr", {},
      h("td", {}, r.w),
      h("td", {}, NUM[r.a]),
      h("td", {}, r.e.map((i) => `${i + 1}번${trapAt(task, i) ? "(함정)" : ""}`).join(", ")),
      h("td", {}, h("span", { class: "pill " + (r.cell[0] === "o" ? "pill-ok" : "pill-mis") }, r.cell[0] === "o" ? "O" : "X")),
      h("td", {}, h("span", { class: "pill " + (r.cell[1] === "o" ? "pill-ok" : "pill-mis") }, r.cell[1] === "o" ? "O" : "X")),
      h("td", {}, r.f >= 0 ? CONFIDENCE[r.f] : "-"))))));
}

function clip(s, n = 70) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

// ================= 시작 =================

function start() {
  const task = location.hash ? readTask(location.hash) : null;
  if (task && task.k === "em" && !validateTask(task).length) { studentView(task); return; }
  T.brokenLink = Boolean(location.hash && location.hash.startsWith("#t="));
  teacherRender();
}

window.addEventListener("hashchange", () => location.reload());
start();
