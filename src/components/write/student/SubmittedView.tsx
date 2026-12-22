import { Card } from "@/components/ui";
import { countWords } from "@/lib/write/clientStudent";
import { allowsAiDuringWriting, FEEDBACK_TYPE_LABEL } from "@/lib/write/policy";
import type { StudentState } from "@/lib/write/types";
import { AiLogList, SourceTag } from "./AiLog";

const minutes = (ms: number) => Math.max(1, Math.round(ms / 60_000));

/** 제출 후: 자기 글·자기 쓰기 과정·선생님이 보낸 피드백만 읽기 전용으로 (점수·다른 학생과 비교 없음) */
export function SubmittedView({ state }: { state: StudentState }) {
  const fb = state.feedback;
  const p = state.myProcess;
  const aiAllowed = allowsAiDuringWriting(state.task.policy);
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:py-10">
      <p className="text-sm font-semibold text-ink-3">{state.task.title}</p>
      <div className="mt-2 flex items-center gap-2 border-b-2 border-ink pb-3 text-understood-ink">
        <svg viewBox="0 0 20 20" className="size-6" aria-hidden>
          <circle cx="10" cy="10" r="9" fill="currentColor" opacity=".15" />
          <path d="M6 10.5l2.7 2.7L14.5 7" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
        <h1 className="text-[24px] font-bold text-ink">제출했어요</h1>
      </div>
      <p className="mt-3 text-[15px] text-ink-2">수고했어요. 선생님이 글과 쓰는 과정을 함께 읽어요. 궁금한 점이 있으면 선생님이 직접 물어볼 수도 있어요.</p>

      <section className="mt-6" data-testid="my-feedback">
        <h2 className="font-bold">선생님 피드백</h2>
        {fb ? (
          <div className="mt-2 border border-line bg-surface p-4 text-[15px] leading-relaxed">
            {fb.strength && <p className="border-l-4 border-teal bg-canvas px-3 py-2 text-understood-ink">잘한 점: {fb.strength}</p>}
            {fb.items.length > 0 && (
              <>
                <p className="mt-3 text-sm font-semibold text-ink-2">다시 볼 곳 (고친 문장은 없어요. 다음 글에서 스스로 고쳐 보세요)</p>
                <ul className="mt-1.5 space-y-2">
                  {fb.items.map((it, i) => (
                    <li key={i} className="border-l-2 border-line-2 pl-3">
                      <span className="mr-1 text-xs font-semibold text-ink-3">[{FEEDBACK_TYPE_LABEL[it.type]}]</span>
                      &ldquo;{it.quote}&rdquo;
                      <span className="block text-ink-2">{it.hint}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="mt-3 flex items-center gap-2 text-xs text-ink-3">
              선생님이 확인하고 보낸 피드백이에요. 점수와는 관계없어요. <SourceTag source={fb.source} />
            </p>
          </div>
        ) : (
          <p className="mt-2 text-sm text-ink-3">선생님이 글을 읽고 피드백을 보내면 여기에 나타나요. 이 화면을 다시 열면 확인할 수 있어요.</p>
        )}
      </section>

      {p && (
        <section className="mt-6" data-testid="my-process">
          <h2 className="font-bold">나의 쓰기 과정</h2>
          <p className="mt-1 text-[13px] text-ink-3">내가 직접 쓰고 고친 기록이에요. 이 기록은 내 글이 내 것임을 보여 주는 근거가 돼요.</p>
          <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ["입력한 시간", `약 ${minutes(p.writingMs)}분`],
                ["초안 → 최종", `${p.draftWords} → ${p.finalWords}단어`],
                ["고친 문장", `${p.revisedSentences}개`],
                ["지운 글자", `${p.deletedChars}자`],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="border border-line bg-surface px-3 py-2">
                <dt className="text-xs text-ink-3">{k}</dt>
                <dd className="mt-0.5 font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className="mt-6">
        <h2 className="flex items-baseline justify-between font-bold">
          내가 제출한 글 <span className="text-sm font-normal text-ink-3">{countWords(state.finalText)}단어</span>
        </h2>
        <Card className="mt-2 p-4">
          <p className="text-[16px] leading-relaxed whitespace-pre-wrap">{state.finalText || "(빈 글)"}</p>
        </Card>
      </section>

      {state.reflection && (
        <section className="mt-6">
          <h2 className="font-bold">한 줄 성찰</h2>
          <p className="mt-2 border-l-4 border-teal bg-canvas px-4 py-3 text-[15px] text-ink-2">{state.reflection}</p>
        </section>
      )}

      {(aiAllowed || state.aiLog.length > 0) && (
        <section className="mt-6">
          <h2 className="font-bold">내 AI 활용 내역</h2>
          <div className="mt-2">
            <AiLogList log={state.aiLog} />
          </div>
        </section>
      )}
    </main>
  );
}
