// 문장 해부실 — 화면
// 링크에 과제(#t=…)가 있으면 학생 화면, 없으면 교사 화면.
import { taskLink, readTask, makeCode, parseCodes, cleanWho, countLabel } from "../shared/core.js";
import { h, mount, copyButton, qrBox, appBar, demoNotice, tabs, bar } from "../shared/ui.js";
import {
  PREFIX, MAX_ITEMS, MAX_CHARS, MAX_VERB, SPAN_TYPES, SPAN_NAME, RULES,
  tokenize, layout, itemProblems, taskProblems, judgeItem, packResult, aggregate, suggestions,
  sampleTask, virtualResults,
} from "./logic.js";

const TOOL = "문장 해부실";
const root = document.getElementById("app");
const LIMIT_LINE = "한계: 학생이 어느 단어를 눌렀는지만 봅니다. 왜 그렇게 골랐는지, 문장 뜻을 이해했는지는 알 수 없습니다.";

window.addEventListener("hashchange", () => location.reload());

const task = readTask(location.hash);
if (location.hash.startsWith("#t=") && !task) brokenLink();
else if (task && !taskProblems(task).length) studentApp(task);
else if (task) brokenLink();
else teacherApp();

function brokenLink() {
  mount(root, appBar(TOOL), h("main", {},
    h("h1", { class: "page-title" }, "링크를 읽을 수 없습니다"),
    h("p", { class: "lead" }, "링크가 중간에 잘렸거나 바뀐 것 같습니다. 선생님께 링크를 다시 받아 주세요."),
    h("a", { class: "btn btn-ghost", href: "./" }, "처음 화면으로")));
}

// ---------- 공통: 단어 글자 ----------

function tokLabel(t) {
  return [t.lead ? h("span", { class: "punct" }, t.lead) : null, t.word, t.trail ? h("span", { class: "punct" }, t.trail) : null];
}

/**
 * 해부 결과(시각적 구문 배치)
 * opts.mine: 학생이 잘못 누른 단어 번호들(점선 표시)
 */
function anatomy(item, opts = {}) {
  const toks = tokenize(item.s);
  const vset = new Set(item.v);
  const mine = new Set(opts.mine || []);
  const lines = layout(item).map((ln) =>
    h("div", { class: `anat-line d${Math.min(ln.depth, 5)}` },
      ln.type ? h("span", { class: "type-tag" }, SPAN_NAME[ln.type]) : null,
      ln.toks.map((i) => {
        const t = toks[i];
        const isV = vset.has(i), isS = i === item.h;
        const cls = "at" + (isV ? " at-v" : "") + (isS ? " at-s" : "") + (mine.has(i) ? " at-mine" : "");
        return h("span", { class: cls, "data-i": i },
          t.lead, t.word, isS ? h("sup", {}, "S") : null, isV ? h("sup", {}, "V") : null, t.trail,
          mine.has(i) ? h("span", { class: "mine-tag" }, "내 선택") : null);
      })));
  return h("div", {},
    h("div", { class: "anat", "data-testid": "anatomy" }, lines),
    h("p", { class: "legend" },
      h("span", {}, h("span", { class: "at at-s" }, "S"), " 주어 핵심어"),
      h("span", {}, h("span", { class: "at at-v" }, "V"), " 본동사"),
      h("span", {}, "들여 쓴 줄 = 앞말을 꾸미거나 덧붙는 묶음"),
      opts.mine && opts.mine.length ? h("span", {}, h("span", { class: "at at-mine" }, "점선"), " = 내가 고른 단어") : null));
}

// =====================================================================
// 학생 화면
// =====================================================================

function studentApp(task) {
  const st = { who: "", i: 0, step: "name", vSel: [], sSel: null, answers: [], judged: [] };

  const render = () => {
    const kids = [appBar(TOOL), h("main", {}, body())];
    mount(root, kids);
  };

  const body = () => {
    if (st.step === "name") return nameStep();
    if (st.step === "done") return doneStep();
    return itemStep();
  };

  function nameStep() {
    const input = h("input", { type: "text", id: "who", maxlength: "12", autocomplete: "off", value: st.who,
      oninput: (e) => (st.who = e.target.value) });
    const start = () => {
      st.who = cleanWho(st.who);
      if (!st.who) { input.focus(); return; }
      st.step = "v"; render(); window.scrollTo(0, 0);
    };
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") start(); });
    return [
      h("h1", { class: "page-title" }, task.title || "문장 해부"),
      h("p", { class: "lead" }, `긴 문장 ${task.items.length}개를 해부합니다. 문장마다 본동사를 먼저 찾고, 그다음 그 동사의 주어를 찾습니다.`),
      h("div", { class: "card" },
        h("label", { for: "who" }, "번호 또는 별명"),
        input,
        h("p", { class: "hint" }, "실명 대신 번호(예: 12번)를 쓰세요. 선생님이 결과를 구별하는 데만 씁니다."),
        h("div", { class: "row", style: { marginTop: "14px" } }, h("button", { class: "btn", type: "button", onclick: start }, "시작하기"))),
    ];
  }

  function itemStep() {
    const item = task.items[st.i];
    const toks = tokenize(item.s);
    const n = task.items.length;
    const head = h("p", { class: "progress" }, `문장 ${st.i + 1} / ${n}`);

    if (st.step === "fb") return [head, feedback(item, toks)];

    const isV = st.step === "v";
    const tokBtns = toks.map((t, i) => {
      const on = isV ? st.vSel.includes(i) : st.sSel === i;
      return h("button", {
        type: "button", class: "tok" + (on ? " sel" : ""), "aria-pressed": on ? "true" : "false", "data-i": i,
        onclick: () => {
          if (isV) {
            if (st.vSel.includes(i)) st.vSel = st.vSel.filter((x) => x !== i);
            else if (st.vSel.length < MAX_VERB) st.vSel = [...st.vSel, i];
          } else st.sSel = st.sSel === i ? null : i;
          render();
        },
      }, tokLabel(t));
    });
    const ready = isV ? st.vSel.length > 0 : st.sSel !== null;
    const confirm = () => {
      if (isV) { st.step = "s"; render(); return; }
      const j = judgeItem(item, st.vSel, st.sSel);
      st.answers[st.i] = { v: [...st.vSel], s: st.sSel };
      st.judged[st.i] = j;
      st.step = "fb";
      render();
    };
    return [
      head,
      h("div", { class: "card" },
        h("h2", { style: { marginTop: 0 } }, isV ? "1단계 · 본동사를 누르세요" : "2단계 · 그 동사의 주어(핵심 단어)를 누르세요"),
        h("p", { class: "hint" }, isV
          ? `문장 전체의 중심 동사입니다. has improved처럼 두세 단어로 된 동사면 모두 누르세요(최대 ${MAX_VERB}개).`
          : "주어 덩어리에서 중심이 되는 한 단어를 누르세요. 다시 누르면 취소됩니다."),
        !isV ? h("p", { class: "small muted" }, "고른 본동사: ", st.vSel.sort((a, b) => a - b).map((i) => toks[i].word).join(" ")) : null,
        h("div", { class: "tok-wrap", "data-testid": "tokens" }, tokBtns),
        h("div", { class: "row", style: { marginTop: "12px" } },
          !isV ? h("button", { class: "btn btn-ghost", type: "button", onclick: () => { st.step = "v"; render(); } }, "본동사 다시 고르기") : null,
          h("button", { class: "btn", type: "button", disabled: !ready, onclick: confirm }, "확인"))),
    ];
  }

  function feedback(item, toks) {
    const j = st.judged[st.i];
    const a = st.answers[st.i];
    const vWord = item.v.slice().sort((x, y) => x - y).map((i) => toks[i].word).join(" ");
    const sWord = toks[item.h].word;
    const boxes = [];
    if (j.v === "ok") boxes.push(h("div", { class: "notice notice-ok" }, `본동사 맞았어요: ${vWord}`));
    else {
      const rule = RULES[j.vd];
      const picked = j.vBad !== null ? toks[j.vBad].word : a.v.map((i) => toks[i].word).join(" ");
      boxes.push(h("div", { class: "diag" + (j.v === "part" ? " part" : ""), "data-testid": "diag-v" },
        h("b", {}, j.v === "part" ? `본동사를 일부만 골랐어요 (${picked})` : `본동사: 내가 누른 '${picked}' → ${rule.label}`),
        h("span", {}, rule.tip, " 본동사는 ", h("b", { style: { display: "inline" } }, vWord), "입니다.")));
    }
    if (j.s === "ok") boxes.push(h("div", { class: "notice notice-ok" }, `주어 핵심어 맞았어요: ${sWord}`));
    else {
      const rule = RULES[j.sd];
      boxes.push(h("div", { class: "diag", "data-testid": "diag-s" },
        h("b", {}, `주어: 내가 누른 '${toks[a.s].word}' → ${rule.label}`),
        h("span", {}, rule.tip, " 주어 핵심어는 ", h("b", { style: { display: "inline" } }, sWord), "입니다.")));
    }
    const mine = [...a.v.filter((i) => !item.v.includes(i)), ...(a.s !== item.h ? [a.s] : [])];
    const last = st.i === task.items.length - 1;
    return h("div", { class: "card" },
      h("h2", { style: { marginTop: 0 } }, "해부 결과"),
      boxes,
      anatomy(item, { mine }),
      item.ko ? h("p", { style: { marginTop: "12px" } }, h("b", {}, "해석 "), item.ko) : null,
      item.n ? h("p", { class: "small muted" }, item.n) : null,
      h("div", { class: "row", style: { marginTop: "12px" } },
        h("button", { class: "btn", type: "button", onclick: () => {
          if (last) st.step = "done";
          else { st.i++; st.step = "v"; st.vSel = []; st.sSel = null; }
          render(); window.scrollTo(0, 0);
        } }, last ? "결과 코드 받기" : "다음 문장")));
  }

  function doneStep() {
    const code = makeCode(PREFIX, packResult(task, st.who, st.answers));
    const good = [], again = [];
    task.items.forEach((it, i) => (st.judged[i].v === "ok" && st.judged[i].s === "ok" ? good : again).push(i));
    return [
      h("h1", { class: "page-title" }, "해부를 마쳤습니다"),
      h("div", { class: "card" },
        h("p", {}, good.length ? `주어와 본동사를 모두 찾은 문장: ${good.map((i) => i + 1 + "번").join(", ")}` : "이번에는 주어와 본동사를 모두 찾은 문장이 없었어요. 아래 문장을 한 번 더 보세요."),
        again.length ? [h("h3", {}, "다시 볼 문장"),
          h("ul", {}, again.map((i) => {
            const j = st.judged[i];
            const labels = [j.vd, j.sd].filter(Boolean).map((id) => RULES[id].label);
            return h("li", {}, `${i + 1}번 — `, labels.join(" / "));
          }))] : h("p", { class: "muted" }, "다시 볼 문장이 없습니다.")),
      h("div", { class: "card" },
        h("h2", { style: { marginTop: 0 } }, "결과 코드"),
        h("p", {}, "선생님이 알려 준 곳(구글 폼·클래스룸 댓글 등)에 붙여 넣으세요."),
        h("div", { class: "code-out", "data-testid": "code" }, code),
        h("div", { class: "row", style: { marginTop: "10px" } }, copyButton(() => code, "코드 복사")),
        h("p", { class: "hint" }, `코드에는 번호/별명(${st.who})과 누른 단어 번호만 들어 있습니다.`)),
    ];
  }

  render();
}

// =====================================================================
// 교사 화면
// =====================================================================

function blankItem() { return { s: "", v: [], h: -1, sp: [], ko: "", n: "", split: false }; }

function teacherApp() {
  const st = {
    tab: "make",
    draft: { title: "", items: [blankItem()] },
    mark: { item: 0, mode: "v", type: "rel", start: null },
    link: "", linkErr: [],
    taskLinkText: "", paste: "", demo: false, out: null, heat: {},
  };
  try { st.taskLinkText = localStorage.getItem("ss-last-link") || ""; } catch { /* 저장소를 못 쓰면 무시 */ }

  const render = () => {
    mount(root, appBar(TOOL, { demo: st.tab === "results" && st.demo }), h("main", {},
      h("h1", { class: "page-title" }, "문장 해부실"),
      h("hr", { class: "title-rule" }),
      h("p", { class: "lead" }, "긴 문장에서 학생이 진짜 주어와 본동사를 찾는지 봅니다. 틀린 선택은 문장 구조의 어디(관계절, 분사구, 전치사구…)에 떨어졌는지로 이름이 붙어, 무엇을 다시 가르칠지 알려 줍니다."),
      tabs([["make", "과제 만들기"], ["results", "학급 결과"]], st.tab, (k) => { st.tab = k; render(); }),
      st.tab === "make" ? makeTab() : resultsTab()),
    h("footer", { class: "labs-foot" }, "문장 해부실 · 채점 도구가 아니라 다시 가르칠 곳을 찾는 도구입니다."));
  };

  // ---------- 과제 만들기 ----------

  function makeTab() {
    const d = st.draft;
    return [
      h("div", { class: "card" },
        h("h2", { style: { marginTop: 0 } }, "만드는 순서"),
        h("ol", { class: "small", style: { margin: 0, paddingLeft: "20px" } },
          h("li", {}, "영어 문장을 붙여 넣고 '단어로 나누기'를 누릅니다(문장 1~5개)."),
          h("li", {}, "단어를 눌러 본동사, 주어 핵심어를 표시합니다. 관계절·분사구 같은 묶음은 선택입니다."),
          h("li", {}, "'학생용 링크 만들기'를 눌러 링크나 QR을 학생에게 보냅니다.")),
        h("div", { class: "row", style: { marginTop: "12px" } },
          h("button", { class: "btn btn-teal", type: "button", onclick: () => {
            const t = sampleTask();
            st.draft = { title: t.title, items: t.items.map((x) => ({ ...x, split: true })) };
            st.mark = { item: 0, mode: "v", type: "rel", start: null };
            st.link = ""; render();
          } }, "고1 예시 5문장 불러오기"),
          h("button", { class: "btn btn-ghost", type: "button", onclick: () => {
            st.draft = { title: "", items: [blankItem()] }; st.link = ""; render();
          } }, "빈 과제로 새로 시작"))),
      h("label", { for: "title" }, "과제 이름"),
      h("input", { type: "text", id: "title", maxlength: "40", value: d.title, placeholder: "예: 3과 본문 긴 문장",
        oninput: (e) => { d.title = e.target.value; st.link = ""; } }),
      d.items.map((it, i) => itemEditor(it, i)),
      d.items.length < MAX_ITEMS
        ? h("button", { class: "btn btn-ghost", type: "button", style: { marginTop: "6px" }, onclick: () => {
          d.items.push(blankItem()); st.mark = { item: d.items.length - 1, mode: "v", type: "rel", start: null }; st.link = ""; render();
        } }, `문장 추가 (${d.items.length}/${MAX_ITEMS})`)
        : h("p", { class: "hint" }, `문장은 ${MAX_ITEMS}개까지입니다.`),
      linkCard(),
    ];
  }

  function itemEditor(it, i) {
    const d = st.draft;
    const remove = d.items.length > 1 ? h("button", { class: "btn btn-ghost", type: "button", onclick: () => {
      d.items.splice(i, 1); st.mark = { item: 0, mode: "v", type: "rel", start: null }; st.link = ""; render();
    } }, "문장 빼기") : null;

    if (!it.split) {
      const ta = h("textarea", { id: `s${i}`, maxlength: String(MAX_CHARS), "aria-label": `${i + 1}번 영어 문장`,
        placeholder: "The students who live near the school often arrive late.", style: { minHeight: "70px" } });
      ta.value = it.s;
      const count = h("span", { class: "hint" }, `${it.s.length} / ${MAX_CHARS}자`);
      ta.addEventListener("input", () => { it.s = ta.value; count.textContent = `${ta.value.length} / ${MAX_CHARS}자`; });
      return h("div", { class: "card", "data-testid": `item-${i}` },
        h("div", { class: "row" }, h("h3", { style: { margin: 0, flex: 1 } }, `${i + 1}번 문장`), remove),
        h("p", { class: "hint" }, "영어 문장 한 개만 넣어 주세요."),
        ta, count,
        h("div", { class: "row", style: { marginTop: "8px" } },
          h("button", { class: "btn", type: "button", onclick: () => {
            it.s = it.s.replace(/\s+/g, " ").trim();
            if (tokenize(it.s).length < 2) { alert("단어가 두 개 이상인 영어 문장을 넣어 주세요."); return; }
            it.split = true; it.v = []; it.h = -1; it.sp = [];
            st.mark = { item: i, mode: "v", type: st.mark.type, start: null }; st.link = ""; render();
          } }, "단어로 나누기")));
    }

    const toks = tokenize(it.s);
    const active = st.mark.item === i;
    const mode = active ? st.mark.mode : null;
    const inSpan = new Set();
    for (const [a, b] of it.sp) for (let k = a; k <= b; k++) inSpan.add(k);

    const tap = (k) => {
      if (!active) { st.mark = { item: i, mode: "v", type: st.mark.type, start: null }; render(); return; } // 첫 누름은 이 문장 선택만
      const m = st.mark;
      if (m.mode === "v") {
        if (it.v.includes(k)) it.v = it.v.filter((x) => x !== k);
        else if (it.v.length < MAX_VERB) it.v = [...it.v, k].sort((a, b) => a - b);
      } else if (m.mode === "h") it.h = it.h === k ? -1 : k;
      else if (m.mode === "sp") {
        if (m.start === null) m.start = k;
        else {
          const a = Math.min(m.start, k), b = Math.max(m.start, k);
          it.sp = [...it.sp, [a, b, m.type]];
          m.start = null;
        }
      }
      st.link = ""; render();
    };

    const chips = toks.map((t, k) => {
      const isV = it.v.includes(k), isH = it.h === k;
      const cls = "tok" + (isV ? " mk-v" : "") + (isH ? " mk-h" : "") + (inSpan.has(k) ? " in-span" : "") +
        (active && mode === "sp" && st.mark.start === k ? " span-start" : "");
      return h("button", { type: "button", class: cls, "data-i": k, "aria-pressed": isV || isH ? "true" : "false", onclick: () => tap(k) },
        tokLabel(t),
        isV ? h("span", { class: "badge badge-v" }, "V") : null,
        isH ? h("span", { class: "badge badge-h" }, "S") : null);
    });

    const setMode = (m) => { st.mark = { item: i, mode: m, type: st.mark.type, start: null }; render(); };
    const modeHint = !active ? "이 문장을 고치려면 위에서 표시할 것을 고르거나 단어를 한 번 누르세요."
      : mode === "v" ? `본동사 단어를 누르세요. has been처럼 여러 단어면 모두(최대 ${MAX_VERB}개).`
        : mode === "h" ? "주어의 핵심 단어 하나를 누르세요. 동명사 주어는 -ing, to부정사 주어는 to, It 가주어 문장은 It."
          : st.mark.start === null ? "묶음 종류를 고르고, 묶음의 첫 단어를 누르세요." : "이제 묶음의 마지막 단어를 누르세요.";

    const typeSel = h("select", { "aria-label": "묶음 종류", style: { width: "auto" },
      onchange: (e) => { st.mark.type = e.target.value; } },
      SPAN_TYPES.map(([code, name]) => h("option", { value: code, selected: st.mark.type === code }, name)));

    const problems = itemProblems(it);
    return h("div", { class: "card", "data-testid": `item-${i}` },
      h("div", { class: "row" }, h("h3", { style: { margin: 0, flex: 1 } }, `${i + 1}번 문장`),
        h("button", { class: "btn btn-ghost", type: "button", onclick: () => { it.split = false; st.link = ""; render(); } }, "문장 고치기"),
        remove),
      h("div", { class: "seg", role: "group", "aria-label": "표시할 것" },
        [["v", "본동사 표시"], ["h", "주어 핵심어 표시"], ["sp", "묶음 표시(선택)"]].map(([m, label]) =>
          h("button", { type: "button", class: mode === m ? "on" : "", "aria-pressed": mode === m ? "true" : "false", onclick: () => setMode(m) }, label))),
      active && mode === "sp" ? h("div", { class: "row" }, typeSel, st.mark.start !== null
        ? h("button", { class: "btn btn-ghost", type: "button", onclick: () => { st.mark.start = null; render(); } }, "시작 취소") : null) : null,
      h("p", { class: "hint" }, modeHint),
      h("div", { class: "tok-wrap" }, chips),
      it.sp.length ? h("ul", { class: "span-list" }, it.sp.map((s, si) => h("li", {},
        h("span", { class: "type-tag" }, SPAN_NAME[s[2]]),
        h("span", { style: { flex: 1 } }, toks.slice(s[0], s[1] + 1).map((t) => t.word).join(" ")),
        h("button", { class: "btn btn-ghost", type: "button", onclick: () => { it.sp.splice(si, 1); st.link = ""; render(); } }, "삭제")))) : null,
      problems.length ? h("div", { class: "notice notice-warn small" }, problems.join(" ")) : null,
      h("div", { class: "grid2" },
        h("div", {}, h("label", { for: `ko${i}` }, "해석 (선택, 제출 후 학생에게 보임)"),
          h("input", { type: "text", id: `ko${i}`, maxlength: "120", value: it.ko || "", oninput: (e) => { it.ko = e.target.value; st.link = ""; } })),
        h("div", {}, h("label", { for: `n${i}` }, "한 줄 설명 (선택)"),
          h("input", { type: "text", id: `n${i}`, maxlength: "120", value: it.n || "", oninput: (e) => { it.n = e.target.value; st.link = ""; } }))),
      !problems.length ? h("details", { style: { marginTop: "10px" } },
        h("summary", { class: "small" }, "학생이 제출 후 보게 될 해부 결과 미리 보기"),
        anatomy(it)) : null);
  }

  function cleanTask() {
    const d = st.draft;
    return {
      v: 1, title: d.title.trim() || "문장 해부",
      items: d.items.map((it) => {
        const o = { s: it.s, v: [...it.v].sort((a, b) => a - b), h: it.h, sp: it.sp.map((s) => [...s]) };
        if (it.ko && it.ko.trim()) o.ko = it.ko.trim();
        if (it.n && it.n.trim()) o.n = it.n.trim();
        return o;
      }),
    };
  }

  function linkCard() {
    const make = () => {
      const unsplit = st.draft.items.some((it) => !it.split);
      const t = cleanTask();
      st.linkErr = unsplit ? ["'단어로 나누기'를 누르지 않은 문장이 있습니다."] : taskProblems(t);
      if (!st.linkErr.length) {
        st.link = taskLink(location.href, t);
        st.taskLinkText = st.link;
        try { localStorage.setItem("ss-last-link", st.link); } catch { /* 무시 */ }
      }
      render();
    };
    return h("div", { class: "card", style: { borderTop: "4px solid var(--brand)" } },
      h("h2", { style: { marginTop: 0 } }, "학생에게 보내기"),
      h("button", { class: "btn", type: "button", onclick: make }, "학생용 링크 만들기"),
      st.linkErr.length && !st.link ? h("div", { class: "notice notice-warn" }, st.linkErr.map((m) => h("div", {}, m))) : null,
      st.link ? h("div", {},
        h("p", { class: "small muted", style: { marginTop: "12px" } }, "링크의 # 뒤에 과제가 담겨 있어 서버에 아무것도 저장되지 않습니다."),
        h("div", { class: "code-out", "data-testid": "link" }, st.link),
        h("div", { class: "row", style: { margin: "10px 0" } },
          copyButton(() => st.link, "링크 복사"),
          h("a", { class: "btn btn-ghost", href: st.link, target: "_blank", rel: "noopener" }, "학생 화면 미리 열기"),
          h("button", { class: "btn btn-ghost", type: "button", onclick: () => { st.tab = "results"; render(); } }, "학급 결과로 가기")),
        qrBox(st.link),
        h("p", { class: "hint" }, "학생은 결과 코드를 구글 폼·클래스룸 댓글 등에 붙여 넣습니다. 모인 글을 '학급 결과' 탭에 통째로 붙여 넣으세요.")) : null);
  }

  // ---------- 학급 결과 ----------

  function currentTask() {
    const t = readTask((st.taskLinkText.match(/#t=[^\s]+/) || [""])[0]);
    return t && !taskProblems(t).length ? t : null;
  }

  function resultsTab() {
    const linkInput = h("input", { type: "text", id: "tasklink", value: st.taskLinkText, placeholder: "학생에게 보낸 링크(https://…#t=…)",
      oninput: (e) => { st.taskLinkText = e.target.value.trim(); } });
    const ta = h("textarea", { id: "paste", style: { minHeight: "140px" }, placeholder: "구글 폼 응답(CSV), 클래스룸 댓글 등을 통째로 붙여 넣으세요. 결과 코드(SS1-…)만 골라 읽습니다." });
    ta.value = st.paste;
    ta.addEventListener("input", () => { st.paste = ta.value; });

    const run = (demo) => {
      let t = currentTask();
      if (demo && !t) {
        const unsplit = st.draft.items.some((it) => !it.split);
        const dt = cleanTask();
        t = !unsplit && !taskProblems(dt).length ? dt : sampleTask();
        st.taskLinkText = taskLink(location.href, t);
      }
      if (!t) { st.out = { err: "과제 링크를 먼저 넣어 주세요. 이 화면에서 과제를 만들었다면 자동으로 들어가 있습니다." }; render(); return; }
      st.demo = demo;
      st.heat = {};
      if (demo) {
        st.out = { task: t, parsed: { bad: 0, dup: 0, replaced: 0, results: [] }, agg: aggregate(t, virtualResults(t)) };
      } else {
        const parsed = parseCodes(PREFIX, st.paste);
        st.out = { task: t, parsed, agg: aggregate(t, parsed.results) };
      }
      render();
    };

    return [
      h("div", { class: "card no-print" },
        h("label", { for: "tasklink", style: { marginTop: 0 } }, "과제 링크"),
        linkInput,
        h("p", { class: "hint" }, "어느 과제의 결과인지 알기 위해 필요합니다. 이 화면에서 링크를 만들었다면 이미 들어가 있습니다."),
        h("label", { for: "paste" }, "모은 결과 코드 붙여 넣기"),
        ta,
        h("div", { class: "row", style: { marginTop: "10px" } },
          h("button", { class: "btn", type: "button", onclick: () => run(false) }, "결과 보기"),
          h("button", { class: "btn btn-ghost", type: "button", onclick: () => run(true) }, "가상 학급 30명으로 미리 보기"))),
      st.out ? classMap() : h("p", { class: "muted" }, LIMIT_LINE),
    ];
  }

  function classMap() {
    const o = st.out;
    if (o.err) return h("div", { class: "notice notice-warn" }, o.err);
    const { task, parsed, agg } = o;
    const out = [];
    if (st.demo) out.push(demoNotice());
    out.push(h("div", { class: "row" },
      h("h2", { style: { flex: 1 } }, st.demo ? "학급 지도 (가상 학급)" : "학급 지도"),
      h("button", { class: "btn btn-ghost no-print", type: "button", onclick: () => window.print() }, "인쇄")));
    out.push(h("p", { class: "small muted" }, `과제: ${task.title} · 문장 ${task.items.length}개`));
    if (!st.demo) {
      out.push(h("div", { class: "stat-row", "data-testid": "counts" },
        stat(agg.n, "읽은 코드"), stat(parsed.bad + agg.invalid, "깨진 코드"), stat(parsed.dup, "중복"), stat(parsed.replaced, "다시 제출로 바뀜")));
      if (agg.mismatch) out.push(h("div", { class: "notice notice-warn" }, `다른 과제의 코드 ${agg.mismatch}개는 뺐습니다. 과제 링크가 맞는지 확인해 주세요.`));
    } else {
      out.push(h("div", { class: "stat-row" }, stat(agg.n, "가상 학생")));
    }
    out.push(h("p", { class: "small muted" }, LIMIT_LINE));
    if (!agg.n) {
      out.push(h("div", { class: "notice" }, "읽을 수 있는 결과 코드가 없습니다. 코드가 SS1- 로 시작하는지 확인해 주세요."));
      return out;
    }

    // 재지도 제안
    out.push(h("div", { class: "card" },
      h("h2", { style: { marginTop: 0 } }, "재지도 제안 ", h("span", { class: "pill pill-hold" }, "규칙에 따라 만든 제안")),
      h("ol", { class: "sug" }, suggestions(task, agg).map((s) => h("li", {}, s))),
      h("p", { class: "hint" }, "학생이 누른 위치와 정해진 규칙표만으로 만든 문장입니다. 수업 상황에 맞게 골라 쓰세요.")));

    // 오개념 목록
    const maxC = agg.misconceptions[0]?.count || 1;
    out.push(h("div", { class: "card", "data-testid": "misconceptions" },
      h("h2", { style: { marginTop: 0 } }, "자주 나온 오개념"),
      h("p", { class: "hint" }, "학생 × 문장마다 본동사·주어에서 각각 하나씩 셉니다."),
      agg.misconceptions.length
        ? h("ol", { class: "mis-list" }, agg.misconceptions.map((m) => h("li", {},
          h("div", { class: "mis-head" },
            h("b", {}, m.label),
            h("span", {}, `${m.count}회 · 학생 ${m.students}명`),
            bar(m.count, maxC)),
          h("div", { class: "small muted" }, `가장 많이 나온 문장: ${m.topItem + 1}번 — ${task.items[m.topItem].s}`),
          h("div", { class: "small" }, m.tip))))
        : h("p", {}, "진단된 오개념이 없습니다.")));

    // 문장별 열지도
    out.push(h("h2", {}, "문장별 지도"));
    out.push(h("p", { class: "hint" }, "각 단어 아래 숫자는 그 단어를 누른 학생 비율입니다. 초록 테두리가 정답 단어입니다. 들여 쓴 줄은 묶음입니다."));
    task.items.forEach((it, i) => out.push(heatCard(it, i, agg)));

    // 학생별 표
    out.push(h("div", { class: "card" },
      h("h2", { style: { marginTop: 0 } }, "학생별 결과 (번호·별명 순)"),
      h("p", { class: "hint" }, "교사만 보는 표입니다. ○ 맞음, △ 동사 일부만, × 다시 볼 곳."),
      h("div", { class: "table-wrap" }, h("table", { class: "data", "data-testid": "students" },
        h("thead", {}, h("tr", {}, h("th", {}, "번호·별명"), task.items.map((_, i) => h("th", {}, `${i + 1}번`)))),
        h("tbody", {}, agg.students.map((s) => h("tr", {},
          h("td", {}, s.w),
          s.marks.map((m) => h("td", {},
            h("span", { class: `mark-${m.v}` }, "V", m.v === "ok" ? "○" : m.v === "part" ? "△" : "×"), " ",
            h("span", { class: `mark-${m.s}` }, "S", m.s === "ok" ? "○" : "×"))))))))));
    return out;
  }

  function stat(n, label) { return h("div", { class: "stat" }, h("b", {}, String(n)), h("span", {}, label)); }

  function heatCard(it, i, agg) {
    const a = agg.items[i];
    const mode = st.heat[i] || "v";
    const counts = mode === "v" ? a.vCount : a.sCount;
    const right = new Set(mode === "v" ? it.v : [it.h]);
    const toks = tokenize(it.s);
    const lines = layout(it).map((ln) => h("div", { class: `heat-line d${Math.min(ln.depth, 5)}` },
      ln.type ? h("span", { class: "type-tag" }, SPAN_NAME[ln.type]) : null,
      ln.toks.map((k) => {
        const pct = a.n ? Math.round((counts[k] / a.n) * 100) : 0;
        const bg = pct ? `color-mix(in srgb, var(--brand) ${Math.round(6 + pct * 0.4)}%, #fff)` : "transparent";
        return h("span", { class: "ht" + (right.has(k) ? " right" : ""), style: { background: bg }, "data-i": k, title: `${counts[k]}명` },
          h("span", {}, toks[k].lead + toks[k].word + toks[k].trail),
          h("span", { class: "pct" }, pct ? `${pct}%` : ""));
      })));
    const top = agg.misconceptions
      .map((m) => ({ m, c: m.byItem[i] }))
      .filter((x) => x.c > 0 && (mode === "v" ? x.m.id.startsWith("V_") : x.m.id.startsWith("S_")))
      .sort((x, y) => y.c - x.c).slice(0, 2);
    return h("div", { class: "card", "data-testid": `heat-${i}` },
      h("div", { class: "row" },
        h("h3", { style: { margin: 0, flex: 1 } }, `${i + 1}번 문장`),
        h("span", { class: "small" }, `본동사 ${countLabel(a.vOk, a.n)} · 주어 ${countLabel(a.sOk, a.n)} 맞음`)),
      h("div", { class: "seg no-print" },
        [["v", "본동사로 누른 단어"], ["s", "주어로 누른 단어"]].map(([m, label]) =>
          h("button", { type: "button", class: mode === m ? "on" : "", "aria-pressed": mode === m ? "true" : "false",
            onclick: () => { st.heat[i] = m; render(); } }, label))),
      h("p", { class: "small muted", style: { margin: "4px 0" } }, mode === "v" ? "지금 보기: 본동사로 누른 비율" : "지금 보기: 주어로 누른 비율"),
      h("div", { class: "anat" }, lines),
      top.length ? h("p", { class: "small", style: { marginTop: "8px" } }, "이 문장에서 많이 나온 오개념: ",
        top.map((x) => `${x.m.label} ${x.c}회`).join(", ")) : null);
  }

  render();
}
