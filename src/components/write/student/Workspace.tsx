"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, cx, Highlighted, Modal, Notice } from "@/components/ui";
import { ApiError } from "@/lib/client/api";
import {
  clearLocalTexts,
  countWords,
  fmtClock,
  loadLocalTexts,
  saveLocalTexts,
  sendSubmit,
  type AiRemaining,
  type WriteSession,
} from "@/lib/write/clientStudent";
import { allowsAiDuringWriting, MAX_TEXT_CHARS, STAGE_HELP, STAGE_LABEL, STAGES } from "@/lib/write/policy";
import type { LocateReply, Stage, StudentState, TaskStatus } from "@/lib/write/types";
import { fieldForStage, useTrailRecorder, type SaveStatus, type Texts } from "@/lib/write/useTrailRecorder";
import { AiLogList } from "./AiLog";
import { CoachPanel } from "./CoachPanel";

type ServerPatch = {
  currentStage?: Stage;
  status?: TaskStatus;
  aiRemaining?: AiRemaining;
};

export function Workspace({
  state,
  session,
  offline,
  onServer,
  refresh,
}: {
  state: StudentState;
  session: WriteSession;
  offline: boolean;
  onServer: (p: ServerPatch) => void;
  refresh: () => void;
}) {
  const task = state.task;
  const closed = task.status === "closed";

  // 처음 한 번: 이 기기에 남은 글이 있으면 그것부터 (마지막 저장 뒤 몇 초 동안 쓴 글까지 지키기 위해)
  const serverTexts = useMemo<Texts>(
    () => ({
      plan: state.planText,
      draft: state.draftText,
      final: state.finalText,
    }),
    [],
  ); // eslint-disable-line react-hooks/exhaustive-deps
  const [init] = useState(() => {
    const local = loadLocalTexts(task.id, session.studentId);
    const stage = Math.min(task.currentStage, Math.max(state.stage, local?.stage ?? 1)) as Stage;
    return {
      texts: local ? { plan: local.plan, draft: local.draft, final: local.final } : serverTexts,
      reflection: local?.reflection ?? state.reflection,
      stage,
    };
  });
  const [texts, setTexts] = useState<Texts>(init.texts);
  const [reflection, setReflection] = useState(init.reflection);
  const [stage, setStage] = useState<Stage>(init.stage);
  const [locate, setLocate] = useState<LocateReply | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [promptOpen, setPromptOpen] = useState(init.stage === 1);

  const rec = useTrailRecorder({
    token: session.token,
    studentId: session.studentId,
    enabled: !closed,
    stage,
    texts,
    serverTexts,
    openedAt: task.openedAt,
    serverNow: state.serverNow,
    paste: task.policy.paste,
    onServer: (r) => onServer({ currentStage: r.currentStage, status: r.status }),
  });

  // 글은 바뀔 때마다 이 기기에도 백업
  useEffect(() => {
    saveLocalTexts(task.id, session.studentId, { ...texts, reflection, stage });
  }, [texts, reflection, stage, task.id, session.studentId]);

  // 단계가 바뀌면 바로 저장 (stage 사건 포함)
  const firstStage = useRef(stage);
  useEffect(() => {
    rec.dismissPasteNotice();
    if (stage !== firstStage.current) void rec.flush(stage);
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  // 처음 화면에 들어올 때 한 번 저장 (새로고침 전 못 보낸 글·사건)
  useEffect(() => {
    if (!closed) void rec.flush();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const field = fieldForStage(stage);
  const words = countWords(texts[field]);
  const canNext = stage < 4 && stage < task.currentStage && !closed;
  const nextBlockedByEmpty = stage === 2 && countWords(texts.draft) === 0;

  const [moving, setMoving] = useState(false);
  async function goNext() {
    if (!canNext || nextBlockedByEmpty || moving) return;
    const to = (stage + 1) as Stage;
    // 서버는 '지금 단계'의 글만 저장한다. 넘어가기 전에 이 단계 글을 먼저 저장한다.
    setMoving(true);
    const ok = await rec.flush();
    setMoving(false);
    if (!ok) return;
    // 단계 이동 사건은 서버가 직접 기록한다. 2→3 이면 최종 글을 초안으로 시작한다(서버도 같은 규칙).
    if (to === 3 && !texts.final.trim()) setTexts((t) => ({ ...t, final: t.draft }));
    setStage(to);
    setSheetOpen(false);
    window.scrollTo({ top: 0 });
  }

  const setField = (f: keyof Texts) => (v: string) => setTexts((t) => ({ ...t, [f]: v.slice(0, MAX_TEXT_CHARS) }));

  const aiStageKey = stage === 4 ? null : (String(stage) as "1" | "2" | "3");
  /** 과제 전체가 'AI 없이'면 도우미 칸·버튼 자체를 보이지 않는다 */
  const taskAi = allowsAiDuringWriting(task.policy);
  const aiOn = state.aiAvailable && !!aiStageKey && task.policy.stages[aiStageKey].modes.length > 0 && task.policy.stages[aiStageKey].maxRequests > 0;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-32 sm:px-6 lg:pb-28">
      {offline && (
        <Notice tone="warn" className="mb-3">
          인터넷 연결이 불안정해요. 쓰고 있는 글은 이 기기에 저장되어 있어요.
        </Notice>
      )}
      {task.isDemo && (
        <Notice tone="demo" className="mb-3">
          체험용 가상 평가예요. 실제 성적과 관계없어요.
        </Notice>
      )}

      {/* 과제 */}
      <section className="border border-line bg-surface">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <h1 className="min-w-0 text-[17px] leading-snug font-bold sm:text-[19px]">{task.title}</h1>
          <button
            type="button"
            className="inline-flex min-h-11 shrink-0 items-center px-1 text-sm font-semibold text-teal lg:hidden"
            aria-expanded={promptOpen}
            aria-controls="wt-prompt"
            onClick={() => setPromptOpen((v) => !v)}
          >
            {promptOpen ? "과제 접기" : "과제 보기"}
          </button>
        </div>
        <div id="wt-prompt" className={cx("border-t border-line px-4 py-3", promptOpen ? "block" : "hidden lg:block")}>
          <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">{task.prompt}</p>
          <p className="mt-2 text-[13px] text-ink-3">
            {task.minWords}–{task.maxWords}단어 · {task.timeLimitMin}분
          </p>
        </div>
      </section>

      {/* 상태 줄 */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <WordMeter words={words} min={task.minWords} max={task.maxWords} show={stage !== 1} />
        <Timer openedAt={task.openedAt} limitMin={task.timeLimitMin} serverNow={state.serverNow} />
        <SaveIndicator status={rec.status} lastSavedAt={rec.lastSavedAt} errorMsg={rec.errorMsg} />
      </div>

      <Stepper stage={stage} currentStage={task.currentStage} />

      {closed && (
        <Notice tone="info" className="mt-4" title="선생님이 평가를 마감했어요">
          마지막으로 저장된 글이 선생님께 전달돼요. 더 이상 고칠 수 없어요.
        </Notice>
      )}

      <div className={cx("mt-4 grid gap-6", taskAi ? "lg:grid-cols-[minmax(0,1fr)_360px]" : "mx-auto max-w-3xl")}>
        <div className="min-w-0 space-y-4">
          <p className="text-[15px] text-ink-2">
            <b className="text-ink">
              {stage}. {STAGE_LABEL[stage]}
            </b>{" "}
            — {STAGE_HELP[stage]}
          </p>

          {stage === 2 && texts.plan.trim() && <Fold title="내 구상 메모" text={texts.plan} />}
          {stage >= 3 && texts.draft.trim() && <Fold title="내 초안" text={texts.draft} />}

          {rec.pasteNotice && (
            <div role="status" className="flex items-start justify-between gap-3 border-l-4 border-partial bg-partial-soft px-3 py-2 text-sm text-partial-ink">
              <span>이 평가에서는 붙여넣기를 쓰지 않아요. 직접 써 주세요.</span>
              <button className="shrink-0 font-semibold underline underline-offset-2" onClick={rec.dismissPasteNotice}>
                닫기
              </button>
            </div>
          )}
          <WritingArea
            id={`wt-${field}`}
            label={stage === 1 ? "구상 메모" : stage === 2 ? "초안 (영어)" : stage === 3 ? "고쳐 쓴 글 (영어)" : "최종 글 (영어) — 마지막으로 고칠 수 있어요"}
            value={texts[field]}
            onChange={setField(field)}
            placeholder={stage === 1 ? "무엇을 쓸지 메모해 보세요. 한국어로 적어도 돼요." : stage === 2 ? "Start writing here. 완벽하지 않아도 돼요." : ""}
            readOnly={closed}
            guard={rec.guardProps}
            small={stage === 1 || stage === 4}
          />

          {stage >= 3 && locate && locate.items.length > 0 && <LocateMirror text={texts.final} reply={locate} />}

          {stage === 4 && !closed && (
            <CheckStage
              state={state}
              texts={texts}
              reflection={reflection}
              setReflection={setReflection}
              token={session.token}
              flush={() => rec.flush()}
              onSubmitted={() => {
                clearLocalTexts(task.id, session.studentId);
                refresh();
              }}
            />
          )}
        </div>

        {/* AI 도우미: 넓은 화면에선 오른쪽, 휴대폰에선 아래에서 올라오는 시트 */}
        {stage < 4 && !closed && taskAi && (
          <>
            {sheetOpen && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={() => setSheetOpen(false)} aria-hidden />}
            <aside
              aria-label="AI 도우미"
              className={cx(
                "border border-line bg-surface",
                sheetOpen ? "fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto border-x-0 shadow-2xl" : "hidden",
                "lg:static lg:z-auto lg:block lg:max-h-none lg:self-start lg:border-x lg:shadow-none",
                "lg:sticky lg:top-4",
              )}
            >
              <CoachPanel
                state={state}
                stage={stage}
                token={session.token}
                beforeAsk={() => rec.flush()}
                onReply={(r) => {
                  if (r.reply.mode === "locate") setLocate(r.reply);
                  onServer({ aiRemaining: r.aiRemaining });
                  refresh();
                }}
                onClose={() => setSheetOpen(false)}
              />
            </aside>
          </>
        )}
      </div>

      {/* 아래 고정 행동 막대 */}
      {!closed && stage < 4 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5 sm:px-6">
            {taskAi && (
              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                className="inline-flex min-h-12 items-center gap-1.5 border border-ink/25 px-3 text-[15px] font-semibold lg:hidden"
                aria-expanded={sheetOpen}
              >
                AI 도우미
                {aiOn && aiStageKey && <span className="text-[13px] font-normal text-ink-3">{state.aiRemaining[aiStageKey]}번</span>}
              </button>
            )}
            <p className="hidden min-w-0 flex-1 text-sm text-ink-3 sm:block">
              {canNext
                ? nextBlockedByEmpty
                  ? "초안을 조금이라도 써야 다음 단계로 갈 수 있어요."
                  : `준비가 되면 '${STAGE_LABEL[(stage + 1) as Stage]}' 단계로 넘어가요.`
                : "다음 단계는 선생님이 열면 진행할 수 있어요."}
            </p>
            <Button size="lg" className="ml-auto min-h-12" disabled={!canNext || nextBlockedByEmpty} loading={moving} onClick={() => void goNext()}>
              다음 단계로
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}

// ---------- 작은 부품들 ----------

function WritingArea({
  id,
  label,
  value,
  onChange,
  placeholder,
  readOnly,
  guard,
  small,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  guard: ReturnType<typeof useTrailRecorder>["guardProps"];
  small?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        readOnly={readOnly}
        maxLength={MAX_TEXT_CHARS}
        {...guard}
        className={cx(
          "block w-full resize-y rounded-sm border border-line-2 bg-surface p-3.5 text-[17px] leading-[1.7] text-ink placeholder:text-ink-3/70 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none",
          small ? "min-h-[34dvh] lg:min-h-[280px]" : "min-h-[50dvh] lg:min-h-[440px]",
          readOnly && "bg-canvas",
        )}
      />
    </div>
  );
}

function Fold({ title, text }: { title: string; text: string }) {
  return (
    <details className="border border-line bg-canvas">
      <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-semibold text-ink-2">{title} 보기</summary>
      <p className="border-t border-line px-3 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-ink-2">{text}</p>
    </details>
  );
}

function WordMeter({ words, min, max, show }: { words: number; min: number; max: number; show: boolean }) {
  if (!show) return null;
  const tone = words < min ? "text-ink-2" : words <= max ? "text-understood-ink" : "text-partial-ink";
  return (
    <span className={cx("font-semibold", tone)}>
      {words}단어{" "}
      <span className="font-normal text-ink-3">
        / 목표 {min}–{max}
      </span>
    </span>
  );
}

function Timer({ openedAt, limitMin, serverNow }: { openedAt: string | null; limitMin: number; serverNow: string }) {
  const offset = useMemo(() => Date.parse(serverNow) - Date.now(), [serverNow]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!openedAt || !limitMin) return null;
  const left = Date.parse(openedAt) + limitMin * 60_000 - (now + offset);
  if (left <= 0) return <span className="font-semibold text-partial-ink">정해진 시간이 지났어요. 선생님 안내에 따라 마무리해 주세요.</span>;
  return (
    <span className="text-ink-2">
      남은 시간 <b className="font-semibold text-ink tabular-nums">{fmtClock(left)}</b>
    </span>
  );
}

function SaveIndicator({ status, lastSavedAt, errorMsg }: { status: SaveStatus; lastSavedAt: number | null; errorMsg: string | null }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 5000);
    return () => clearInterval(id);
  }, []);
  let text: string;
  let tone = "text-ink-3";
  if (status === "offline") {
    text = "연결 끊김 – 다시 연결되면 저장돼요";
    tone = "text-partial-ink";
  } else if (status === "error") {
    text = errorMsg ?? "저장하지 못했어요";
    tone = "text-misconception-ink";
  } else if (lastSavedAt) {
    const s = Math.round((Date.now() - lastSavedAt) / 1000);
    text = `저장됨 · ${s < 5 ? "방금" : s < 60 ? `${Math.floor(s / 5) * 5}초 전` : `${Math.floor(s / 60)}분 전`}`;
  } else if (status === "saving") text = "저장 중…";
  else text = "쓰기 시작하면 자동으로 저장돼요";
  return (
    <span className={cx("ml-auto text-[13px]", tone)} aria-live="polite" data-testid="save-status">
      {text}
    </span>
  );
}

function Stepper({ stage, currentStage }: { stage: Stage; currentStage: Stage }) {
  return (
    <div className="mt-3">
      <ol className="grid grid-cols-4 gap-1" aria-label="쓰기 단계">
        {STAGES.map((s) => {
          const state = s < stage ? "done" : s === stage ? "now" : s <= currentStage ? "open" : "locked";
          return (
            <li key={s} aria-current={state === "now" ? "step" : undefined}>
              <div className={cx("h-1.5", state === "done" ? "bg-teal" : state === "now" ? "bg-brand" : state === "open" ? "bg-teal-band" : "bg-line")} />
              <p
                className={cx(
                  "mt-1.5 text-[12px] leading-tight sm:text-[13px]",
                  state === "now" ? "font-bold text-ink" : state === "locked" ? "text-ink-3" : "text-ink-2",
                )}
              >
                <span className="tabular-nums">{s}</span> {STAGE_LABEL[s]}
                {state === "locked" && (
                  <svg viewBox="0 0 16 16" className="ml-0.5 inline size-3 align-[-1px]" aria-label="잠김">
                    <rect x="3.5" y="7" width="9" height="6.5" rx="1" fill="currentColor" />
                    <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.6" fill="none" />
                  </svg>
                )}
              </p>
            </li>
          );
        })}
      </ol>
      {stage === currentStage && stage < 4 && <p className="mt-1.5 text-[13px] text-ink-3">다음 단계는 선생님이 열면 진행할 수 있어요.</p>}
    </div>
  );
}

/** 문제 위치 피드백을 지금 글 위에 표시. 학생이 고치면 표시가 사라진다. */
function LocateMirror({ text, reply }: { text: string; reply: LocateReply }) {
  const lower = text.toLowerCase();
  const still = reply.items.filter((it) => lower.includes(it.quote.trim().toLowerCase())).length;
  return (
    <section className="border border-line bg-surface" aria-labelledby="wt-mirror">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-3 py-2">
        <h2 id="wt-mirror" className="text-sm font-bold">
          다시 볼 곳 (AI 도우미)
        </h2>
        <span className="text-[13px] text-ink-3">
          {reply.items.length}곳 중 {reply.items.length - still}곳을 바꿨어요
        </span>
      </div>
      <p className="px-3 py-2.5 text-[15px] leading-relaxed text-ink-2">
        <Highlighted text={text} quotes={reply.items.map((i) => i.quote)} />
      </p>
    </section>
  );
}

function CheckStage({
  state,
  texts,
  reflection,
  setReflection,
  token,
  flush,
  onSubmitted,
}: {
  state: StudentState;
  texts: Texts;
  reflection: string;
  setReflection: (v: string) => void;
  token: string;
  flush: () => Promise<boolean>;
  onSubmitted: () => void;
}) {
  const t = state.task;
  const words = countWords(texts.final);
  const inRange = words >= t.minWords && words <= t.maxWords;
  const [checks, setChecks] = useState({
    words: false,
    task: false,
    reread: false,
  });
  const usedAi = state.aiLog.length > 0;
  const aiAllowed = allowsAiDuringWriting(t.policy);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const unchecked = Object.values(checks).filter((v) => !v).length;

  const items: { k: keyof typeof checks; label: string; note?: string }[] = [
    {
      k: "words",
      label: `단어 수가 ${t.minWords}–${t.maxWords} 사이예요`,
      note: `지금 ${words}단어${inRange ? "" : " — 범위 밖이에요"}`,
    },
    {
      k: "task",
      label: "과제에서 요구한 내용을 모두 담았어요",
      note: "위의 과제를 다시 읽어 보세요",
    },
    { k: "reread", label: "처음부터 끝까지 다시 읽었어요" },
  ];

  const tryOpen = useCallback(() => {
    setErr(null);
    if (usedAi && !reflection.trim()) return setErr("AI 도움을 받았다면 한 줄 성찰을 적어 주세요.");
    if (!texts.final.trim()) return setErr("최종 글이 비어 있어요.");
    setOpen(true);
  }, [usedAi, reflection, texts.final]);

  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      const ok = await flush();
      if (!ok) throw new ApiError("글을 저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.", 0, "network");
      await sendSubmit(token, reflection.trim());
      setOpen(false);
      onSubmitted();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "제출하지 못했어요. 다시 시도해 주세요.");
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 pt-2">
      <section aria-labelledby="wt-check">
        <h2 id="wt-check" className="font-bold">
          체크리스트
        </h2>
        <ul className="mt-2 divide-y divide-line border border-line bg-surface">
          {items.map((it) => (
            <li key={it.k}>
              <label className="flex min-h-12 cursor-pointer items-start gap-3 px-3 py-3">
                <input
                  type="checkbox"
                  className="mt-0.5 size-5 shrink-0 accent-[var(--color-brand)]"
                  checked={checks[it.k]}
                  onChange={(e) => setChecks((c) => ({ ...c, [it.k]: e.target.checked }))}
                />
                <span className="text-[15px]">
                  {it.label}
                  {it.note && <span className={cx("block text-[13px]", it.k === "words" && !inRange ? "text-partial-ink" : "text-ink-3")}>{it.note}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      {(aiAllowed || usedAi) && (
        <section aria-labelledby="wt-ailog">
          <h2 id="wt-ailog" className="font-bold">
            AI 활용 내역 <span className="text-sm font-normal text-ink-3">(자동으로 기록됨)</span>
          </h2>
          <p className="mt-1 mb-2 text-[13px] text-ink-3">AI 도우미에게 묻고 받은 내용이에요. 제출하면 이 내역이 글과 함께 선생님께 전달돼요.</p>
          <AiLogList log={state.aiLog} />
        </section>
      )}

      <section>
        <label htmlFor="wt-reflection" className="font-bold">
          한 줄 성찰{" "}
          {usedAi ? <span className="text-sm font-normal text-misconception-ink">(필수)</span> : <span className="text-sm font-normal text-ink-3">(선택)</span>}
        </label>
        <p className="mt-1 mb-2 text-[13px] text-ink-3">
          {aiAllowed ? "AI 도움을 받아 내가 바꾼 것 / 스스로 판단한 것" : "고쳐 쓰면서 내가 바꾼 것, 더 해 보고 싶은 것"}
        </p>
        <input
          id="wt-reflection"
          value={reflection}
          maxLength={300}
          onChange={(e) => setReflection(e.target.value)}
          placeholder={usedAi ? "예: 시제 힌트를 보고 went로 고쳤고, 단어는 내가 골랐다" : "예: 둘째 문단 순서를 내가 바꿨다"}
          className="h-12 w-full rounded-sm border border-line-2 bg-surface px-3 text-[15px] focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
        />
      </section>

      {err && <Notice tone="error">{err}</Notice>}

      <Button size="lg" className="min-h-12 w-full" onClick={tryOpen}>
        제출하기
      </Button>

      <Modal open={open} onClose={() => setOpen(false)} title="이대로 제출할까요?">
        <p className="text-[15px] text-ink-2">
          제출하면 더 고칠 수 없어요. 글({words}단어)
          {aiAllowed || usedAi ? `과 AI 활용 내역 ${state.aiLog.length}건이` : "과 쓰는 과정 기록이"} 선생님께 전달돼요.
        </p>
        {unchecked > 0 && (
          <Notice tone="warn" className="mt-3">
            체크리스트에 아직 확인하지 않은 항목이 {unchecked}개 있어요.
          </Notice>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" size="lg" onClick={() => setOpen(false)}>
            더 고칠래요
          </Button>
          <Button size="lg" loading={busy} onClick={submit}>
            제출하기
          </Button>
        </div>
      </Modal>
    </div>
  );
}
