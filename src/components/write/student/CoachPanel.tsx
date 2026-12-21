"use client";
import { useState } from "react";
import { Button, cx, inputCls, Notice } from "@/components/ui";
import { ApiError } from "@/lib/client/api";
import { askCoach, type AiRemaining } from "@/lib/write/clientStudent";
import { FEEDBACK_TYPE_LABEL, MODE_HELP, MODE_LABEL, STAGE_LABEL } from "@/lib/write/policy";
import type { AiMode, CoachReply, LocateReply, Source, Stage, StudentState } from "@/lib/write/types";
import { SourceTag } from "./AiLog";

type Mode = Exclude<AiMode, "off">;

export const COACH_FIXED_LINE = "AI 도우미는 문장을 대신 써 주지 않아요. 받은 도움은 자동으로 기록돼요.";

/**
 * AI 도우미. 지금 단계에서 선생님이 허용한 도움만 보인다.
 * 받은 단어나 문장을 글에 넣는 버튼은 일부러 없다: 학생이 직접 써야 한다.
 */
export function CoachPanel({
  state,
  stage,
  token,
  beforeAsk,
  onReply,
  onClose,
}: {
  state: StudentState;
  stage: Stage;
  token: string;
  /** 요청 전에 최신 글을 서버에 저장 (문제 위치 찾기가 지금 글을 보도록) */
  beforeAsk: () => Promise<boolean>;
  onReply: (r: { reply: CoachReply; source: Source; aiRemaining: AiRemaining }) => void;
  onClose?: () => void;
}) {
  const key = stage === 4 ? null : (String(stage) as "1" | "2" | "3");
  const sp = key ? state.task.policy.stages[key] : null;
  const modes: Mode[] = sp && sp.maxRequests > 0 ? sp.modes : [];
  const remaining = key ? state.aiRemaining[key] : 0;

  const [picked, setPicked] = useState<Mode | null>(null);
  const mode: Mode | null = picked && modes.includes(picked) ? picked : (modes[0] ?? null);
  const [input, setInput] = useState<Record<Mode, string>>({ ask: "", words: "", locate: "" });
  const [last, setLast] = useState<{ stage: Stage; reply: CoachReply; source: Source } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function ask() {
    if (!mode) return;
    const q = input[mode].trim();
    if (mode !== "locate" && !q) return setErr(mode === "ask" ? "무엇이 막혔는지 짧게 적어 주세요." : "찾고 싶은 뜻을 한국어로 적어 주세요.");
    setErr(null);
    setBusy(true);
    try {
      const saved = await beforeAsk();
      if (!saved && mode === "locate") throw new ApiError("글을 먼저 저장해야 해요. 연결을 확인하고 다시 눌러 주세요.", 0, "network");
      const r = await askCoach(token, mode, mode === "locate" ? undefined : q);
      setLast({ stage, reply: r.reply, source: r.source });
      setInput((p) => ({ ...p, [mode]: "" }));
      onReply(r);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "도움을 받지 못했어요. 잠시 뒤 다시 해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  const shown = last && last.stage === stage && last.reply.mode === mode ? last : null;

  return (
    <div className="flex flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <h2 className="font-bold">AI 도우미</h2>
          <p className="text-[13px] text-ink-3">
            {STAGE_LABEL[stage]} 단계{key && modes.length > 0 && state.aiAvailable ? ` · 남은 요청 ${remaining}번` : ""}
          </p>
        </div>
        {onClose && (
          <button onClick={onClose} className="-mr-2 inline-flex size-11 items-center justify-center text-ink-3 hover:bg-canvas lg:hidden" aria-label="AI 도우미 닫기">
            <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      <div className="space-y-4 px-4 py-4">
        <p className="border-l-4 border-line-2 pl-3 text-[13px] leading-relaxed text-ink-2">{COACH_FIXED_LINE}</p>

        {!state.aiAvailable ? (
          <p className="text-sm text-ink-2">이 평가에서는 AI 도우미가 연결되어 있지 않아요.</p>
        ) : modes.length === 0 ? (
          <p className="text-sm text-ink-2">
            {stage === 4 ? "점검 단계에서는 AI 도우미를 쓰지 않아요." : `이 단계는 선생님이 '${MODE_LABEL.off}'으로 정했어요.`} {MODE_HELP.off}
          </p>
        ) : (
          <>
            {modes.length > 1 && (
              <div role="group" aria-label="도움 종류" className="grid grid-cols-2 gap-2">
                {modes.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => {
                      setPicked(m);
                      setErr(null);
                    }}
                    className={cx(
                      "min-h-11 rounded-sm border px-2 text-sm font-semibold",
                      mode === m ? "border-brand bg-brand-soft text-brand-ink" : "border-line-2 text-ink-2 hover:bg-canvas",
                    )}
                  >
                    {MODE_LABEL[m]}
                  </button>
                ))}
              </div>
            )}
            {mode && (
              <div>
                <p className="text-[13px] leading-relaxed text-ink-3">{MODE_HELP[mode]}</p>
                {remaining <= 0 ? (
                  <Notice tone="info" className="mt-3">
                    이 단계의 AI 요청을 모두 썼어요. 이제 스스로 판단해 볼 차례예요.
                  </Notice>
                ) : mode === "locate" ? (
                  <Button className="mt-3 min-h-11 w-full" loading={busy} onClick={ask}>
                    내 글에서 다시 볼 곳 찾기
                  </Button>
                ) : (
                  <form
                    className="mt-3 space-y-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void ask();
                    }}
                  >
                    <label htmlFor={`coach-${mode}`} className="block text-sm font-semibold">
                      {mode === "ask" ? "무엇이 막혔나요?" : "찾고 싶은 뜻 (한국어)"}
                    </label>
                    <input
                      id={`coach-${mode}`}
                      value={input[mode]}
                      maxLength={200}
                      autoComplete="off"
                      onChange={(e) => setInput((p) => ({ ...p, [mode]: e.target.value }))}
                      placeholder={mode === "ask" ? "예: 두 번째 이유가 생각나지 않아요" : "예: 불편한, 개선하다"}
                      className={cx(inputCls, "h-11")}
                    />
                    <Button type="submit" className="min-h-11 w-full" loading={busy}>
                      {mode === "ask" ? "생각할 질문 받기" : "단어 후보 찾기"}
                    </Button>
                  </form>
                )}
              </div>
            )}
            {err && <Notice tone="error">{err}</Notice>}
            {shown && <ReplyView reply={shown.reply} source={shown.source} />}
          </>
        )}
      </div>
    </div>
  );
}

function ReplyView({ reply, source }: { reply: CoachReply; source: Source }) {
  return (
    <section aria-live="polite" className="border-t border-line pt-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold">받은 도움</h3>
        <SourceTag source={source} />
      </div>
      {reply.mode === "ask" && (
        <ol className="space-y-2">
          {reply.questions.map((q, i) => (
            <li key={i} className="border-l-4 border-teal bg-canvas px-3 py-2 text-[15px] leading-relaxed">
              {q}
            </li>
          ))}
        </ol>
      )}
      {reply.mode === "words" && (
        <>
          <ul className="space-y-2 select-none">
            {reply.items.map((w, i) => (
              <li key={i} className="border border-line p-3">
                <p>
                  <span className="text-[17px] font-bold">{w.word}</span> <span className="text-[13px] text-ink-3">{w.pos}</span>
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-ink-2">{w.meaning}</p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[13px] text-ink-3">마음에 드는 단어가 있으면 직접 써 보세요.</p>
        </>
      )}
      {reply.mode === "locate" && <LocateList reply={reply} />}
    </section>
  );
}

function LocateList({ reply }: { reply: LocateReply }) {
  return (
    <>
      {reply.items.length === 0 ? (
        <p className="text-sm text-ink-2">다시 볼 곳을 찾지 못했어요.</p>
      ) : (
        <ol className="space-y-2">
          {reply.items.map((it, i) => (
            <li key={i} className="border border-line p-3 text-sm leading-relaxed">
              <p className="text-[12px] font-bold text-partial-ink">
                {i + 1}. {FEEDBACK_TYPE_LABEL[it.type]}
              </p>
              <p className="mt-1">
                <mark className="evidence">{it.quote}</mark>
              </p>
              <p className="mt-1 text-ink-2">{it.hint}</p>
            </li>
          ))}
        </ol>
      )}
      {reply.strength && (
        <p className="mt-3 border-l-4 border-understood bg-understood-soft px-3 py-2 text-sm text-understood-ink">
          <b>잘한 점</b> {reply.strength}
        </p>
      )}
      {reply.items.length > 0 && <p className="mt-2 text-[13px] text-ink-3">글 아래 &lsquo;다시 볼 곳&rsquo;에도 표시돼요. 어떻게 고칠지는 스스로 정해요.</p>}
    </>
  );
}
