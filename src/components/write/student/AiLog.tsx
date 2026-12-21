import { fmtClock } from "@/lib/write/clientStudent";
import { FEEDBACK_TYPE_LABEL, MODE_LABEL, STAGE_LABEL } from "@/lib/write/policy";
import type { CoachReply, Source, StudentState } from "@/lib/write/types";

export function SourceTag({ source }: { source: Source }) {
  if (source !== "mock" && source !== "precomputed") return null;
  return <span className="inline-flex items-center bg-line px-1.5 py-0.5 text-[11px] font-semibold text-ink-2">체험용 예시 응답 (AI 아님)</span>;
}

/** 받은 도움을 짧게 요약해 보여 준다 (내역용, 읽기 전용) */
export function ReplySummary({ reply }: { reply: CoachReply }) {
  if (reply.mode === "ask")
    return (
      <ul className="list-disc space-y-0.5 pl-5">
        {reply.questions.map((q, i) => (
          <li key={i}>{q}</li>
        ))}
      </ul>
    );
  if (reply.mode === "words")
    return (
      <ul className="space-y-0.5">
        {reply.items.map((w, i) => (
          <li key={i}>
            <b className="text-ink">{w.word}</b> <span className="text-ink-3">({w.pos})</span> {w.meaning}
          </li>
        ))}
      </ul>
    );
  return (
    <ul className="space-y-1">
      {reply.items.map((it, i) => (
        <li key={i}>
          <span className="font-semibold text-ink">[{FEEDBACK_TYPE_LABEL[it.type]}]</span> &ldquo;{it.quote}&rdquo; — {it.hint}
        </li>
      ))}
      {reply.strength && <li className="text-understood-ink">잘한 점: {reply.strength}</li>}
    </ul>
  );
}

/** AI 활용 내역 (자기 것만). 정책이 요구하는 '출처·사용 과정'을 자동으로 정리한 것 */
export function AiLogList({ log }: { log: StudentState["aiLog"] }) {
  if (log.length === 0) return <p className="text-sm text-ink-3">AI 도우미를 쓰지 않았어요.</p>;
  return (
    <ol className="space-y-3">
      {log.map((e, i) => (
        <li key={i} className="border border-line bg-surface p-3 text-sm leading-relaxed text-ink-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
            <span className="font-bold text-ink">
              {i + 1}. {STAGE_LABEL[e.stage]} · {MODE_LABEL[e.exchange.mode]}
            </span>
            <span className="text-ink-3">시작 후 {fmtClock(e.tMs)}</span>
            <SourceTag source={e.exchange.source} />
          </div>
          {e.exchange.request && (
            <p className="mt-1.5">
              <span className="text-ink-3">내가 물은 것: </span>
              {e.exchange.request}
            </p>
          )}
          <div className="mt-1.5">
            <p className="text-ink-3">받은 도움:</p>
            <ReplySummary reply={e.exchange.reply} />
          </div>
        </li>
      ))}
    </ol>
  );
}
