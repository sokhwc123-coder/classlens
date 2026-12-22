"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cx, Pill } from "@/components/ui";
import { ApiError } from "@/lib/client/api";
import { countWords, mmss, tapi, timeKo } from "@/lib/write/clientTeacher";
import { NOT_A_DETECTOR } from "@/lib/write/policy";
import type { Review, StudentReport, TeacherTaskState } from "@/lib/write/types";
import { Loading, NoAccess, SectionTitle, StageBadge, TeacherBar } from "../common";
import { byNickname } from "../LiveGrid";
import { indexForTime } from "./markers";
import { Replay } from "./Replay";
import { allowsAiDuringWriting } from "@/lib/write/policy";
import { FeedbackPanel, RubricScoring, useReviewSaver, VivaPanel } from "./ReviewPanels";
import { AiLog, Checkpoints, DraftDiff, MetricCards } from "./Sections";
import { WordChart } from "./WordChart";

export function StudentReportView({ taskId, studentId, teacherKey }: { taskId: string; studentId: string; teacherKey: string }) {
  const [report, setReport] = useState<StudentReport | null>(null);
  const [roster, setRoster] = useState<TeacherTaskState["students"]>([]);
  const [err, setErr] = useState<ApiError | Error | null>(null);
  const [idx, setIdx] = useState(0);
  const [printLog, setPrintLog] = useState(false);
  const replayRef = useRef<HTMLElement>(null);
  const save = useReviewSaver(taskId, studentId, teacherKey);

  const load = useCallback(async () => {
    try {
      const r = await tapi<StudentReport>(`/tasks/${taskId}/students/${studentId}`, teacherKey);
      setReport(r);
      setErr(null);
      return r;
    } catch (e) {
      setErr(e as Error);
      return null;
    }
  }, [taskId, studentId, teacherKey]);

  useEffect(() => {
    void load().then((r) => {
      if (r) setIdx(Math.max(0, r.snapshots.length - 1));
    });
    tapi<TeacherTaskState>(`/tasks/${taskId}`, teacherKey)
      .then((s) => setRoster([...s.students].sort(byNickname)))
      .catch(() => undefined);
  }, [load, taskId, teacherKey]);

  useEffect(() => {
    const after = () => setPrintLog(false);
    window.addEventListener("afterprint", after);
    return () => window.removeEventListener("afterprint", after);
  }, []);

  if (err instanceof ApiError && (err.status === 403 || err.status === 404) && !report)
    return <NoAccess title="리포트를 열 수 없습니다">학생 또는 과제가 없거나 관리 권한이 없습니다.</NoAccess>;
  if (!report) {
    if (err) return <NoAccess title="리포트를 불러오지 못했습니다">{err.message}</NoAccess>;
    return <Loading />;
  }

  const { task, student, metrics } = report;
  const snaps = [...report.snapshots].sort((a, b) => a.tMs - b.tMs);
  const finalText = report.finalText || report.draftText;
  const pos = roster.findIndex((s) => s.id === studentId);
  const prev = pos > 0 ? roster[pos - 1] : null;
  const next = pos >= 0 && pos < roster.length - 1 ? roster[pos + 1] : null;
  const setReview = (r: Review) => setReport((cur) => (cur ? { ...cur, review: r } : cur));

  function jump(tMs: number) {
    setIdx(indexForTime(snaps, tMs));
    replayRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function printAiLog() {
    setPrintLog(true);
    setTimeout(() => window.print(), 50);
  }
  const hideInPrint = printLog ? "print:hidden" : "";

  return (
    <div className="flex flex-1 flex-col">
      <TeacherBar active={task.isDemo ? "demo" : "teacher"} />
      {task.isDemo && (
        <div className="bg-demo text-white print:bg-white print:text-ink">
          <div className="mx-auto max-w-6xl px-4 py-1.5 text-[13px] font-semibold sm:px-6">가상 학급 · 지어낸 데이터입니다. 실제 학생 기록이 아닙니다.</div>
        </div>
      )}
      <nav className="no-print border-b border-line bg-white" aria-label="학생 이동">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-sm sm:px-6">
          <Link href={`/write/teacher/${taskId}`} className="font-semibold text-brand hover:underline">
            ← {task.title}
          </Link>
          <span className="ml-auto flex items-center gap-1">
            {prev ? (
              <Link href={`/write/teacher/${taskId}/students/${prev.id}`} className="rounded-sm border border-line-2 px-2.5 py-1 hover:bg-canvas">
                ← {prev.nickname}
              </Link>
            ) : null}
            {roster.length > 0 && pos >= 0 && (
              <span className="px-2 text-ink-3 tabular-nums">
                {pos + 1}/{roster.length} (별명 순)
              </span>
            )}
            {next ? (
              <Link href={`/write/teacher/${taskId}/students/${next.id}`} className="rounded-sm border border-line-2 px-2.5 py-1 hover:bg-canvas">
                {next.nickname} →
              </Link>
            ) : null}
          </span>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-9 px-4 py-6 sm:px-6">
        <header className="border-b-2 border-ink pb-4">
          <p className="text-[13px] text-ink-3">
            {task.title} · {task.gradeLabel} · 과정 리포트
            {printLog ? " · AI 활용 내역서" : ""}
          </p>
          <h1 className="mt-1 flex flex-wrap items-center gap-2 text-[28px] leading-tight font-bold tracking-tight" data-testid="report-name">
            {student.nickname}
            {student.isSimulated && <Pill className="bg-demo text-white">가상</Pill>}
            <StageBadge stage={student.stage} submitted={Boolean(report.submittedAt)} />
          </h1>
          <p className="mt-1.5 text-[15px] text-ink-2">
            {report.submittedAt ? `제출 ${timeKo(report.submittedAt)}` : "아직 제출 전"} · 최종 {countWords(finalText)}단어 (목표 {task.minWords}~
            {task.maxWords}) · 기록 {snaps.length}개
            {!report.submittedAt && (
              <button className="no-print ml-2 text-sm font-semibold text-brand hover:underline" onClick={() => void load()}>
                새로 고침
              </button>
            )}
          </p>
          <p className="mt-2 border-l-4 border-ink-3 bg-canvas px-3 py-1.5 text-[13px] text-ink-2">{NOT_A_DETECTOR}</p>
        </header>

        <Section
          id="replay"
          refEl={replayRef}
          n="1"
          title="과정 재생"
          sub="몇 초마다 저장한 글을 순서대로 봅니다. 새로 쓴 부분은 청록색, 지운 부분은 줄을 그어 보여 줍니다."
          className={hideInPrint}
        >
          <Replay snaps={snaps} events={report.events} idx={Math.min(idx, Math.max(0, snaps.length - 1))} setIdx={setIdx} />
        </Section>

        <Section n="2" title="시간에 따른 단어 수" sub="그래프를 누르면 그 시점으로 재생 위치가 옮겨집니다." className={hideInPrint}>
          <WordChart
            series={metrics.wordSeries}
            snaps={snaps}
            events={report.events}
            minWords={task.minWords}
            maxWords={task.maxWords}
            cursorMs={snaps[idx]?.tMs ?? null}
            onPick={(t) => setIdx(indexForTime(snaps, t))}
          />
        </Section>

        <Section n="3" title="과정 지표" className={hideInPrint}>
          <MetricCards m={metrics} policyPaste={task.policy.paste} />
        </Section>

        <Section n="4" title="초안 → 최종 비교" className={hideInPrint}>
          <DraftDiff draft={report.draftText} final={report.finalText} />
        </Section>

        <Section
          n="5"
          title={allowsAiDuringWriting(task.policy) ? "AI 활용 내역서" : "AI 사용 · 한 줄 성찰"}
          sub={allowsAiDuringWriting(task.policy) ? "자동 작성 · 학생도 제출 전에 같은 내역을 확인했습니다." : undefined}
        >
          <AiLog report={report} onPrint={printAiLog} />
        </Section>

        <Section n="6" title="확인할 지점" sub="판정이 아니라 대화로 확인할 곳입니다." className={hideInPrint}>
          <Checkpoints list={report.checkpoints} onJump={jump} />
        </Section>

        <Section n="7" title="구술 확인 질문" className={hideInPrint}>
          <VivaPanel taskId={taskId} studentId={studentId} teacherKey={teacherKey} review={report.review} finalText={finalText} onReview={setReview} />
        </Section>

        <Section n="8" title="제출 후 피드백" sub="AI가 초안을 만들고, 선생님이 확인해 보낸 것만 학생이 봅니다." className={hideInPrint}>
          <FeedbackPanel
            key={report.review.feedback ? "fb" : "none"}
            taskId={taskId}
            studentId={studentId}
            teacherKey={teacherKey}
            review={report.review}
            finalText={finalText}
            submitted={Boolean(report.submittedAt)}
            onReview={setReview}
          />
        </Section>

        <Section n="9" title="루브릭 채점" sub="선생님만 채점합니다." className={hideInPrint}>
          <RubricScoring rubric={task.rubric} review={report.review} save={save} onReview={setReview} />
        </Section>

        <div className={cx("no-print flex justify-between border-t border-line pt-4 text-sm", hideInPrint)}>
          {prev ? (
            <Link href={`/write/teacher/${taskId}/students/${prev.id}`} className="font-semibold text-brand hover:underline">
              ← {prev.nickname}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/write/teacher/${taskId}/students/${next.id}`} className="font-semibold text-brand hover:underline">
              {next.nickname} →
            </Link>
          ) : (
            <Link href={`/write/teacher/${taskId}`} className="font-semibold text-brand hover:underline">
              학급 화면으로
            </Link>
          )}
        </div>
        {printLog && (
          <p className="hidden text-xs text-ink-3 print:block">
            출력 {new Date().toLocaleString("ko-KR")} · 쓰기 발자국 · 경과 시간은 과제 시작 기준 ({mmss(0)} = 시작)
          </p>
        )}
      </main>
    </div>
  );
}

function Section({
  n,
  title,
  sub,
  children,
  className,
  id,
  refEl,
}: {
  n: string;
  title: string;
  sub?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
  refEl?: React.RefObject<HTMLElement | null>;
}) {
  return (
    <section id={id} ref={refEl} className={cx("scroll-mt-4 space-y-3", className)} aria-label={title}>
      <SectionTitle n={n} title={title} sub={sub} />
      {children}
    </section>
  );
}
