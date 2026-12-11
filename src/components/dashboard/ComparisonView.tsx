"use client";
import { useMemo, useState } from "react";
import { compareChecks, type StudentChange } from "@/lib/compare";
import { CATEGORIES, CATEGORY_LABEL, type AnalysisRunDTO, type Category, type CheckDTO } from "@/lib/types";
import { Card, CategoryBadge, cx, Notice } from "../ui";
import type { DashCtx } from "./Dashboard";
import { DistributionBar } from "./DistributionBar";

type StudentFilter = "attention" | "improved" | "all";

/** 1차 진단 ↔ 재평가 학생별 변화 */
export function ComparisonView({ ctx, beforeCheckId, afterCheck, beforeRun, afterRun }: { ctx: DashCtx; beforeCheckId: string; afterCheck: CheckDTO; beforeRun: AnalysisRunDTO; afterRun: AnalysisRunDTO }) {
  const cmp = useMemo(
    () => compareChecks(ctx.state.participants, ctx.state.responses, beforeRun, afterRun, beforeCheckId, afterCheck.id),
    [ctx.state.participants, ctx.state.responses, beforeRun, afterRun, beforeCheckId, afterCheck.id],
  );
  const [sf, setSf] = useState<StudentFilter>("attention");
  const isSimulated = beforeRun.source === "precomputed" || afterRun.source === "precomputed";

  const attention = cmp.students.filter((s) => s.after === "misconception" || s.after === "insufficient" || s.direction === "declined" || (s.after === "partial" && s.before !== "understood"));
  const shown = sf === "attention" ? attention : sf === "improved" ? cmp.students.filter((s) => s.direction === "improved") : cmp.students;

  const remaining = cmp.patterns.filter((p) => p.after > 0);
  const resolved = cmp.patterns.filter((p) => p.before > 0 && p.after === 0);

  return (
    <Card className="border-brand/30 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold">1차 진단 → 재평가: 무엇이 달라졌나</h2>
        <p className="text-[13px] text-ink-3">두 번 모두 답한 학생 {cmp.bothAnswered}명 기준{cmp.onlyBefore ? ` · 재평가 미응답 ${cmp.onlyBefore}명` : ""}{cmp.onlyAfter ? ` · 재평가만 응답 ${cmp.onlyAfter}명` : ""}</p>
      </div>
      {isSimulated && (
        <Notice tone="demo" className="mt-3">
          가상 데이터로 만든 시연용 변화입니다. 실제 학습 효과의 근거가 아닙니다.
        </Notice>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-4">
        <Stat label="이해 수준이 올라간 학생" value={cmp.improved} tone="good" />
        <Stat label="같은 수준 유지" value={cmp.same} />
        <Stat label="낮아진 학생" value={cmp.declined} tone={cmp.declined ? "bad" : undefined} />
        <Stat label="비교 불가 (판단 보류·미응답)" value={cmp.incomparable} />
      </div>
      <p className="mt-2 text-[12px] text-ink-3">수준 비교: 오개념 의심 &lt; 부분 이해 &lt; 개념 이해. 판단 보류는 수준이 아니므로 비교하지 않습니다. 두 질문의 맥락이 달라 단순 비교에는 한계가 있습니다.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <DistributionBar counts={cmp.beforeCounts} total={cmp.bothAnswered + cmp.onlyBefore} compact label="1차 진단" />
          <DistributionBar counts={cmp.afterCounts} total={cmp.bothAnswered + cmp.onlyAfter} compact label="재평가" />
          <div className="flex flex-wrap gap-3 text-[12px] text-ink-2">
            {CATEGORIES.map((c) => (
              <span key={c} className="flex items-center gap-1">
                <CategoryBadge category={c} size="sm" /> {cmp.beforeCounts[c]} → {cmp.afterCounts[c]}
              </span>
            ))}
          </div>
          <TransitionTable t={cmp.transitions} />
        </div>
        <div>
          <h3 className="font-bold">오개념·공백 패턴의 변화</h3>
          <ul className="mt-3 space-y-2">
            {cmp.patterns.map((p) => (
              <li key={p.key} className="rounded-lg border border-line p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold">{p.label}</p>
                  <p className="shrink-0 font-bold tabular-nums">
                    {p.before}명 <span className="text-ink-3">→</span> <span className={p.after === 0 ? "text-understood-ink" : "text-misconception-ink"}>{p.after}명</span>
                  </p>
                </div>
                {p.persistentNicknames.length > 0 && <p className="mt-1 text-[13px] text-ink-2">여전히 남아 있음: {p.persistentNicknames.join(", ")}</p>}
                {p.after === 0 && p.before > 0 && <p className="mt-1 text-[13px] text-understood-ink">재평가에서 이 패턴이 다시 확인되지 않았습니다.</p>}
              </li>
            ))}
            {cmp.newPatterns.map((p) => (
              <li key={p.key} className="rounded-lg border border-dashed border-line-2 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold">
                    <span className="mr-1.5 rounded bg-brand-soft px-1.5 py-0.5 text-[11px] text-brand-ink">새로 확인</span>
                    {p.label}
                  </p>
                  <p className="shrink-0 font-bold">{p.count}명</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-5 rounded-lg bg-canvas p-4">
            <h3 className="font-bold">다음 수업에서 할 일</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink-2">
              {remaining.map((p) => (
                <li key={p.key}>
                  <b className="text-ink">{p.label}</b>: {p.after}명에게 남아 있습니다. 1차와 다른 설명 방식(예: 상황 카드, 짝 설명)으로 짧게 다시 다루세요.
                </li>
              ))}
              {cmp.newPatterns.map((p) => (
                <li key={p.key}>
                  <b className="text-ink">{p.label}</b> ({p.count}명): 이해했는지 짧은 개념 확인 질문으로 확인하세요.
                </li>
              ))}
              {attention.length > 0 && <li>개별 확인이 필요한 학생 {attention.length}명: {attention.slice(0, 8).map((s) => s.nickname).join(", ")}{attention.length > 8 ? " 외" : ""}</li>}
              {resolved.length > 0 && <li>{resolved.map((p) => p.label).join(", ")}: 이번 재평가에서는 다시 나타나지 않았습니다. 다음 차시 도입에서 한 번 더 확인하면 좋습니다.</li>}
              {remaining.length === 0 && attention.length === 0 && <li>모든 학생이 재평가에서 개념 이해를 보였습니다. 다음 학습 목표로 넘어가도 좋습니다.</li>}
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold">학생별 변화</h3>
          <div className="flex gap-1.5" role="group" aria-label="학생 필터">
            {(
              [
                ["attention", `확인 필요 ${attention.length}`],
                ["improved", `올라감 ${cmp.improved}`],
                ["all", `전체 ${cmp.students.length}`],
              ] as [StudentFilter, string][]
            ).map(([k, l]) => (
              <button key={k} onClick={() => setSf(k)} aria-pressed={sf === k} className={cx("rounded-full border px-3 py-1 text-[13px] font-semibold", sf === k ? "border-ink bg-ink text-white" : "border-line-2 text-ink-2 hover:bg-canvas")}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <ul className="mt-3 grid gap-2 md:grid-cols-2">
          {shown.map((s) => (
            <StudentRow key={s.participantId} s={s} />
          ))}
          {shown.length === 0 && <li className="text-sm text-ink-3">해당하는 학생이 없습니다.</li>}
        </ul>
      </div>
    </Card>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-lg border border-line p-3">
      <p className="text-[13px] font-semibold text-ink-3">{label}</p>
      <p className={cx("mt-1 text-3xl font-extrabold tabular-nums", tone === "good" && "text-understood-ink", tone === "bad" && "text-misconception-ink")}>
        {value}
        <span className="text-base font-semibold text-ink-3">명</span>
      </p>
    </div>
  );
}

function TransitionTable({ t }: { t: Record<Category, Record<Category, number>> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] border-collapse text-[13px]">
        <caption className="mb-1 text-left text-[13px] font-semibold text-ink-3">이동 표 (행: 1차 진단 → 열: 재평가)</caption>
        <thead>
          <tr>
            <th className="p-1.5 text-left font-semibold text-ink-3" scope="col">
              1차 \ 재평가
            </th>
            {CATEGORIES.map((c) => (
              <th key={c} scope="col" className="p-1.5 text-center font-semibold text-ink-2">
                {CATEGORY_LABEL[c]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CATEGORIES.map((r) => (
            <tr key={r} className="border-t border-line">
              <th scope="row" className="p-1.5 text-left font-semibold text-ink-2">
                {CATEGORY_LABEL[r]}
              </th>
              {CATEGORIES.map((c) => {
                const v = t[r][c];
                return (
                  <td key={c} className={cx("p-1.5 text-center tabular-nums", v === 0 ? "text-ink-3/50" : "font-bold", r === c && v > 0 && "bg-canvas")}>
                    {v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StudentRow({ s }: { s: StudentChange }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-lg border border-line p-3">
      <button className="flex w-full flex-wrap items-center gap-2 text-left" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className="min-w-16 font-semibold">{s.nickname}</span>
        {s.before ? <CategoryBadge category={s.before} size="sm" /> : <span className="text-[12px] text-ink-3">응답 없음</span>}
        <span className="text-ink-3" aria-label="에서">
          →
        </span>
        {s.after ? <CategoryBadge category={s.after} size="sm" /> : <span className="text-[12px] text-ink-3">응답 없음</span>}
        {s.direction === "improved" && <span className="text-[12px] font-bold text-understood-ink">▲</span>}
        {s.direction === "declined" && <span className="text-[12px] font-bold text-misconception-ink">▼</span>}
      </button>
      {open && (
        <div className="mt-2 space-y-2 text-[13px]">
          <p className="rounded bg-canvas p-2">
            <span className="font-semibold text-ink-3">1차: </span>
            {s.beforeText ?? "—"}
          </p>
          <p className="rounded bg-canvas p-2">
            <span className="font-semibold text-ink-3">재평가: </span>
            {s.afterText ?? "—"}
          </p>
        </div>
      )}
    </li>
  );
}
