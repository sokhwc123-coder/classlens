"use client";
import type { TeacherLessonState } from "@/lib/types";
import { cx } from "../ui";

const STEPS = ["학습 목표", "증거 수집", "진단", "수업 조정", "재평가", "변화 확인"];

/** 형성평가 순환에서 현재 위치를 계산한다 (0~5) */
export function currentStep(s: TeacherLessonState): number {
  const first = s.checks[0];
  const re = s.checks.find((c) => c.kind === "reassessment");
  const run = (id?: string) => s.analyses.find((a) => a.checkId === id && a.status === "done");
  if (re && run(re.id)) return 5;
  if (re) return 4;
  const r1 = run(first?.id);
  if (r1) {
    const picked = r1.summary?.recommendations.some((r) => r.status === "selected");
    return picked ? 3 : 2;
  }
  if (first && (first.status !== "draft" || s.responses.length > 0)) return 1;
  return 0;
}

export function LoopStepper({ step }: { step: number }) {
  return (
    <ol className="flex items-center gap-1 overflow-x-auto text-[12.5px] font-semibold" aria-label="형성평가 순환 단계">
      {STEPS.map((label, i) => (
        <li key={label} className="flex shrink-0 items-center gap-1" aria-current={i === step ? "step" : undefined}>
          <span
            className={cx(
              "flex items-center gap-1.5 rounded-full px-2.5 py-1",
              i < step && "bg-understood-soft text-understood-ink",
              i === step && "bg-brand text-white",
              i > step && "bg-canvas text-ink-3",
            )}
          >
            {i < step ? (
              <svg viewBox="0 0 16 16" className="size-3" aria-hidden>
                <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              </svg>
            ) : (
              <span>{i + 1}</span>
            )}
            {label}
          </span>
          {i < STEPS.length - 1 && <span className="text-line-2" aria-hidden>→</span>}
        </li>
      ))}
    </ol>
  );
}
