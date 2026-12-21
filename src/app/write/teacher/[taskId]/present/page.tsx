"use client";
import QRCode from "qrcode";
import { use, useCallback, useEffect, useState } from "react";
import { remainingMs, useServerNow } from "@/components/write/teacher/TaskDashboard";
import { usePolling } from "@/lib/client/usePolling";
import { fmtCode, getTaskKey, joinUrl, mmss, policyLines, tapi } from "@/lib/write/clientTeacher";
import { STAGE_HELP, STAGE_LABEL } from "@/lib/write/policy";
import type { TeacherTaskState } from "@/lib/write/types";

/** 프로젝터 화면: 참여 코드·QR·남은 시간·현재 단계·AI 규칙만. 학생 개인 정보는 보여 주지 않는다. */
export default function WritePresent({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = use(params);
  const [key, setKey] = useState<string | null | undefined>(undefined);
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    setKey(getTaskKey(taskId));
  }, [taskId]);
  const fetcher = useCallback((signal: AbortSignal) => tapi<TeacherTaskState>(`/tasks/${taskId}`, key ?? "", { signal }), [taskId, key]);
  const { data } = usePolling(fetcher, 5000, Boolean(key));
  const nowMs = useServerNow(data?.serverNow);
  const code = data?.task.joinCode;

  useEffect(() => {
    if (!code) return;
    QRCode.toDataURL(joinUrl(code), { width: 800, margin: 1, color: { dark: "#16202e", light: "#ffffff" } })
      .then(setQr)
      .catch(() => undefined);
  }, [code]);

  if (key === null) return <main className="flex flex-1 items-center justify-center text-ink-3">이 기기에 저장된 과제가 아닙니다.</main>;
  if (!data) return <main className="flex-1 bg-white" />;
  const { task } = data;
  const rem = remainingMs(task, nowMs);
  const stage = task.currentStage;
  const joined = data.students.length;
  const submitted = data.students.filter((s) => s.submitted).length;

  return (
    <main className="flex flex-1 flex-col bg-white">
      <div className="flex items-center justify-between bg-night px-8 py-3 text-white">
        <p className="truncate text-xl font-bold">{task.title}</p>
        <p className="text-lg text-white/80">
          {task.minWords}~{task.maxWords}단어 · {task.timeLimitMin}분
        </p>
      </div>
      <div className="grid flex-1 items-center gap-10 p-8 lg:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center">
          {qr && <img src={qr} alt="참여 QR 코드" className="size-[min(46vh,380px)] border border-line p-3" />}
          <p className="mt-3 text-xl text-ink-3">{typeof window !== "undefined" ? `${location.host}/write/join` : ""}</p>
          <p className="font-mono mt-1 text-[clamp(48px,7vw,104px)] leading-none font-extrabold tracking-[0.08em] whitespace-nowrap" data-testid="present-code">
            {fmtCode(task.joinCode)}
          </p>
        </div>
        <div className="space-y-6">
          <div className="flex flex-wrap items-end gap-x-10 gap-y-3">
            <div>
              <p className="text-lg font-semibold text-ink-3">지금 단계</p>
              <p className="text-5xl font-bold">
                {task.status === "draft" ? "시작 전" : task.status === "closed" ? "마감" : `${stage} ${STAGE_LABEL[stage]}`}
              </p>
            </div>
            {task.status === "open" && rem !== null && (
              <div>
                <p className="text-lg font-semibold text-ink-3">{rem > -1000 ? "남은 시간" : "시간 지남"}</p>
                <p className="font-mono text-6xl font-extrabold tabular-nums">{mmss(Math.abs(rem))}</p>
              </div>
            )}
            <div>
              <p className="text-lg font-semibold text-ink-3">참여 · 제출</p>
              <p className="text-5xl font-bold tabular-nums">
                {joined} · {submitted}
              </p>
            </div>
          </div>
          {task.status === "open" && <p className="text-2xl text-ink-2">{STAGE_HELP[stage]}</p>}
          {task.status === "draft" && <p className="text-2xl text-ink-2">참여 코드로 들어와 기록 안내를 읽고 기다려 주세요.</p>}
          <div className="border-t-2 border-ink pt-4">
            <p className="text-xl font-bold">이번 쓰기의 AI 규칙</p>
            <ul className="mt-2 space-y-1.5 text-xl">
              {policyLines(task.policy).map((l) => (
                <li key={l.stage} className={l.stage === stage && task.status === "open" ? "font-semibold text-ink" : "text-ink-2"}>
                  <span className="mr-2 font-mono text-ink-3">{l.stage}</span>
                  {STAGE_LABEL[l.stage]} — {l.text}
                </li>
              ))}
              <li className="text-ink-2">AI는 글을 대신 써 주지 않습니다. {task.policy.paste === "block" ? "붙여넣기는 막혀 있습니다." : "붙여넣기는 기록됩니다."}</li>
            </ul>
          </div>
        </div>
      </div>
    </main>
  );
}
