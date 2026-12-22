"use client";
import { useState } from "react";
import { Button, Notice } from "@/components/ui";
import { ApiError } from "@/lib/client/api";
import { sendConsent } from "@/lib/write/clientStudent";
import { allowsAiDuringWriting, SNAPSHOT_INTERVAL_MS } from "@/lib/write/policy";
import type { StudentState } from "@/lib/write/types";
import { PolicyTable } from "./PolicyTable";

/** 시작 전 기록 안내와 동의. 무엇을 남기고 무엇을 남기지 않는지 정직하게 알린다. */
export function Consent({ state, token, onDone }: { state: StudentState; token: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sec = Math.round(SNAPSHOT_INTERVAL_MS / 1000);
  const aiAllowed = allowsAiDuringWriting(state.task.policy);

  async function agree() {
    setBusy(true);
    setErr(null);
    try {
      await sendConsent(token);
      onDone();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "저장하지 못했어요. 다시 눌러 주세요.");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-6 pb-28 sm:pt-10">
      <p className="text-sm font-semibold text-ink-3">{state.task.title}</p>
      <h1 className="mt-1 border-b-2 border-ink pb-3 text-[24px] leading-tight font-bold tracking-tight sm:text-[28px]">시작하기 전에 읽어 주세요</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
        이 평가는 너를 의심하려는 게 아니라, <b className="text-ink">네가 직접 쓴 과정을 보여 주기 위해</b> 쓰는 과정을 기록해요. 다 쓴 글만 보면 누가 썼는지
        알기 어렵지만, 고치고 다시 쓴 흔적은 네가 썼다는 가장 좋은 증거가 돼요.
      </p>

      {state.task.isDemo && (
        <Notice tone="demo" className="mt-4">
          체험용 가상 평가예요. 여기서 쓴 글은 실제 성적과 관계없어요.
        </Notice>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <section className="border-l-4 border-teal bg-canvas p-4" aria-labelledby="c-rec">
          <h2 id="c-rec" className="font-bold">
            기록하는 것
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-2">
            <li>글이 바뀌는 과정 ({sec}초마다 그때의 글)</li>
            <li>붙여넣기 시도와 그 길이</li>
            <li>다른 화면으로 나간 시간 (2초 이상)</li>
            {aiAllowed && <li>AI 도우미에게 묻고 받은 내용</li>}
          </ul>
        </section>
        <section className="border-l-4 border-line-2 bg-canvas p-4" aria-labelledby="c-not">
          <h2 id="c-not" className="font-bold">
            기록하지 않는 것
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-2">
            <li>카메라, 마이크</li>
            <li>다른 앱이나 다른 사이트의 내용</li>
            <li>키 하나하나의 입력</li>
          </ul>
        </section>
      </div>

      <section className="mt-6" aria-labelledby="c-who">
        <h2 id="c-who" className="font-bold">
          누가 보나요?
        </h2>
        <p className="mt-1 text-[15px] leading-relaxed text-ink-2">
          담당 선생님만 봐요. 친구들은 네 글도 기록도 볼 수 없어요. 이 기록은 점수를 자동으로 매기거나 AI를 썼다고 판정하는 데 쓰이지 않아요. 궁금한 점이 있으면
          선생님이 직접 물어볼 수 있어요.
        </p>
      </section>

      <section className="mt-6" aria-labelledby="c-rule">
        <h2 id="c-rule" className="font-bold">
          {aiAllowed ? "이번 평가의 AI 도우미 규칙" : "이번 평가는 AI 없이 써요"}
        </h2>
        {aiAllowed ? (
          <>
            <p className="mt-1 mb-3 text-[15px] text-ink-2">선생님이 단계마다 정했어요. 받은 도움은 자동으로 기록되어 &lsquo;AI 활용 내역&rsquo;이 돼요.</p>
            {state.aiAvailable ? (
              <PolicyTable policy={state.task.policy} />
            ) : (
              <p className="border border-line px-4 py-3 text-sm text-ink-2">이 평가에서는 AI 도우미가 연결되어 있지 않아요.</p>
            )}
          </>
        ) : (
          <p className="mt-1 text-[15px] leading-relaxed text-ink-2">
            쓰는 동안에는 AI 도우미가 없어요. 아는 영어로, 틀려도 괜찮으니 끝까지 써 보세요. 제출하면 선생님이 글을 읽고{" "}
            <b className="text-ink">잘한 점과 다시 볼 곳</b>을 보내 줄 수 있어요.
          </p>
        )}
      </section>

      <section className="mt-6" aria-labelledby="c-paste">
        <h2 id="c-paste" className="font-bold">
          붙여넣기
        </h2>
        <p className="mt-1 text-[15px] leading-relaxed text-ink-2">
          {state.task.policy.paste === "block"
            ? "이 평가에서는 붙여넣기를 쓰지 않아요. 직접 써 주세요. 붙여넣기를 하려고 하면 막히고, 시도했다는 것만 기록돼요."
            : "붙여넣기를 할 수 있어요. 다만 붙여 넣은 길이가 기록돼요."}{" "}
          맞춤법 자동 고침도 꺼 두었어요. 틀려도 괜찮아요. 스스로 고치는 과정이 중요해요.
        </p>
      </section>

      {err && (
        <Notice tone="error" className="mt-6">
          {err}
        </Notice>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <p className="hidden text-sm text-ink-3 sm:block">읽었다면 눌러 주세요.</p>
          <Button size="lg" className="w-full sm:w-auto" loading={busy} onClick={agree}>
            알겠어요, 시작할게요
          </Button>
        </div>
      </div>
    </main>
  );
}
