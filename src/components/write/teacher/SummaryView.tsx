"use client";
import { useCallback, useState } from "react";
import { Button, Card, cx, Notice, Spinner } from "@/components/ui";
import { ApiError } from "@/lib/client/api";
import { tapi } from "@/lib/write/clientTeacher";
import { CHECKPOINT_HELP, CHECKPOINT_LABEL, FEEDBACK_TYPE_LABEL, FOLLOWUP_LABEL, STAGE_LABEL, THRESHOLDS } from "@/lib/write/policy";
import type { CheckpointKind, ClassSummary, FollowUp, Stage } from "@/lib/write/types";
import { usePolling } from "@/lib/client/usePolling";
import { LEVEL_NAME } from "./RubricEditor";

export const THRESHOLD_TEXT: Record<CheckpointKind, string> = {
  burst_after_away: `${THRESHOLDS.awayMsForBurst / 1000}초 이상 이탈 뒤 다음 기록에서 ${THRESHOLDS.burstWords}단어 이상 증가`,
  large_paste: `허용된 붙여넣기 한 번에 ${THRESHOLDS.largePasteWords}단어 이상`,
  paste_blocked_repeated: `막힌 붙여넣기 시도 ${THRESHOLDS.pasteBlockedRepeat}회 이상`,
  final_unlike_draft: `최종 문장의 ${Math.round(THRESHOLDS.unlikeDraftRatio * 100)}% 이상이 초안에 없고 고쳐쓰기 기록이 ${THRESHOLDS.fewRevisionSnapshots}개 미만`,
};

type Row = { label: string; value: number; note?: string };

/** 가로 막대 목록 (한 색, 값은 글자로도 표시). 표 보기에서는 같은 숫자를 표로 보여 준다. */
function BarList({
  rows,
  max,
  unit,
  table,
  caption,
  colLabel,
}: {
  rows: Row[];
  max?: number;
  unit: string;
  table: boolean;
  caption: string;
  colLabel: string;
}) {
  const m = Math.max(1, max ?? Math.max(...rows.map((r) => r.value), 1));
  if (table)
    return (
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-ink/60 text-left text-[13px] text-ink-2">
            <th className="py-1.5 font-semibold">항목</th>
            <th className="py-1.5 text-right font-semibold">{colLabel}</th>
            <th className="py-1.5 pl-3 font-semibold">비고</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-b border-line">
              <td className="py-1.5">{r.label}</td>
              <td className="py-1.5 text-right tabular-nums">
                {r.value}
                {unit}
              </td>
              <td className="py-1.5 pl-3 text-ink-3">{r.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  return (
    <ul className="space-y-2" aria-label={caption}>
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[7.5rem_1fr] items-center gap-3 text-sm">
          <span className="truncate text-ink-2" title={r.label}>
            {r.label}
          </span>
          <span className="flex items-center gap-2">
            <span className="relative h-3.5 flex-1 bg-canvas" title={`${r.label}: ${r.value}${unit}${r.note ? ` · ${r.note}` : ""}`}>
              <span className="absolute inset-y-0 left-0 bg-teal" style={{ width: `${(r.value / m) * 100}%` }} />
            </span>
            <span className="w-28 shrink-0 text-[13px] tabular-nums">
              <b>
                {r.value}
                {unit}
              </b>
              {r.note && <span className="text-ink-3"> · {r.note}</span>}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const RUBRIC_SHADES: Record<"1" | "2" | "3", string> = {
  "3": "#24524e",
  "2": "#3d7c77",
  "1": "#85bbb6",
};

export function SummaryView({ taskId, teacherKey }: { taskId: string; teacherKey: string }) {
  const [table, setTable] = useState(false);
  const fetcher = useCallback((signal: AbortSignal) => tapi<ClassSummary>(`/tasks/${taskId}/summary`, teacherKey, { signal }), [taskId, teacherKey]);
  const { data: s, error } = usePolling(fetcher, 15_000);

  if (!s) {
    if (error) return <Notice tone="error">{error instanceof ApiError ? error.message : "요약을 불러오지 못했습니다."}</Notice>;
    return (
      <div className="flex justify-center py-16">
        <Spinner className="size-6 text-brand" />
      </div>
    );
  }
  const fuKeys: FollowUp[] = ["applied", "changed_own_way", "unchanged", "removed"];
  const fuTotal = fuKeys.reduce((a, k) => a + (s.followUps[k] ?? 0), 0);
  const scored = s.rubric.length ? Math.max(...s.rubric.map((r) => r.counts["1"] + r.counts["2"] + r.counts["3"])) : 0;

  return (
    <div className="space-y-5" data-testid="summary">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          <Stat label="참여" value={`${s.studentCount}명`} />
          <Stat label="제출" value={`${s.submittedCount}명`} />
          <Stat label="피드백 보냄" value={`${s.feedback.released}명`} />
          <Stat label="구술 확인 기록" value={`${s.vivaDone}명`} />
          <Stat label="루브릭 채점" value={`${scored}명`} />
        </dl>
        <Button size="sm" variant="secondary" onClick={() => setTable((v) => !v)} aria-pressed={table}>
          {table ? "막대로 보기" : "표로 보기"}
        </Button>
      </div>

      <Card className="p-5">
        <h3 className="font-bold">다음 수업 지도 포인트</h3>
        <p className="mt-0.5 text-xs text-ink-3">규칙에 따라 만든 제안 · AI 판단 아님</p>
        {s.nextSteps.length ? (
          <ul className="mt-3 space-y-1.5 text-[15px] leading-relaxed">
            {s.nextSteps.map((n, i) => (
              <li key={i} className="flex gap-2">
                <span className="font-mono text-sm text-teal-ink">{i + 1}</span>
                <span>{n}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-ink-2">아직 제안을 만들 만큼 기록이 없습니다.</p>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {s.aiDuringWriting && (
          <Card className="p-5">
            <h3 className="font-bold">단계별 AI 사용</h3>
            <p className="mt-0.5 mb-3 text-xs text-ink-3">막대 = 요청 횟수 · 옆 숫자 = 사용한 학생 수</p>
            <BarList
              table={table}
              caption="단계별 AI 요청 횟수"
              colLabel="요청"
              unit="회"
              rows={s.aiUse.map((a) => ({
                label: `${a.stage} ${STAGE_LABEL[Number(a.stage) as Stage]}`,
                value: a.requests,
                note: `학생 ${a.students}명`,
              }))}
            />
          </Card>
        )}
        <Card className="p-5">
          <h3 className="font-bold">다시 볼 곳 유형</h3>
          <p className="mt-0.5 mb-3 text-xs text-ink-3">
            제출 후 피드백 초안(보내기 전 포함)
            {s.aiDuringWriting ? " + 쓰는 중 '문제 위치만' 도움" : ""} 기준 · 막대 = 학생 수 · 옆 숫자 = 항목 수 · 초안 {s.feedback.drafted}명
          </p>
          {s.feedbackTypes.length ? (
            <BarList
              table={table}
              caption="피드백 유형별 학생 수"
              colLabel="학생"
              unit="명"
              max={s.studentCount}
              rows={[...s.feedbackTypes]
                .sort((a, b) => b.students - a.students)
                .map((f) => ({
                  label: FEEDBACK_TYPE_LABEL[f.type],
                  value: f.students,
                  note: `${f.items}개`,
                }))}
            />
          ) : (
            <p className="text-sm text-ink-2">아직 피드백 초안이 없습니다. 학생 리포트의 &lsquo;제출 후 피드백&rsquo;에서 만듭니다.</p>
          )}
        </Card>
        {s.aiDuringWriting && (
          <Card className="p-5">
            <h3 className="font-bold">피드백을 받은 뒤 학생이 한 일</h3>
            <p className="mt-0.5 mb-3 text-xs text-ink-3">AI가 가리킨 문장이 최종 글에서 어떻게 되었는지 · 전체 {fuTotal}개</p>
            <BarList
              table={table}
              caption="피드백 후속 행동"
              colLabel="항목"
              unit="개"
              rows={fuKeys.map((k) => ({
                label: FOLLOWUP_LABEL[k],
                value: s.followUps[k] ?? 0,
              }))}
            />
          </Card>
        )}
        <Card className="p-5">
          <h3 className="font-bold">확인할 지점이 있는 학생</h3>
          <p className="mt-0.5 mb-3 text-xs text-ink-3">판정이 아닙니다. 아래 기준을 넘은 곳만 표시합니다.</p>
          <ul className="space-y-2.5 text-sm">
            {(Object.keys(CHECKPOINT_LABEL) as CheckpointKind[]).map((k) => {
              const n = s.checkpoints.find((c) => c.kind === k)?.students ?? 0;
              return (
                <li key={k} className="border-b border-line pb-2 last:border-b-0" title={CHECKPOINT_HELP[k]}>
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">{CHECKPOINT_LABEL[k]}</span>
                    <span className="tabular-nums">{n}명</span>
                  </div>
                  <p className="text-xs text-ink-3">기준: {THRESHOLD_TEXT[k]}</p>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <Card className="p-5">
        <h3 className="font-bold">루브릭 채점 분포</h3>
        <p className="mt-0.5 mb-3 text-xs text-ink-3">선생님이 채점한 학생만 · AI 점수 없음</p>
        {s.rubric.every((r) => r.counts["1"] + r.counts["2"] + r.counts["3"] === 0) ? (
          <p className="text-sm text-ink-2">아직 채점한 학생이 없습니다. 학생 리포트 아래쪽에서 채점합니다.</p>
        ) : table ? (
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">기준별 채점 분포</caption>
            <thead>
              <tr className="border-b border-ink/60 text-left text-[13px] text-ink-2">
                <th className="py-1.5 font-semibold">기준</th>
                {(["3", "2", "1"] as const).map((l) => (
                  <th key={l} className="py-1.5 text-right font-semibold">
                    {l} {LEVEL_NAME[Number(l) as 1 | 2 | 3]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.rubric.map((r) => (
                <tr key={r.criterionId} className="border-b border-line">
                  <td className="py-1.5">{r.name}</td>
                  {(["3", "2", "1"] as const).map((l) => (
                    <td key={l} className="py-1.5 text-right tabular-nums">
                      {r.counts[l]}명
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap gap-4 text-xs text-ink-2">
              {(["3", "2", "1"] as const).map((l) => (
                <span key={l} className="inline-flex items-center gap-1.5">
                  <span className="size-3" style={{ background: RUBRIC_SHADES[l] }} aria-hidden />
                  {l} {LEVEL_NAME[Number(l) as 1 | 2 | 3]}
                </span>
              ))}
            </div>
            <ul className="space-y-2">
              {s.rubric.map((r) => {
                const tot = r.counts["1"] + r.counts["2"] + r.counts["3"];
                return (
                  <li key={r.criterionId} className="grid grid-cols-[7.5rem_1fr] items-center gap-3 text-sm">
                    <span className="truncate text-ink-2">{r.name}</span>
                    <span className="flex h-5 w-full gap-px bg-canvas">
                      {(["3", "2", "1"] as const).map((l) =>
                        r.counts[l] ? (
                          <span
                            key={l}
                            title={`${r.name} · ${LEVEL_NAME[Number(l) as 1 | 2 | 3]}: ${r.counts[l]}명`}
                            className={cx("flex items-center justify-center text-[11px] font-semibold", l === "1" ? "text-ink" : "text-white")}
                            style={{
                              width: `${(r.counts[l] / Math.max(1, tot)) * 100}%`,
                              background: RUBRIC_SHADES[l],
                            }}
                          >
                            {r.counts[l]}
                          </span>
                        ) : null,
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className="text-2xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}
