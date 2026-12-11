"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiError, forgetLesson, saveLesson, getSavedLessons } from "@/lib/client/api";
import { usePolling } from "@/lib/client/usePolling";
import type { AnalysisRunDTO, CheckDTO, TeacherLessonState } from "@/lib/types";
import { Button, ButtonLink, Card, cx, Logo, Notice, Pill, Spinner } from "../ui";
import { CheckPanel } from "./CheckPanel";
import { DemoGuide } from "./DemoGuide";
import { LoopStepper, currentStep } from "./LoopStepper";
import { ShareModal } from "./ShareModal";

export interface DashCtx {
  state: TeacherLessonState;
  teacherKey: string;
  refresh: () => void;
  call: <T>(path: string, method: string, body?: unknown) => Promise<T>;
  runFor: (checkId: string) => AnalysisRunDTO | undefined;
  selectCheck: (id: string) => void;
}

export function Dashboard({ lessonId, teacherKey }: { lessonId: string; teacherKey: string }) {
  const router = useRouter();
  const search = useSearchParams();
  const [selected, setSelected] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fast, setFast] = useState(true);

  const fetcher = useCallback((signal: AbortSignal) => api<TeacherLessonState>(`/api/lessons/${lessonId}`, { teacherKey, signal }), [lessonId, teacherKey]);
  const { data: state, error, refresh } = usePolling(fetcher, fast ? 2000 : 8000);

  // 응답 수집 중이거나 분석 중일 때만 빠르게 갱신
  useEffect(() => {
    if (!state) return;
    const live = state.checks.some((c) => c.status === "open") || state.analyses.some((a) => a.status === "running");
    setFast(live);
    // 목록 제목 동기화
    const saved = getSavedLessons().find((l) => l.id === lessonId);
    if (saved && saved.title !== state.lesson.title) saveLesson({ ...saved, title: state.lesson.title, isDemo: state.lesson.isDemo });
  }, [state, lessonId]);

  const call = useCallback(
    async <T,>(path: string, method: string, body?: unknown) => {
      const r = await api<T>(`/api/lessons/${lessonId}${path}`, { method, body, teacherKey });
      void refresh();
      return r;
    },
    [lessonId, teacherKey, refresh],
  );

  const checks = state?.checks ?? [];
  const activeId = selected && checks.some((c) => c.id === selected) ? selected : (checks.find((c) => c.status === "open") ?? checks[checks.length - 1])?.id;
  const active = checks.find((c) => c.id === activeId);

  const ctx: DashCtx | null = useMemo(
    () =>
      state
        ? {
            state,
            teacherKey,
            refresh: () => void refresh(),
            call,
            runFor: (checkId: string) => state.analyses.find((a) => a.checkId === checkId),
            selectCheck: setSelected,
          }
        : null,
    [state, teacherKey, refresh, call],
  );

  if (error instanceof ApiError && error.status === 403) {
    return (
      <main className="mx-auto w-full max-w-lg flex-1 px-5 py-10">
        <Logo />
        <Card className="mt-8 p-6">
          <h1 className="text-lg font-bold">수업을 열 수 없습니다</h1>
          <p className="mt-2 text-sm text-ink-2">수업이 삭제되었거나(데모는 24시간 후 자동 삭제) 관리 권한이 없습니다.</p>
          <div className="mt-5 flex gap-2">
            <ButtonLink href="/teacher" variant="secondary">
              내 수업으로
            </ButtonLink>
            <Button
              variant="ghost"
              onClick={() => {
                forgetLesson(lessonId);
                router.push("/teacher");
              }}
            >
              목록에서 지우기
            </Button>
          </div>
        </Card>
      </main>
    );
  }

  if (!state || !ctx || !active) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <Spinner className="size-6 text-brand" />
      </main>
    );
  }

  const { lesson } = state;
  const step = currentStep(state);

  async function deleteLesson() {
    if (!confirm("이 수업과 모든 학생 응답·분석 결과를 영구 삭제합니다. 되돌릴 수 없습니다. 계속할까요?")) return;
    try {
      await api(`/api/lessons/${lessonId}`, { method: "DELETE", teacherKey });
      forgetLesson(lessonId);
      router.push("/teacher");
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "삭제하지 못했습니다.");
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/teacher" className="shrink-0" aria-label="내 수업">
            <Logo className="[&>span:last-child]:hidden sm:[&>span:last-child]:inline" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 truncate font-bold">
              {lesson.isDemo && <Pill className="bg-demo-soft text-demo">데모 · 가상 데이터</Pill>}
              <span className="truncate">{lesson.title}</span>
            </p>
            <p className="truncate text-[13px] text-ink-3">
              {[lesson.subject, lesson.gradeLabel].filter(Boolean).join(" · ")} · 참여 {state.participants.length}명
            </p>
          </div>
          <button
            onClick={() => setShareOpen(true)}
            className="flex shrink-0 items-center gap-2 rounded-lg border border-line-2 px-3 py-1.5 hover:bg-canvas"
            aria-label={`참여 코드 ${lesson.joinCode} — 학생 참여 화면 열기`}
          >
            <span className="hidden text-[12px] font-semibold text-ink-3 sm:inline">참여 코드</span>
            <span className="font-mono text-lg font-bold tracking-widest">{lesson.joinCode.replace(/(\d{3})(\d{3})/, "$1 $2")}</span>
          </button>
          <div className="relative shrink-0">
            <button className="rounded-lg p-2 text-ink-2 hover:bg-canvas" onClick={() => setMenuOpen((v) => !v)} aria-label="수업 메뉴" aria-expanded={menuOpen}>
              <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
                <circle cx="4" cy="10" r="1.6" fill="currentColor" />
                <circle cx="10" cy="10" r="1.6" fill="currentColor" />
                <circle cx="16" cy="10" r="1.6" fill="currentColor" />
              </svg>
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-1 w-56 rounded-xl border border-line bg-white p-1 shadow-lg" onMouseLeave={() => setMenuOpen(false)}>
                <MenuItem onClick={() => { setShareOpen(true); setMenuOpen(false); }}>학생 참여 화면 · 관리 링크</MenuItem>
                <MenuItem onClick={() => { void call("", "PATCH", { joinOpen: !lesson.joinOpen }); setMenuOpen(false); }}>
                  {lesson.joinOpen ? "새 학생 참여 마감" : "학생 참여 다시 열기"}
                </MenuItem>
                <MenuItem onClick={() => window.print()}>인쇄 / PDF로 저장</MenuItem>
                <MenuItem danger onClick={deleteLesson}>
                  수업 삭제 (모든 데이터)
                </MenuItem>
              </div>
            )}
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-3 sm:px-6">
          <LoopStepper step={step} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6">
        {search.get("created") && state.checks.length === 1 && state.checks[0]!.status === "draft" && (
          <Notice tone="success" className="mb-4" title="수업이 만들어졌어요">
            준비가 되면 아래 &lsquo;학생에게 질문 보내기&rsquo;를 누르세요. 학생들은 오른쪽 위 참여 코드(또는 QR)로 접속합니다. 이 수업의 관리 권한은 이 브라우저에 저장되어
            있습니다.
          </Notice>
        )}
        {lesson.isDemo && <DemoGuide ctx={ctx} active={active} />}
        {!state.aiAvailable && !lesson.isDemo && (
          <Notice tone="warn" className="mb-4">
            AI 분석이 서버에 연결되어 있지 않습니다. 응답 수집과 교사 검토는 가능하지만 자동 분석은 사용할 수 없습니다.
          </Notice>
        )}

        {checks.length > 1 && (
          <div role="tablist" aria-label="질문 선택" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
            {checks.map((c, i) => (
              <CheckTab key={c.id} check={c} index={i} selected={c.id === activeId} onClick={() => setSelected(c.id)} />
            ))}
          </div>
        )}

        <CheckPanel key={active.id} ctx={ctx} check={active} />
      </main>

      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} lesson={lesson} teacherKey={teacherKey} participants={state.participants.length} />
    </div>
  );
}

function CheckTab({ check, index, selected, onClick }: { check: CheckDTO; index: number; selected: boolean; onClick: () => void }) {
  const label = check.kind === "reassessment" ? `재평가${index > 1 ? ` ${index}` : ""}` : index === 0 ? "1차 진단" : `질문 ${index + 1}`;
  return (
    <button
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={cx("-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-[15px] font-semibold whitespace-nowrap", selected ? "border-brand text-brand-ink" : "border-transparent text-ink-3 hover:text-ink")}
    >
      {label}
      {check.status === "open" && <span className="size-2 rounded-full bg-understood" aria-label="응답 받는 중" />}
    </button>
  );
}

function MenuItem({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={cx("block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-canvas", danger ? "text-misconception-ink" : "text-ink")}>
      {children}
    </button>
  );
}
