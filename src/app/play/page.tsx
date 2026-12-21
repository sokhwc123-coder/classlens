"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, cx, Logo, Notice, Spinner } from "@/components/ui";
import { api, ApiError, draftKey, getStudentSession, setStudentSession, type StudentSession } from "@/lib/client/api";
import { usePolling } from "@/lib/client/usePolling";
import { CONFIDENCE_LABEL, type Confidence, type StudentState } from "@/lib/types";

export default function PlayPage() {
  const router = useRouter();
  const [session, setSession] = useState<StudentSession | null | undefined>(undefined);

  useEffect(() => {
    const s = getStudentSession();
    if (!s) router.replace("/join");
    setSession(s);
  }, [router]);

  if (!session) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <Spinner className="size-6 text-brand" />
      </main>
    );
  }
  return <Play session={session} onLeave={() => { setStudentSession(null); router.replace("/join"); }} />;
}

function Play({ session, onLeave }: { session: StudentSession; onLeave: () => void }) {
  const fetcher = useCallback((signal: AbortSignal) => api<StudentState>("/api/student/state", { participantToken: session.token, signal }), [session.token]);
  const { data, error, refresh } = usePolling(fetcher, 3000);
  const expired = error instanceof ApiError && (error.status === 401 || error.code === "lesson_gone");
  const offline = error instanceof ApiError && error.code === "network";

  return (
    <>
    <header className="bg-night text-white">
      <div className="mx-auto flex h-12 max-w-xl items-center justify-between px-4">
        <Logo light className="text-[15px]" />
        <div className="flex items-center gap-3 text-[13px]">
          <span className="font-semibold">{session.nickname}</span>
          <button onClick={onLeave} className="text-white/75 underline underline-offset-2 hover:text-white">
            나가기
          </button>
        </div>
      </div>
    </header>
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pt-5 pb-10">

      {offline && (
        <Notice tone="warn" className="mb-4">
          인터넷 연결이 불안정해요. 작성 중인 답변은 이 기기에 저장되어 있어요.
        </Notice>
      )}

      {expired ? (
        <Card className="p-6 text-center">
          <p className="font-bold">수업 참여 정보가 만료되었어요</p>
          <p className="mt-1 text-sm text-ink-2">수업이 끝났거나 삭제되었을 수 있어요. 참여 코드를 다시 입력해 주세요.</p>
          <Button className="mt-5" onClick={onLeave}>
            다시 참여하기
          </Button>
        </Card>
      ) : !data ? (
        <div className="flex flex-1 items-center justify-center">
          <Spinner className="size-6 text-brand" />
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm font-semibold text-ink-3">{data.lessonTitle}</p>
          {!data.activeCheck ? (
            <Waiting text="선생님이 질문을 보내면 여기에 바로 나타나요." />
          ) : (
            <CheckView key={data.activeCheck.id} state={data} session={session} onSubmitted={refresh} />
          )}
        </>
      )}
    </main>
    </>
  );
}

function Waiting({ text }: { text: string }) {
  return (
    <Card className="flex flex-col items-center px-6 py-12 text-center">
      <span className="relative mb-4 flex size-3">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand/60" />
        <span className="relative inline-flex size-3 rounded-full bg-brand" />
      </span>
      <p className="font-semibold">{text}</p>
      <p className="mt-1 text-sm text-ink-3">이 화면을 그대로 두세요.</p>
    </Card>
  );
}

function CheckView({ state, session, onSubmitted }: { state: StudentState; session: StudentSession; onSubmitted: () => void }) {
  const check = state.activeCheck!;
  const mine = state.myResponse;
  const [editing, setEditing] = useState(!mine);
  const [text, setText] = useState("");
  const [confidence, setConfidence] = useState<Confidence | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [justSent, setJustSent] = useState(false);

  // 임시 저장된 답변 복원 (새로고침·연결 끊김 대비)
  useEffect(() => {
    const saved = localStorage.getItem(draftKey(check.id));
    if (saved) {
      try {
        const d = JSON.parse(saved) as { text: string; confidence: Confidence | null };
        setText(d.text);
        setConfidence(d.confidence);
        return;
      } catch {
        /* ignore */
      }
    }
    if (mine) {
      setText(mine.text);
      setConfidence(mine.confidence);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [check.id]);

  useEffect(() => {
    if (editing && text) localStorage.setItem(draftKey(check.id), JSON.stringify({ text, confidence }));
  }, [text, confidence, editing, check.id]);

  const submit = useCallback(async () => {
    setErr(null);
    if (!text.trim()) return setErr("답변을 입력해 주세요.");
    if (check.askConfidence && !confidence) return setErr("얼마나 확신하는지 골라 주세요.");
    setBusy(true);
    try {
      await api("/api/student/responses", { participantToken: session.token, body: { checkId: check.id, text: text.trim(), confidence } });
      localStorage.removeItem(draftKey(check.id));
      setEditing(false);
      setJustSent(true);
      onSubmitted();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "제출하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }, [text, confidence, check, session.token, onSubmitted]);

  const closed = check.status === "closed";

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <p className="mb-2 text-xs font-bold tracking-wide text-brand">{check.kind === "reassessment" ? "다시 확인하기" : "질문"}</p>
        <p className="text-[17px] leading-relaxed font-medium whitespace-pre-line">{check.prompt}</p>
      </Card>


      {!editing && mine ? (
        <Card className="p-5">
          <div className="flex items-center gap-2 text-understood-ink">
            <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
              <circle cx="10" cy="10" r="9" fill="currentColor" opacity=".15" />
              <path d="M6 10.5l2.7 2.7L14.5 7" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
            </svg>
            <p className="font-bold">{justSent ? "제출했어요!" : "제출한 답변"}</p>
          </div>
          <p className="mt-3 rounded-lg bg-canvas p-3 text-[15px] leading-relaxed whitespace-pre-line">{mine.text}</p>
          {mine.confidence && <p className="mt-2 text-sm text-ink-3">확신도: {CONFIDENCE_LABEL[mine.confidence]}</p>}
          <p className="mt-4 text-sm text-ink-2">{closed ? "답변이 마감되었어요. 선생님의 설명을 들어 보세요." : "선생님의 설명을 기다려 주세요. 마감 전까지는 답변을 고칠 수 있어요."}</p>
          {!closed && (
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => setEditing(true)}>
              답변 고치기
            </Button>
          )}
        </Card>
      ) : closed ? (
        <Notice tone="info">이 질문은 마감되었어요. 다음 질문을 기다려 주세요.</Notice>
      ) : (
        <Card className="p-5">
          <label htmlFor="answer" className="text-sm font-semibold">
            내 생각 쓰기 <span className="font-normal text-ink-3">(한국어·영어 모두 괜찮아요. 맞춤법은 신경 쓰지 않아도 돼요)</span>
          </label>
          <textarea
            id="answer"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={5}
            placeholder="자신의 말로 설명해 보세요."
            className="mt-2 w-full resize-y rounded-lg border border-line-2 p-3 text-base leading-relaxed focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
          />
          <div className="mt-1 flex justify-between gap-2 text-xs text-ink-3"><span>이름·연락처 같은 개인정보는 쓰지 마세요.</span><span>{text.length}/1000</span></div>
          {check.askConfidence && (
            <fieldset className="mt-3">
              <legend className="text-sm font-semibold">얼마나 확신하나요?</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {([3, 2, 1] as Confidence[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={confidence === c}
                    onClick={() => setConfidence(c)}
                    className={cx(
                      "rounded-lg border px-2 py-2.5 text-sm font-semibold transition-colors",
                      confidence === c ? "border-brand bg-brand-soft text-brand-ink" : "border-line-2 text-ink-2 hover:bg-canvas",
                    )}
                  >
                    {CONFIDENCE_LABEL[c]}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-ink-3">점수와 관계없어요. 선생님이 다음 설명을 준비하는 데 참고합니다.</p>
            </fieldset>
          )}
          {err && (
            <Notice tone="error" className="mt-3">
              {err}
            </Notice>
          )}
          <Button size="lg" className="mt-4 w-full" loading={busy} onClick={submit}>
            {mine ? "고친 답변 제출하기" : "제출하기"}
          </Button>
        </Card>
      )}
    </div>
  );
}
