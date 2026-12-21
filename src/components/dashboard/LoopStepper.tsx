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
    <ol className="grid grid-cols-6 gap-[3px] text-[12px] font-semibold sm:text-[13px]" aria-label="형성평가 순환 단계">
      {STEPS.map((label, i) => (
        <li
          key={label}
          aria-current={i === step ? "step" : undefined}
          className={cx(
            "flex min-w-0 items-center gap-1.5 border-t-4 pt-1.5",
            i < step && "border-teal text-teal-ink",
            i === step && "border-night text-ink",
            i > step && "border-line text-ink-3",
          )}
        >
          <span className="tabular-nums">{i < step ? "✓" : i + 1}</span>
          <span className="truncate">{label}</span>
        </li>
      ))}
    </ol>
  );
}
