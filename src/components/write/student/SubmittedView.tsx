import { Card } from "@/components/ui";
import { countWords } from "@/lib/write/clientStudent";
import type { StudentState } from "@/lib/write/types";
import { AiLogList } from "./AiLog";

/** 제출 후: 자기 글과 자기 AI 활용 내역만 읽기 전용으로 (점수 없음) */
export function SubmittedView({ state }: { state: StudentState }) {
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

      <section className="mt-6">
        <h2 className="font-bold">내 AI 활용 내역</h2>
        <div className="mt-2">
          <AiLogList log={state.aiLog} />
        </div>
      </section>
    </main>
  );
}
