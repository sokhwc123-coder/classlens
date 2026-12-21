"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, Spinner } from "@/components/ui";
import { ApiError } from "@/lib/client/api";
import { usePolling } from "@/lib/client/usePolling";
import { fetchMe, getWriteSession, setWriteSession, type WriteSession } from "@/lib/write/clientStudent";
import type { StudentState } from "@/lib/write/types";
import { WriteChrome } from "../WriteChrome";
import { Consent } from "./Consent";
import { SubmittedView } from "./SubmittedView";
import { Workspace } from "./Workspace";

export function StudentApp() {
  const router = useRouter();
  const [session, setSession] = useState<WriteSession | null | undefined>(undefined);

  useEffect(() => {
    const s = getWriteSession();
    if (!s) router.replace("/write/join");
    setSession(s);
  }, [router]);

  if (!session) {
    return (
      <main className="flex flex-1 items-center justify-center py-20">
        <Spinner className="size-6 text-brand" />
      </main>
    );
  }
  return (
    <StudentInner
      session={session}
      onLeave={() => {
        setWriteSession(null);
        router.replace("/write/join");
      }}
    />
  );
}

function StudentInner({ session, onLeave }: { session: WriteSession; onLeave: () => void }) {
  const fetcher = useCallback((signal: AbortSignal) => fetchMe(session.token, signal), [session.token]);
  const [fast, setFast] = useState(true);
  const { data, error, refresh, setData } = usePolling(fetcher, fast ? 3_000 : 10_000);
  const waiting = !data || !data.me.consented || data.task.status === "draft";
  useEffect(() => setFast(waiting), [waiting]);

  const expired = error instanceof ApiError && (error.status === 401 || error.status === 404);
  const offline = error instanceof ApiError && error.code === "network";

  /** 저장 응답으로 받은 단계·상태를 화면 상태에 반영 */
  const mergeServer = useCallback(
    (patch: Partial<Pick<StudentState["task"], "currentStage" | "status">> & { aiRemaining?: StudentState["aiRemaining"] }) => {
      setData((prev) => {
        if (!prev) return prev;
        const { aiRemaining, ...taskPatch } = patch;
        return { ...prev, task: { ...prev.task, ...taskPatch }, aiRemaining: aiRemaining ?? prev.aiRemaining };
      });
    },
    [setData],
  );

  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <WriteChrome
        minimal
        right={
          <>
            <span className="truncate font-semibold">{session.nickname}</span>
            <button onClick={onLeave} className="min-h-11 shrink-0 text-white/75 underline underline-offset-2 hover:text-white">
              나가기
            </button>
          </>
        }
      />
      {expired ? (
        <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
          <Card className="p-6 text-center">
            <p className="font-bold">참여 정보가 만료되었어요</p>
            <p className="mt-1 text-sm text-ink-2">평가가 삭제되었거나 다른 기기에서 참여했을 수 있어요. 참여 코드를 다시 입력해 주세요.</p>
            <Button className="mt-5" onClick={onLeave}>
              다시 참여하기
            </Button>
          </Card>
        </main>
      ) : !data ? (
        <main className="flex flex-1 items-center justify-center py-20">
          {error ? <p className="px-6 text-center text-sm text-ink-2">{error.message}</p> : <Spinner className="size-6 text-brand" />}
        </main>
      ) : !data.me.consented ? (
        <Consent state={data} token={session.token} onDone={refresh} />
      ) : data.submittedAt ? (
        <SubmittedView state={data} />
      ) : data.task.status === "draft" ? (
        <Waiting title={data.task.title} />
      ) : (
        <Workspace key={data.task.id} state={data} session={session} offline={offline} onServer={mergeServer} refresh={refresh} />
      )}
    </div>
  );
}

function Waiting({ title }: { title: string }) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
      <p className="mb-3 text-sm font-semibold text-ink-3">{title}</p>
      <Card className="flex flex-col items-center px-6 py-12 text-center">
        <span className="relative mb-4 flex size-3" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand/60" />
          <span className="relative inline-flex size-3 rounded-full bg-brand" />
        </span>
        <p className="font-semibold" role="status">
          선생님이 시작하면 열립니다
        </p>
        <p className="mt-1 text-sm text-ink-3">이 화면을 그대로 두세요. 자동으로 넘어가요.</p>
      </Card>
    </main>
  );
}
