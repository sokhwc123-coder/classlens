"use client";
import { useEffect, useState, type ReactNode } from "react";
import { ButtonLink, Card, cx, Spinner } from "@/components/ui";
import { getSavedTasks, getTaskKey, saveTask } from "@/lib/write/clientTeacher";
import { STAGE_LABEL } from "@/lib/write/policy";
import type { Stage } from "@/lib/write/types";
import { WriteChrome } from "../WriteChrome";

export function TeacherBar({ active }: { active?: "intro" | "new" | "teacher" | "demo" }) {
  return (
    <div className="no-print">
      <WriteChrome active={active} />
    </div>
  );
}

/**
 * 과제 관리 키 찾기. 관리 링크(#k=...)로 들어오면 이 기기에 저장하고 주소창에서 지운다.
 * undefined = 확인 중, null = 이 기기에 없음
 */
export function useTaskKey(taskId: string): string | null | undefined {
  const [key, setKey] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const m = window.location.hash.match(/k=([^&]+)/);
    if (m) {
      const k = decodeURIComponent(m[1]!);
      const existing = getSavedTasks().find((t) => t.id === taskId);
      saveTask(existing ? { ...existing, key: k } : { id: taskId, title: "가져온 과제", key: k, joinCode: "", createdAt: new Date().toISOString(), isDemo: false });
      history.replaceState(null, "", window.location.pathname + window.location.search);
      setKey(k);
    } else {
      setKey(getTaskKey(taskId));
    }
  }, [taskId]);
  return key;
}

export function Loading() {
  return (
    <main className="flex flex-1 items-center justify-center py-20">
      <Spinner className="size-6 text-brand" />
    </main>
  );
}

export function NoAccess({ title = "이 기기에서 관리할 수 없는 과제입니다", children }: { title?: string; children?: ReactNode }) {
  return (
    <>
      <TeacherBar active="teacher" />
      <main className="mx-auto w-full max-w-lg flex-1 px-5 py-10">
        <Card className="p-6">
          <h1 className="text-lg font-bold">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">
            {children ??
              "과제를 만든 기기에서 '관리 링크 복사'로 받은 링크로 접속하면 이 기기에서도 관리할 수 있습니다. 관리 링크는 비밀번호처럼 다른 사람과 공유하지 마세요."}
          </p>
          <ButtonLink href="/write/teacher" variant="secondary" className="mt-5">
            내 쓰기 과제로
          </ButtonLink>
        </Card>
      </main>
    </>
  );
}

/** 단계 표시: 숫자 + 이름 (색만으로 구분하지 않음) */
export function StageBadge({ stage, submitted, className }: { stage: Stage; submitted?: boolean; className?: string }) {
  if (submitted)
    return (
      <span className={cx("inline-flex items-center gap-1 rounded-sm bg-teal px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-white", className)}>
        <svg viewBox="0 0 16 16" className="size-3" aria-hidden>
          <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        제출함
      </span>
    );
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-sm border border-line-2 bg-surface px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-ink-2", className)}>
      <span className="font-mono text-[11px] text-ink-3">{stage}</span>
      {STAGE_LABEL[stage]}
    </span>
  );
}

/** 출처 표시 (가상·규칙 기반을 항상 구분) */
export function SourceTag({ source }: { source: string | null | undefined }) {
  const map: Record<string, { label: string; cls: string }> = {
    ai: { label: "AI", cls: "bg-brand-soft text-brand-ink" },
    precomputed: { label: "체험용 예시", cls: "bg-demo-soft text-demo" },
    mock: { label: "테스트용 (AI 아님)", cls: "bg-demo-soft text-demo" },
    rule: { label: "규칙 기반", cls: "bg-canvas text-ink-2 border border-line-2" },
  };
  const s = map[source ?? ""] ?? { label: source ?? "-", cls: "bg-canvas text-ink-3" };
  return <span className={cx("inline-flex items-center rounded-sm px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap", s.cls)}>{s.label}</span>;
}

export function SectionTitle({ n, title, sub, action }: { n?: string; title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2 border-b border-ink/80 pb-2">
      <div>
        <h2 className="flex items-baseline gap-2 text-[18px] font-bold tracking-tight">
          {n && <span className="font-mono text-sm text-teal-ink">{n}</span>}
          {title}
        </h2>
        {sub && <p className="mt-0.5 text-[13px] text-ink-3">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
