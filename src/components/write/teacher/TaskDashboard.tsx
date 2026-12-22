"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, cx, Notice } from "@/components/ui";
import { ApiError } from "@/lib/client/api";
import { usePolling } from "@/lib/client/usePolling";
import { fmtCode, forgetTask, getSavedTasks, mmss, saveTask, tapi } from "@/lib/write/clientTeacher";
import { NOT_A_DETECTOR, STAGE_LABEL, STAGES } from "@/lib/write/policy";
import type { Stage, StudentRow, TaskDTO, TeacherTaskState } from "@/lib/write/types";
import { Loading, NoAccess, TeacherBar } from "./common";
import { byNickname, LiveGrid } from "./LiveGrid";
import { StudentPreview } from "./StudentPreview";
import { SummaryView } from "./SummaryView";
import { WriteShareModal } from "./WriteShareModal";

/** 서버 시계 기준 현재 시각 (1초마다 갱신) */
export function useServerNow(serverNow: string | undefined) {
  const [offset, setOffset] = useState(0);
  const [, tick] = useState(0);
  useEffect(() => {
    if (serverNow) setOffset(new Date(serverNow).getTime() - Date.now());
  }, [serverNow]);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return Date.now() + offset;
}

export function remainingMs(task: Pick<TaskDTO, "openedAt" | "timeLimitMin" | "status">, nowMs: number) {
  if (!task.openedAt) return null;
  return new Date(task.openedAt).getTime() + task.timeLimitMin * 60_000 - nowMs;
}

export function TaskDashboard({ taskId, teacherKey }: { taskId: string; teacherKey: string }) {
  const router = useRouter();
  const search = useSearchParams();
  const [tab, setTab] = useState<"live" | "summary">(search.get("tab") === "summary" ? "summary" : "live");
  const [shareOpen, setShareOpen] = useState(Boolean(search.get("created")));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const fetcher = useCallback((signal: AbortSignal) => tapi<TeacherTaskState>(`/tasks/${taskId}`, teacherKey, { signal }), [taskId, teacherKey]);
  const [fast, setFast] = useState(true);
  const { data: state, error, refresh } = usePolling(fetcher, fast ? 5000 : 20000);
  const nowMs = useServerNow(state?.serverNow);

  useEffect(() => {
    if (!state) return;
    setFast(state.task.status !== "closed");
    const saved = getSavedTasks().find((t) => t.id === taskId);
    if (saved && (saved.title !== state.task.title || saved.joinCode !== state.task.joinCode || saved.isDemo !== state.task.isDemo))
      saveTask({ ...saved, title: state.task.title, joinCode: state.task.joinCode, isDemo: state.task.isDemo });
  }, [state, taskId]);

  if (error instanceof ApiError && (error.status === 403 || error.status === 404) && !state) {
    return <NoAccess title="과제를 열 수 없습니다">과제가 삭제되었거나(가상 학급은 24시간 뒤 자동 삭제) 관리 권한이 없습니다.</NoAccess>;
  }
  if (!state) return <Loading />;
  const { task, students } = state;

  async function patch(body: { status?: TaskDTO["status"]; currentStage?: Stage }) {
    setErr(null);
    setBusy(true);
    try {
      await tapi(`/tasks/${taskId}`, teacherKey, { method: "PATCH", body });
      await refresh();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "바꾸지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }
  async function del() {
    if (!confirm("이 과제와 모든 학생의 글·과정 기록·채점을 영구 삭제합니다. 되돌릴 수 없습니다. 계속할까요?")) return;
    try {
      await tapi(`/tasks/${taskId}`, teacherKey, { method: "DELETE" });
      forgetTask(taskId);
      router.push("/write/teacher");
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "삭제하지 못했습니다.");
    }
  }

  const rem = remainingMs(task, nowMs);
  const next = (task.currentStage < 4 ? task.currentStage + 1 : null) as Stage | null;
  const submitted = students.filter((s) => s.submitted).length;

  return (
    <div className="flex flex-1 flex-col">
      <TeacherBar active={task.isDemo ? "demo" : "teacher"} />
      {task.isDemo && (
        <div className="bg-demo text-white" role="status" data-testid="demo-banner">
          <div className="mx-auto max-w-7xl px-4 py-1.5 text-[13px] font-semibold sm:px-6">
            가상 학급({students.length}명) · 지어낸 데이터입니다. 실제 학생 기록이 아닙니다.
          </div>
        </div>
      )}
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[19px] font-bold">{task.title}</h1>
            <p className="truncate text-[13px] text-ink-3">
              {task.gradeLabel} · {task.minWords}~{task.maxWords}단어 · {task.timeLimitMin}분 · 참여 {students.length}명 · 제출 {submitted}명
            </p>
          </div>
          <button
            onClick={() => setShareOpen(true)}
            className="flex shrink-0 items-center gap-2 rounded-sm bg-teal-band/40 px-3 py-1.5 text-teal-ink hover:bg-teal-band/60"
            aria-label={`참여 코드 ${task.joinCode} — 학생 참여 안내 열기`}
          >
            <span className="hidden text-[12px] font-semibold sm:inline">참여 코드</span>
            <span className="font-mono text-lg font-bold tracking-widest">{fmtCode(task.joinCode)}</span>
          </button>
          <Button size="sm" variant="secondary" onClick={() => window.open(`/write/teacher/${task.id}/present`, "_blank", "noopener")}>
            프로젝터
          </Button>
        </div>

        {/* 진행 막대: 단계 + 조작 */}
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 pb-3 sm:px-6">
          <ol className="flex flex-1 gap-1" aria-label="쓰기 단계">
            {STAGES.map((s) => {
              const opened = task.status !== "draft" && s <= task.currentStage;
              const current = task.status === "open" && s === task.currentStage;
              return (
                <li
                  key={s}
                  aria-current={current ? "step" : undefined}
                  className={cx(
                    "min-w-0 flex-1 border-t-4 px-1 pt-1 text-[13px]",
                    current ? "border-teal font-bold text-ink" : opened ? "border-teal-band text-ink-2" : "border-line text-ink-3",
                  )}
                >
                  <span className="mr-1 font-mono text-xs">{s}</span>
                  {STAGE_LABEL[s]}
                  {opened && !current && <span className="sr-only"> (열림)</span>}
                </li>
              );
            })}
          </ol>
          <div className="flex items-center gap-2">
            {task.status === "open" && rem !== null && (
              <span className="flex items-baseline gap-1.5 text-ink-2" title="시작 시각 + 제한 시간 기준">
                <span className="text-sm">{rem > -1000 ? "남은 시간" : "시간 지남"}</span>
                <span className={cx("font-mono text-lg font-bold tabular-nums", rem > -1000 ? "text-ink" : "text-ink-3")}>{mmss(Math.abs(rem))}</span>
              </span>
            )}
            {task.status === "draft" && (
              <Button variant="teal" loading={busy} onClick={() => patch({ status: "open" })}>
                시작
              </Button>
            )}
            {task.status === "open" && next && (
              <Button variant="secondary" loading={busy} onClick={() => patch({ currentStage: next })}>
                다음 단계 열기: {next} {STAGE_LABEL[next]}
              </Button>
            )}
            {task.status === "open" && (
              <Button
                variant="danger"
                disabled={busy}
                onClick={() => {
                  if (confirm(`쓰기를 마감합니다. 아직 제출하지 않은 학생 ${students.length - submitted}명은 지금까지 쓴 글로 끝납니다. 마감할까요?`))
                    void patch({ status: "closed" });
                }}
              >
                마감
              </Button>
            )}
            {task.status === "closed" && <span className="rounded-sm bg-canvas px-2 py-1 text-sm font-semibold text-ink-2">마감됨</span>}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6">
        {err && (
          <Notice tone="error" className="mb-4">
            {err}
          </Notice>
        )}
        {search.get("created") && task.status === "draft" && (
          <Notice tone="success" className="mb-4" title="과제가 만들어졌습니다">
            학생이 참여 코드로 들어와 기록 안내를 확인하면, &lsquo;시작&rsquo;을 눌러 쓰기를 시작합니다. 관리 권한은 이 브라우저에 저장되어 있습니다.
          </Notice>
        )}
        {task.isDemo && <DemoTour task={task} students={students} onSummary={() => setTab("summary")} />}
        {!state.aiAvailable && !task.isDemo && (
          <Notice tone="info" className="mb-4">
            서버에 AI가 연결되어 있지 않습니다. AI 기능(쓰는 중 도움·제출 후 피드백 초안)은 꺼지고, 과정 기록·재생·확인 지점·채점·규칙 기반 구술 질문은 그대로
            쓸 수 있습니다.
          </Notice>
        )}

        <div role="tablist" aria-label="보기 선택" className="mb-4 flex gap-1 border-b border-line">
          {(
            [
              ["live", "학생별 진행"],
              ["summary", "학급 요약"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={cx(
                "-mb-px border-b-[3px] px-4 py-2.5 text-[15px] font-semibold",
                tab === k ? "border-night text-ink" : "border-transparent text-ink-3 hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "live" ? (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
            <div>
              <LiveGrid task={task} students={students} nowMs={nowMs} />
              <p className="mt-2 text-[13px] text-ink-3">{NOT_A_DETECTOR} 학생 이름을 누르면 과정 리포트가 열립니다.</p>
            </div>
            <aside className="space-y-4">
              <StudentPreview policy={task.policy} minWords={task.minWords} maxWords={task.maxWords} timeLimitMin={task.timeLimitMin} compact />
              <details className="rounded-sm border border-line bg-surface p-3 text-sm">
                <summary className="cursor-pointer font-semibold">쓰기 과제 보기</summary>
                <p className="mt-2 leading-relaxed whitespace-pre-line text-ink-2">{task.prompt}</p>
              </details>
              <div className="flex flex-col items-start gap-1 text-sm">
                <button className="text-ink-2 hover:underline" onClick={() => setShareOpen(true)}>
                  참여 안내 · 관리 링크
                </button>
                <button className="text-misconception-ink hover:underline" onClick={del}>
                  과제 삭제 (모든 기록)
                </button>
              </div>
            </aside>
          </div>
        ) : (
          <SummaryView taskId={taskId} teacherKey={teacherKey} />
        )}
      </main>

      <WriteShareModal open={shareOpen} onClose={() => setShareOpen(false)} task={task} teacherKey={teacherKey} students={students.length} />
    </div>
  );
}

/** 가상 학급 체험 순서: 심사위원·처음 쓰는 교사가 설명 없이 핵심을 보도록 */
function DemoTour({ task, students, onSummary }: { task: TaskDTO; students: StudentRow[]; onSummary: () => void }) {
  const [hidden, setHidden] = useState(false);
  const sorted = [...students].sort(byNickname);
  const calm = sorted.find((s) => s.submitted && s.aiCount > 0 && s.checkpointCount === 0) ?? sorted.find((s) => s.submitted) ?? sorted[0];
  const flagged = sorted.find((s) => s.checkpointCount > 0);
  if (hidden)
    return (
      <button className="mb-4 text-sm font-semibold text-brand hover:underline" onClick={() => setHidden(false)}>
        체험 순서 다시 보기
      </button>
    );
  const href = (s: StudentRow | undefined) => (s ? `/write/teacher/${task.id}/students/${s.id}` : "#");
  return (
    <Card className="mb-5 border-l-4 border-l-demo p-4" data-testid="demo-tour">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold">체험 순서</h2>
          <p className="text-[13px] text-ink-2">3~5분이면 됩니다. 학생 이름·글·기록은 모두 지어낸 것입니다.</p>
        </div>
        <button className="text-[13px] text-ink-3 hover:underline" onClick={() => setHidden(true)}>
          접기
        </button>
      </div>
      <ol className="mt-3 grid gap-2 md:grid-cols-4">
        <TourStep
          n="1"
          title="학생 한 명의 과정 재생"
          sub={calm ? `${calm.nickname}: 쓰고 고친 과정 재생 → 피드백 초안 확인·보내기` : "학생이 없습니다"}
          href={href(calm)}
        />
        <TourStep
          n="2"
          title="확인 지점이 있는 학생"
          sub={flagged ? `${flagged.nickname}: 판정 대신 대화로 확인할 곳` : "해당 학생 없음"}
          href={href(flagged)}
        />
        <TourStep
          n="3"
          title="직접 학생으로 써 보기"
          sub="새 탭에서 2분만 써 보고, 이 표에 내 줄이 생기는지 보세요"
          href={`/write/join?code=${task.joinCode}`}
          external
        />
        <li>
          <button onClick={onSummary} className="flex h-full w-full flex-col rounded-sm border border-line-2 bg-surface p-3 text-left hover:border-ink/50">
            <span className="text-sm font-semibold">
              <span className="mr-1.5 font-mono text-teal-ink">4</span>학급 요약
            </span>
            <span className="mt-0.5 text-[13px] text-ink-2">다음 수업에서 무엇을 가르칠지</span>
          </button>
        </li>
      </ol>
    </Card>
  );
}

function TourStep({ n, title, sub, href, external }: { n: string; title: string; sub: string; href: string; external?: boolean }) {
  const cls = "flex h-full flex-col rounded-sm border border-line-2 bg-surface p-3 hover:border-ink/50";
  const body = (
    <>
      <span className="text-sm font-semibold">
        <span className="mr-1.5 font-mono text-teal-ink">{n}</span>
        {title}
        {external && <span className="ml-1 text-xs font-normal text-ink-3">(새 탭)</span>}
      </span>
      <span className="mt-0.5 text-[13px] text-ink-2">{sub}</span>
    </>
  );
  return (
    <li>
      {external ? (
        <a href={href} target="_blank" rel="noopener" className={cls}>
          {body}
        </a>
      ) : (
        <Link href={href} className={cls}>
          {body}
        </Link>
      )}
    </li>
  );
}
