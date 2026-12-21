// 듣기 구멍 지도 — 화면
// 주소에 '#t=…' 가 있으면 학생 화면, 없으면 교사 화면(과제 만들기 / 학급 결과).
import { taskLink, readTask, makeCode, parseCodes, cleanWho, countLabel } from "../shared/core.js";
import { h, mount, copyButton, qrBox, appBar, demoNotice, tabs, bar } from "../shared/ui.js";
import {
  PREFIX, MAX_CHARS, TAGS, STATUS, SAMPLES, makeTask, scriptWords, scriptKey, tagsFor,
  resultFor, aggregate, endingStems, virtualClass, tagCounts, topTag,
} from "./logic.js";

const TOOL = "듣기 구멍 지도";
const root = document.getElementById("app");
const LIMIT_LINE = "한계: 받아쓰기는 '들은 것'과 '쓸 줄 아는 것'이 섞여 있고, 소리 유형은 단어 모양으로 정한 규칙이라 실제 원인과 다를 수 있습니다. 점수가 아니라 다시 가르칠 곳을 고르는 참고 자료입니다.";
const SAVED = "classlens.listen.teacherTask"; // 교사가 만든 과제(지문)만 저장. 학생 답은 저장하지 않는다.

// ---------- 소리 내기 (브라우저 내장 음성 합성, 인터넷·비용 없음) ----------

const hasTTS = () => typeof window.speechSynthesis !== "undefined" && typeof window.SpeechSynthesisUtterance !== "undefined";

/** 영어 목소리 목록을 기다려서 가져온다(처음엔 비어 있는 브라우저가 있다) */
function englishVoices(timeout = 1500) {
  if (!hasTTS()) return Promise.resolve([]);
  const pick = () => speechSynthesis.getVoices().filter((v) => /^en[-_]/i.test(v.lang));
  const now = pick();
  if (now.length) return Promise.resolve(now);
  return new Promise((res) => {
    const done = () => res(pick());
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, timeout);
  });
}

function speak(text, { rate, voice }, voices) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const want = voice.replace("-", "_").toLowerCase();
  const v = voices.find((x) => x.lang.replace("-", "_").toLowerCase() === want) || voices[0];
  if (v) u.voice = v;
  u.lang = v ? v.lang : voice;
  u.rate = rate;
  speechSynthesis.speak(u);
}

// ---------- 시작 ----------

const task = readTask(location.hash);
if (task && typeof task.script === "string" && task.v === 1) studentView(task);
else teacherView();

window.addEventListener("hashchange", () => location.reload());

// =====================================================================
// 학생 화면
// =====================================================================
function studentView(task) {
  const k = scriptKey(task.script);
  const playKey = `classlens.listen.plays.${k}`; // 새로고침으로 재생 횟수가 다시 채워지지 않게(이 탭 안에서만)
  let used = Number(sessionStorage.getItem(playKey) || 0);
  let voices = [];
  let ttsOk = task.mode === "tts" && hasTTS();

  const who = h("input", { type: "text", id: "who", autocomplete: "off", maxlength: "12", placeholder: "예: 17번", inputmode: "text" });
  const ans = h("textarea", { id: "answer", class: "answer", spellcheck: "false", autocapitalize: "off", autocorrect: "off",
    autocomplete: "off", placeholder: "들은 대로 영어로 적으세요." });
  const msg = h("p", { class: "hint", role: "status" });
  const playBtn = h("button", { class: "btn btn-teal play-big", type: "button" });
  const playNote = h("p", { class: "hint" });
  const playArea = h("div", {});

  const refreshPlay = () => {
    const left = Math.max(0, task.plays - used);
    playBtn.textContent = left ? `듣기 (남은 횟수 ${left}회)` : "재생 횟수를 다 썼습니다";
    playBtn.disabled = left === 0;
  };
  playBtn.addEventListener("click", () => {
    if (used >= task.plays) return;
    used++;
    sessionStorage.setItem(playKey, String(used));
    speak(task.script, task, voices);
    refreshPlay();
  });

  const teacherReads = (why) => mount(playArea, h("div", { class: "notice" },
    why ? h("b", {}, why + " ") : null, "선생님이 읽어 주는 영어를 듣고 그대로 적으세요."));

  if (ttsOk) {
    mount(playArea, playBtn, playNote);
    playNote.textContent = `속도: ${task.rate === 0.75 ? "느리게" : "보통"} · 한 번 누르면 끝까지 읽어 줍니다.`;
    refreshPlay();
    englishVoices().then((v) => {
      voices = v;
      if (!v.length) { ttsOk = false; teacherReads("이 기기에서는 영어 음성을 낼 수 없습니다."); }
    });
  } else {
    teacherReads(task.mode === "tts" ? "이 브라우저는 음성 재생을 지원하지 않습니다." : "");
  }

  const submit = h("button", { class: "btn", type: "button", id: "submit" }, "제출하고 결과 보기");
  const form = h("div", {},
    h("div", { class: "card" },
      h("label", { for: "who" }, "번호 또는 별명"),
      who,
      h("p", { class: "hint" }, "실명 대신 번호를 쓰세요. 선생님만 봅니다."),
    ),
    h("div", { class: "card" },
      h("h2", { style: { marginTop: "0" } }, "1. 듣기"),
      playArea,
      h("h2", {}, "2. 들은 대로 적기"),
      h("label", { for: "answer" }, "받아쓰기"),
      ans,
      h("p", { class: "hint" }, "철자가 헷갈려도 들린 대로 적으세요. 안 들린 곳은 비워 두고 아는 데까지 이어서 쓰면 됩니다."),
      h("div", { class: "row", style: { marginTop: "14px" } }, submit),
      msg,
    ),
  );

  submit.addEventListener("click", () => {
    const w = cleanWho(who.value);
    if (!w) { msg.textContent = "번호 또는 별명을 먼저 적어 주세요."; who.focus(); return; }
    if (!ans.value.trim()) { msg.textContent = "들은 내용을 적어 주세요. 한 단어라도 괜찮습니다."; ans.focus(); return; }
    if (hasTTS()) speechSynthesis.cancel();
    const { align: a, code } = resultFor(task, w, ans.value, ttsOk ? used : 0);
    showFeedback(a, makeCode(PREFIX, code));
  });

  function showFeedback(a, code) {
    const words = a.words;
    const counts = tagCounts(words, words.map((x) => x.st).join(""));
    const top = topTag(counts);
    const heard = words.filter((x) => x.st === "h" || x.st === "s").length;
    const spell = words.filter((x) => x.st === "s").length;
    mount(body,
      h("div", { class: "card", id: "feedback" },
        h("h2", { style: { marginTop: "0" } }, "내가 들은 것"),
        h("p", {}, `${words.length}단어 중 ${heard}단어를 적었습니다.`, spell ? ` 그중 ${spell}단어는 소리는 들었지만 철자가 조금 달랐습니다.` : ""),
        h("div", { class: "words", "aria-label": "지문과 내 답 비교" },
          words.map((x) => h("span", { class: "w " + STATUS[x.st].cls, title: STATUS[x.st].label },
            h("b", {}, x.text),
            h("small", {}, x.st === "h" ? "" : x.st === "r" || x.st === "e" ? `→ ${x.got}` : x.st === "s" ? `철자: ${x.got}` : "빠짐"))),
        ),
        legendStudent(),
        a.informal.length ? h("p", { class: "hint" }, `${a.informal.join(", ")} 는 구어체 줄임말이라 ${a.informal.map((x) => x === "wanna" ? "want to" : "going to").join(", ")} 로 들은 것으로 쳤습니다. 글로 쓸 때는 풀어 쓰는 게 좋습니다.`) : null,
        a.extra ? h("p", { class: "hint" }, `지문에 없는 단어 ${a.extra}개를 더 적었습니다. 비슷한 소리를 다른 단어로 들었을 수 있습니다.`) : null,
        top ? h("div", { class: "notice" }, h("b", {}, `다음에 들을 때 · ${TAGS[top].label}`), h("br"), TAGS[top].student)
          : h("div", { class: "notice notice-ok" }, "놓친 단어가 없습니다. 다음에는 속도를 높이거나 재생 횟수를 줄여 도전해 보세요."),
        h("p", { class: "hint" }, "이 결과는 점수가 아닙니다. 짧은 받아쓰기 한 번이라 이번에 놓친 소리만 보여 줍니다."),
      ),
      h("div", { class: "card" },
        h("h2", { style: { marginTop: "0" } }, "결과 코드"),
        h("p", {}, "아래 코드를 복사해서 선생님이 알려 준 곳(구글 폼·클래스룸 댓글 등)에 붙여 넣으세요."),
        h("div", { class: "code-out", id: "code" }, code),
        h("div", { class: "row", style: { marginTop: "10px" } }, copyButton(() => code, "코드 복사")),
        h("p", { class: "hint" }, "코드에는 번호·별명과 단어별 결과만 들어 있고, 내가 쓴 문장 자체는 들어 있지 않습니다."),
      ),
    );
    window.scrollTo(0, 0);
  }

  const body = h("div", {}, form);
  mount(root,
    appBar(TOOL),
    h("main", {},
      h("h1", { class: "page-title" }, task.title),
      h("hr", { class: "title-rule" }),
      h("p", { class: "lead" }, "영어 문장을 듣고 들은 그대로 적어 보세요. 제출하면 내가 놓친 소리가 어디인지 바로 보여 줍니다."),
      body,
    ),
  );
}

function legendStudent() {
  return h("div", { class: "legend" },
    h("span", { class: "key" }, h("span", { class: "sw", style: { background: "var(--ok-soft)" } }), "들음"),
    h("span", { class: "key" }, h("span", { class: "sw", style: { background: "var(--part-soft)", borderBottom: "3px dotted var(--part)" } }), "철자만 다름"),
    h("span", { class: "key" }, h("span", { class: "sw", style: { background: "var(--mis-soft)", borderBottom: "3px solid var(--mis)" } }), "놓침(빠짐·다른 단어)"),
  );
}

// =====================================================================
// 교사 화면
// =====================================================================
function teacherView() {
  const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVED) || "null"); } catch { return null; } })();
  const st = {
    tab: "make",
    draft: saved ? { title: saved.title, script: saved.script, mode: saved.mode, rate: saved.rate, plays: saved.plays, voice: saved.voice }
      : { title: SAMPLES[0].title, script: SAMPLES[0].script, mode: "tts", rate: 0.9, plays: 3, voice: "en-US" },
    made: null,          // 링크를 만든 과제
    resultTask: null,    // 학급 결과를 볼 과제
    paste: "",
    demo: false,
  };
  const knownTasks = () => {
    const list = [];
    if (st.made) list.push(st.made);
    if (saved) list.push(saved);
    const d = makeTask(st.draft);
    if (!d.error) list.push(d);
    for (const s of SAMPLES) list.push(makeTask({ ...s }));
    return list;
  };

  function render() {
    mount(root,
      appBar(TOOL, { demo: st.tab === "results" && st.demo }),
      h("main", {},
        h("h1", { class: "page-title" }, TOOL),
        h("hr", { class: "title-rule" }),
        h("p", { class: "lead" }, "짧은 받아쓰기로 학생들이 어떤 소리를 놓치는지 찾습니다. 맞고 틀린 개수가 아니라 약형·축약·어미·연음 중 어디가 구멍인지 대본 위에 보여 줍니다."),
        tabs([["make", "과제 만들기"], ["results", "학급 결과"]], st.tab, (t) => { st.tab = t; render(); }),
        st.tab === "make" ? makeTab() : resultsTab(),
      ),
      h("footer", { class: "labs-foot" }, LIMIT_LINE),
    );
  }

  // ---------- 과제 만들기 ----------
  function makeTab() {
    const title = h("input", { type: "text", id: "title", maxlength: "40", value: st.draft.title || "" });
    const script = h("textarea", { id: "script", spellcheck: "false", rows: "5" });
    script.value = st.draft.script || "";
    const counter = h("div", { class: "counter" });
    const preview = h("div", {});
    const err = h("p", { class: "hint", role: "alert", style: { color: "var(--mis-ink)" } });
    const out = h("div", {});

    const update = () => {
      st.draft.title = title.value;
      st.draft.script = script.value;
      const len = script.value.replace(/\s+/g, " ").trim().length;
      counter.textContent = `${len} / ${MAX_CHARS}자`;
      counter.className = "counter" + (len > MAX_CHARS ? " over" : "");
      mount(preview, phenomenaPreview(script.value));
    };
    title.addEventListener("input", update);
    script.addEventListener("input", update);

    const radio = (name, value, label, checked, onpick) => {
      const inp = h("input", { type: "radio", name, value, checked });
      inp.addEventListener("change", () => onpick(value));
      return h("label", { class: "radio" }, inp, label);
    };
    const select = (id, options, current, onpick) => {
      const s = h("select", { id }, options.map(([v, l]) => h("option", { value: String(v), selected: String(v) === String(current) }, l)));
      s.addEventListener("change", () => onpick(s.value));
      return s;
    };
    const ttsNote = h("p", { class: "hint" });
    const ttsOnly = h("div", {});
    const syncMode = () => { ttsOnly.style.display = st.draft.mode === "tts" ? "" : "none"; };

    if (!hasTTS()) ttsNote.textContent = "이 브라우저에는 음성 합성 기능이 없습니다. 학생 기기에서도 안 될 수 있으니 '교사가 직접 읽어 주기'를 권합니다.";
    else englishVoices().then((v) => {
      const us = v.some((x) => /en[-_]US/i.test(x.lang)), gb = v.some((x) => /en[-_]GB/i.test(x.lang));
      ttsNote.textContent = v.length
        ? `이 기기의 영어 목소리: ${v.length}개 (미국 ${us ? "있음" : "없음"}, 영국 ${gb ? "있음" : "없음"}). 학생 기기마다 목소리가 다를 수 있습니다.`
        : "이 기기에서 영어 목소리를 찾지 못했습니다. '교사가 직접 읽어 주기'를 쓰거나 학생 기기에서 미리 확인해 주세요.";
    });

    const previewBtn = h("button", { class: "btn btn-ghost", type: "button" }, "미리 듣기");
    previewBtn.addEventListener("click", async () => {
      if (!hasTTS()) return;
      const v = await englishVoices();
      speak(script.value, { rate: Number(st.draft.rate), voice: st.draft.voice }, v);
    });

    const makeBtn = h("button", { class: "btn", type: "button", id: "make" }, "학생용 링크 만들기");
    makeBtn.addEventListener("click", () => {
      const t = makeTask({ ...st.draft, rate: Number(st.draft.rate), plays: Number(st.draft.plays) });
      if (t.error) { err.textContent = t.error; mount(out); return; }
      err.textContent = "";
      st.made = t;
      try { localStorage.setItem(SAVED, JSON.stringify(t)); } catch { /* 저장 못 해도 괜찮다 */ }
      const base = location.href.split("#")[0];
      const link = taskLink(base, t);
      mount(out, h("div", { class: "card", id: "linkcard" },
        h("h2", { style: { marginTop: "0" } }, "학생에게 보낼 링크"),
        h("div", { class: "grid2" },
          h("div", {},
            h("div", { class: "code-out", id: "link" }, link),
            h("div", { class: "row", style: { marginTop: "10px" } },
              copyButton(() => link, "링크 복사"),
              h("a", { class: "btn btn-ghost", href: link, target: "_blank", rel: "noopener" }, "학생 화면 열어 보기"),
            ),
            h("p", { class: "hint" }, "링크의 # 뒤에 과제가 담겨 있어 서버에 아무것도 저장되지 않습니다."),
            h("p", { class: "hint" }, t.mode === "teacher" ? "학생 화면에는 재생 버튼이 없습니다. 수업 중에 직접 읽어 주세요." :
              `학생 화면: ${t.rate === 0.75 ? "느리게" : "보통 속도"}, 최대 ${t.plays}회 재생, ${t.voice === "en-GB" ? "영국" : "미국"} 영어 목소리(없으면 다른 영어 목소리).`),
            h("p", { class: "hint" }, "학생들이 결과 코드를 모을 곳(구글 폼 단답형, 클래스룸 댓글 등)을 함께 알려 주세요."),
          ),
          h("div", {}, qrBox(link)),
        ),
      ));
      out.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    const pickSample = (s) => { st.draft.title = s.title; st.draft.script = s.script; render(); };

    const view = h("div", {},
      h("div", { class: "card samples" },
        h("h2", { style: { marginTop: "0" } }, "고1 예시 지문"),
        h("p", { class: "hint" }, "연음·축약·약형·-ed 가 고루 들어가도록 쓴 짧은 지문입니다. 눌러서 불러온 뒤 고쳐 써도 됩니다."),
        h("div", { class: "row", style: { marginTop: "8px" } },
          SAMPLES.map((s) => h("button", { class: "btn btn-ghost", type: "button", "data-sample": s.id, onclick: () => pickSample(s) }, s.title))),
      ),
      h("div", { class: "card" },
        h("label", { for: "title" }, "과제 제목"),
        title,
        h("label", { for: "script" }, "영어 지문 (1~4문장)"),
        script,
        counter,
        h("p", { class: "hint" }, "교과서 듣기 대본이나 모의고사 대본의 일부를 옮겨도 됩니다. 숫자는 학생이 숫자/영어 단어 중 무엇으로 쓸지 몰라 피하는 게 좋습니다."),
        preview,
      ),
      h("div", { class: "card" },
        h("h2", { style: { marginTop: "0" } }, "들려주는 방법"),
        h("div", { class: "settings" },
          h("div", {},
            radio("mode", "tts", "학생 기기에서 재생 (브라우저 내장 음성)", st.draft.mode !== "teacher", (v) => { st.draft.mode = v; syncMode(); }),
            radio("mode", "teacher", "교사가 직접 읽어 주기", st.draft.mode === "teacher", (v) => { st.draft.mode = v; syncMode(); }),
          ),
        ),
        ttsOnly,
        ttsNote,
      ),
      h("div", { class: "row" }, makeBtn),
      err,
      out,
    );
    mount(ttsOnly, h("div", { class: "settings" },
      h("div", {}, h("label", { for: "rate" }, "속도"), select("rate", [[0.9, "보통 (0.9)"], [0.75, "느리게 (0.75)"]], st.draft.rate, (v) => (st.draft.rate = Number(v)))),
      h("div", {}, h("label", { for: "plays" }, "최대 재생 횟수"), select("plays", [1, 2, 3, 4, 5].map((n) => [n, `${n}회`]), st.draft.plays, (v) => (st.draft.plays = Number(v)))),
      h("div", {}, h("label", { for: "voice" }, "목소리"), select("voice", [["en-US", "미국 영어"], ["en-GB", "영국 영어"]], st.draft.voice, (v) => (st.draft.voice = v))),
    ), h("div", { class: "row", style: { marginTop: "10px" } }, previewBtn));
    syncMode();
    update();
    return view;
  }

  // ---------- 학급 결과 ----------
  function resultsTab() {
    const ta = h("textarea", { id: "paste", rows: "6", placeholder: "구글 폼 응답(CSV)이나 댓글을 통째로 복사해 붙여 넣으세요. 결과 코드(LG1-…)만 골라 읽습니다." });
    ta.value = st.paste;
    const out = h("div", { id: "report" });
    const show = () => {
      st.paste = ta.value;
      st.demo = false;
      const parsed = parseCodes(PREFIX, ta.value);
      const t = chooseTask(parsed.results);
      st.resultTask = t;
      render();
    };
    const readBtn = h("button", { class: "btn", type: "button", id: "read" }, "결과 보기");
    readBtn.addEventListener("click", show);
    const demoBtn = h("button", { class: "btn btn-ghost", type: "button", id: "demo" }, "가상 학급 30명으로 미리 보기");
    demoBtn.addEventListener("click", () => {
      st.demo = true;
      st.resultTask = st.resultTask || st.made || makeTask(st.draft);
      if (st.resultTask.error) st.resultTask = makeTask({ ...SAMPLES[0] });
      st.paste = "";
      render();
    });
    const printBtn = h("button", { class: "btn btn-ghost", type: "button", onclick: () => window.print() }, "인쇄");

    // 링크로 과제 불러오기(다른 기기에서 만든 과제의 결과를 볼 때)
    const linkIn = h("input", { type: "text", id: "tasklink", placeholder: "학생에게 보낸 과제 링크를 붙여 넣기 (다른 기기에서 만든 경우)" });
    const linkBtn = h("button", { class: "btn btn-ghost", type: "button" }, "이 과제로 보기");
    const linkMsg = h("p", { class: "hint" });
    linkBtn.addEventListener("click", () => {
      const i = linkIn.value.indexOf("#");
      const t = i >= 0 ? readTask(linkIn.value.slice(i)) : null;
      if (!t || !t.script) { linkMsg.textContent = "과제 링크를 읽지 못했습니다. # 뒤까지 모두 붙여 넣었는지 확인해 주세요."; return; }
      st.made = makeTask(t);
      st.resultTask = st.made;
      render();
    });

    const controls = h("div", { class: "card no-print" },
      h("label", { for: "paste" }, "모은 결과 붙여 넣기"),
      ta,
      h("div", { class: "row", style: { marginTop: "10px" } }, readBtn, demoBtn, printBtn),
      h("details", { style: { marginTop: "12px" } },
        h("summary", { class: "small" }, "다른 기기에서 만든 과제인가요?"),
        h("div", { class: "row", style: { marginTop: "8px" } }, linkIn, linkBtn),
        linkMsg,
      ),
    );

    if (st.demo) {
      const t = st.resultTask;
      mount(out, demoNotice(), report(t, aggregate(t, virtualClass(t)), null));
    } else if (st.paste.trim()) {
      const parsed = parseCodes(PREFIX, st.paste);
      const t = st.resultTask;
      if (!t) mount(out, h("div", { class: "notice notice-warn" }, "어떤 과제의 결과인지 찾지 못했습니다. 아래 '다른 기기에서 만든 과제인가요?'에 과제 링크를 붙여 넣어 주세요."));
      else mount(out, report(t, aggregate(t, parsed.results), parsed));
    }
    return h("div", {}, controls, out);
  }

  /** 코드에 적힌 지문 확인 글자와 가장 많이 맞는 과제를 고른다 */
  function chooseTask(results) {
    const tally = new Map();
    for (const r of results) if (r && r.k) tally.set(r.k, (tally.get(r.k) || 0) + 1);
    let best = null, bestN = 0;
    for (const t of knownTasks()) {
      const n = tally.get(scriptKey(t.script)) || 0;
      if (n > bestN) { best = t; bestN = n; }
    }
    return best || (results.length ? null : st.made);
  }

  render();
}

/** 지문 입력 중에 '이 지문에 든 소리 현상'을 미리 보여 준다 */
function phenomenaPreview(text) {
  const words = scriptWords(text);
  if (!words.length) return null;
  const found = {};
  words.forEach((w, i) => {
    for (const t of tagsFor(words, i, "m")) if (t !== "content") (found[t] ||= []).push(w.text.replace(/[^A-Za-z0-9'’]/g, ""));
  });
  const ends = words.filter((w) => endingStems(w.norm).length).map((w) => w.norm);
  if (ends.length) found.ending = ends;
  const keys = Object.keys(TAGS).filter((t) => found[t]);
  return h("div", { class: "notice", style: { marginTop: "12px" } },
    h("b", {}, "이 지문에 들어 있는 소리 현상 "), h("span", { class: "small muted" }, "(규칙으로 찾은 것)"),
    keys.length ? h("ul", { class: "small", style: { margin: "6px 0 0", paddingLeft: "18px" } },
      keys.map((t) => h("li", {}, h("b", {}, TAGS[t].label), " ", [...new Set(found[t])].slice(0, 8).join(", "))))
      : h("p", { class: "small" }, "기능어나 연음이 거의 없습니다. 내용어만 확인하게 됩니다."),
  );
}

// ---------- 학급 지도 ----------

/** 놓친 비율 → 남색 진하기(한 가지 색) */
function heatStyle(rate) {
  const pct = Math.round(5 + rate * 90);
  return { background: `color-mix(in srgb, var(--brand) ${pct}%, #fff)`, dark: pct > 48 };
}

function report(task, ag, parsed) {
  const n = ag.total;
  const stats = [];
  if (parsed) {
    stats.push(["읽은 코드", `${n}개`], ["깨진 코드", `${parsed.bad}개`], ["중복", `${parsed.dup}개`], ["다시 제출로 바뀐", `${parsed.replaced}개`]);
  } else stats.push(["가상 학생", `${n}명`]);
  const warns = [];
  if (ag.mismatch) warns.push(`다른 과제의 코드 ${ag.mismatch}개는 이 지도에서 뺐습니다. (지문이 다름)`);
  if (parsed && parsed.bad) warns.push(`깨진 코드 ${parsed.bad}개는 복사할 때 잘렸거나 바뀐 것입니다. 해당 학생에게 다시 붙여 넣어 달라고 해 주세요.`);

  const head = h("div", {},
    h("h2", {}, `학급 지도 · ${task.title}`),
    h("div", { class: "stat-row", id: "stats" }, stats.map(([l, v]) => h("div", { class: "stat" }, h("b", {}, v), h("span", {}, l)))),
    warns.map((w) => h("div", { class: "notice notice-warn" }, w)),
  );
  if (!n) return h("div", {}, head, h("p", { class: "muted" }, "이 과제의 결과 코드가 아직 없습니다."));

  const avgPlays = (() => {
    const p = ag.students.map((s) => s.plays).filter((x) => x !== null && x > 0);
    return p.length ? (p.reduce((a, b) => a + b, 0) / p.length).toFixed(1) : null;
  })();
  const maxTag = Math.max(...ag.tagRank.map((x) => x.count), 1);

  return h("div", {},
    head,
    h("div", { class: "card heat", id: "heatmap" },
      h("h3", { style: { marginTop: "0" } }, "대본 위 놓친 자리"),
      h("p", { class: "hint" }, `단어 아래 숫자는 ${n}명 중 그 단어를 놓친(빠뜨렸거나 다른 단어로 쓴) 학생 비율입니다. 철자만 틀린 것은 놓친 것으로 세지 않습니다.`),
      h("div", { class: "words", style: { marginTop: "10px" } },
        ag.words.map((w) => {
          const s = heatStyle(w.rate);
          return h("span", { class: "w" + (s.dark ? " dark" : ""), style: { background: s.background }, "data-word": w.norm, "data-miss": String(w.miss),
            title: `${w.norm}: ${countLabel(w.miss, n)} 놓침` },
            h("b", {}, w.text), h("small", {}, `${Math.round(w.rate * 100)}%`));
        })),
      h("div", { class: "legend" }, "놓친 비율", h("span", {}, "0%"),
        h("span", { class: "ramp" }, [0, 0.25, 0.5, 0.75, 1].map((r) => h("span", { style: { background: heatStyle(r).background } }))),
        h("span", {}, "100%"), avgPlays ? h("span", { style: { marginLeft: "12px" } }, `평균 재생 ${avgPlays}회`) : null),
    ),
    h("div", { class: "grid2" },
      h("div", { class: "card", id: "tagrank" },
        h("h3", { style: { marginTop: "0" } }, "가장 많이 놓친 소리 유형"),
        h("p", { class: "hint" }, "놓친 단어 하나가 여러 유형에 함께 들어갈 수 있습니다 (예: pick it up 의 it = 약형 + 연음)."),
        ag.tagRank.length ? ag.tagRank.map((x) => h("div", { class: "rank-row" },
          h("b", {}, TAGS[x.tag].label), bar(x.count, maxTag), h("span", {}, `${x.count}회`)))
          : h("p", {}, "놓친 단어가 없습니다."),
      ),
      h("div", { class: "card", id: "topwords" },
        h("h3", { style: { marginTop: "0" } }, "가장 많이 놓친 단어 5개"),
        ag.topWords.length ? h("table", { class: "data" },
          h("thead", {}, h("tr", {}, h("th", {}, "단어"), h("th", {}, "놓친 학생"), h("th", {}, "소리 유형"))),
          h("tbody", {}, ag.topWords.map((w) => h("tr", {},
            h("td", {}, h("b", {}, w.norm)), h("td", {}, countLabel(w.miss, n)),
            h("td", {}, w.tags.map((t) => TAGS[t].label).join(" · "))))))
          : h("p", {}, "놓친 단어가 없습니다."),
      ),
    ),
    ag.suggestions.length ? h("div", { class: "card", id: "suggest" },
      h("h3", { style: { marginTop: "0" } }, "재지도 제안 ", h("span", { class: "rule-label" }, "규칙에 따라 만든 제안")),
      h("ol", { class: "suggest" }, ag.suggestions.map((s) => h("li", {}, s.text,
        s.examples.length ? h("span", { class: "muted" }, ` 이번 지문에서: ${s.examples.join(", ")}`) : null))),
      h("p", { class: "hint" }, "위 상위 유형에 미리 적어 둔 지도 팁을 붙인 것입니다. 학생 사정을 아는 선생님 판단이 우선입니다."),
    ) : null,
    h("div", { class: "card", id: "students" },
      h("h3", { style: { marginTop: "0" } }, "학생별 (교사용, 번호순)"),
      h("p", { class: "hint" }, "학생 화면에는 자기 결과만 보입니다. 이 표는 순위가 아니라 개별 지도할 학생을 찾는 용도입니다."),
      h("div", { class: "table-wrap" }, h("table", { class: "data" },
        h("thead", {}, h("tr", {}, h("th", {}, "번호·별명"), h("th", {}, "들은 단어"), h("th", {}, "철자 실수"), h("th", {}, "주로 놓친 유형"), h("th", {}, "재생"))),
        h("tbody", {}, ag.students.map((s) => h("tr", {},
          h("td", {}, s.who), h("td", {}, `${s.heardPct}%`), h("td", {}, `${s.spell}개`),
          h("td", {}, s.top ? TAGS[s.top].label : "—"), h("td", {}, s.plays ? `${s.plays}회` : "—")))))),
    ),
  );
}
