"use client";
import { useEffect, useMemo, useState } from "react";
import { ApiError } from "@/lib/client/api";
import { GROUP_LABEL, groupCounts, groupOf } from "@/lib/personalize";
import { CONFIDENCE_LABEL, type CheckDTO } from "@/lib/types";
import { Button, Card, cx, Notice, Pill, Spinner } from "../ui";
import { AnalysisView } from "./AnalysisView";
import { BlindToggle } from "./BlindReview";
import { ComparisonView } from "./ComparisonView";
import type { DashCtx } from "./Dashboard";

export function CheckPanel({ ctx, check }: { ctx: DashCtx; check: CheckDTO }) {
  const { state } = ctx;
  const responses = useMemo(() => state.responses.filter((r) => r.checkId === check.id), [state.responses, check.id]);
  const run = ctx.runFor(check.id);
  const linkedRun = check.linkedCheckId ? ctx.runFor(check.linkedCheckId) : undefined;
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const newSinceRun = run?.status === "done" ? responses.filter((r) => new Date(r.updatedAt) > new Date(run.startedAt)).length : 0;

  async function act(name: string, fn: () => Promise<unknown>) {
    setErr(null);
    setBusy(name);
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "요청을 처리하지 못했습니다.");
    } finally {
      setBusy(null);
    }
  }

  const setStatus = (status: CheckDTO["status"]) => act(status, () => ctx.call(`/checks/${check.id}`, "PATCH", { status }));
  const analyze = (mode: "ai" | "precomputed") =>
    act("analyze", async () => {
      if (check.status === "open") await ctx.call(`/checks/${check.id}`, "PATCH", { status: "closed" });
      await ctx.call(`/checks/${check.id}/analyze`, "POST", { mode });
    });

  const isDemo = state.lesson.isDemo;
  const canAI = state.aiAvailable && !isDemo;

  return (
    <div className="space-y-5">
      {check.linkedCheckId && run?.status === "done" && linkedRun?.status === "done" && (
        <ComparisonView ctx={ctx} beforeCheckId={check.linkedCheckId} afterCheck={check} beforeRun={linkedRun} afterRun={run} />
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <QuestionCard check={check} ctx={ctx} />
        <Card className="flex flex-col p-5">
          <p className="text-sm font-semibold text-ink-3">응답 현황</p>
          <p className="mt-1 text-4xl font-extrabold tabular-nums" aria-live="polite">
            {responses.length}
            <span className="text-xl font-bold text-ink-3"> / {state.participants.length}명</span>
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-canvas" aria-hidden>
            <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${state.participants.length ? (responses.length / state.participants.length) * 100 : 0}%` }} />
          </div>
          <p className="mt-2 text-[13px] text-ink-3">
            {check.status === "draft" && "아직 학생에게 보내지 않았습니다."}
            {check.status === "open" && "응답을 받는 중 · 자동으로 갱신됩니다."}
            {check.status === "closed" && "응답 마감됨"}
          </p>
          <div className="mt-4 flex flex-col gap-2">
            {check.status === "draft" && (
              <Button onClick={() => setStatus("open")} loading={busy === "open"} size="lg">
                학생에게 질문 보내기
              </Button>
            )}
            {check.status !== "draft" && (!run || run.status === "error" || newSinceRun > 0) && (
              <>
                {canAI && (
                  <Button onClick={() => analyze("ai")} loading={busy === "analyze"} disabled={responses.length === 0} size="lg">
                    {check.status === "open" ? "응답 마감하고 AI 분석" : run ? "다시 분석하기" : "AI 분석하기"}
                  </Button>
                )}
                {isDemo && (
                  <Button onClick={() => analyze("precomputed")} loading={busy === "analyze"} disabled={responses.length === 0} size="lg" variant="demo">
                    {check.status === "open" ? "응답 마감하고 분석 결과 보기" : "분석 결과 보기"}
                  </Button>
                )}
                {(canAI || isDemo) && <BlindToggle checkId={check.id} className="mt-1 rounded-lg bg-canvas p-2.5" />}
                {!canAI && !isDemo && check.status === "open" && (
                  <Button onClick={() => setStatus("closed")} loading={busy === "closed"} variant="secondary">
                    응답 마감
                  </Button>
                )}
              </>
            )}
            {check.status === "open" && (canAI || isDemo) && (
              <Button variant="ghost" size="sm" onClick={() => setStatus("closed")} loading={busy === "closed"}>
                분석 없이 응답만 마감
              </Button>
            )}
            {check.status === "closed" && (
              <Button variant="ghost" size="sm" onClick={() => setStatus("open")} loading={busy === "open"}>
                응답 다시 받기
              </Button>
            )}
          </div>
          {newSinceRun > 0 && <p className="mt-2 text-[13px] text-partial-ink">분석 이후 새로 들어오거나 수정된 답변 {newSinceRun}개가 있습니다.</p>}
          {err && (
            <Notice tone="error" className="mt-3">
              {err}
            </Notice>
          )}
        </Card>
      </div>

      {run?.status === "running" && <RunningCard startedAt={run.startedAt} count={run.responseCount} />}
      {run?.status === "error" && (
        <Notice tone="error" title="분석하지 못했습니다">
          {run.error} 학생 답변은 안전하게 저장되어 있습니다.
        </Notice>
      )}
      {run?.status === "done" ? <AnalysisView ctx={ctx} check={check} run={run} /> : <LiveResponses ctx={ctx} check={check} />}
    </div>
  );
}

function QuestionCard({ check, ctx }: { check: CheckDTO; ctx: DashCtx }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Pill className={check.kind === "reassessment" ? "bg-brand-soft text-brand-ink" : "bg-canvas text-ink-2"}>{check.kind === "reassessment" ? "재평가" : "진단 질문"}</Pill>
        {check.askConfidence && <Pill>확신도 함께 수집</Pill>}
        {check.personalization && <Pill className="bg-teal text-white">학생별 재평가</Pill>}
      </div>
      <p className="mt-3 text-[17px] leading-relaxed font-medium whitespace-pre-line">{check.prompt}</p>
      {check.personalization && <PersonalLines check={check} ctx={ctx} />}
      <p className="mt-3 text-[13px] text-ink-3">학습 목표: {ctx.state.lesson.learningGoal}</p>
      <button className="mt-3 text-sm font-semibold text-brand hover:underline" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {open ? "평가 기준 접기" : `평가 기준 ${check.criteria.length}개 보기`}
      </button>
      {open && (
        <div className="mt-2 space-y-3 text-sm">
          <ol className="space-y-1.5">
            {check.criteria.map((c, i) => (
              <li key={c.id} className="flex gap-2">
                <span className="font-semibold text-ink-3">기준 {i + 1}</span>
                <span>{c.text}</span>
              </li>
            ))}
          </ol>
          {check.expectedMisconceptions.length > 0 && (
            <div>
              <p className="font-semibold text-ink-3">교사가 예상한 오개념</p>
              <ul className="mt-1 list-disc pl-5 text-ink-2">
                {check.expectedMisconceptions.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

/** 학생별 재평가: 그룹마다 덧붙은 한 줄과 인원 */
function PersonalLines({ check, ctx }: { check: CheckDTO; ctx: DashCtx }) {
  const p = check.personalization!;
  const n = groupCounts(p, ctx.state.participants.map((x) => x.id));
  return (
    <div className="mt-3 space-y-2 text-[14px]">
      <p className="border-l-4 border-misconception bg-canvas px-3 py-2">
        <b>{GROUP_LABEL.support} · {n.support}명</b>
        <span className="block text-ink-2">생각할 거리: {p.support || "(없음)"}</span>
      </p>
      <p className="border-l-4 border-line-2 bg-canvas px-3 py-2">
        <b>{GROUP_LABEL.standard} · {n.standard}명</b>
        <span className="block text-ink-2">위 질문만 받습니다.</span>
      </p>
      <p className="border-l-4 border-understood bg-canvas px-3 py-2">
        <b>{GROUP_LABEL.challenge} · {n.challenge}명</b>
        <span className="block text-ink-2">도전 과제: {p.challenge || "(없음)"}</span>
      </p>
      <p className="text-[12px] text-ink-3">1차 판단(교사 수정 반영)으로 재평가를 보낸 순간에 나눴습니다. 평가 기준은 모든 학생이 같습니다.</p>
    </div>
  );
}

function RunningCard({ startedAt, count }: { startedAt: string; count: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const sec = Math.max(0, Math.round((now - new Date(startedAt).getTime()) / 1000));
  return (
    <Card className="flex items-center gap-4 p-5" role="status" aria-live="polite">
      <Spinner className="size-6 shrink-0 text-brand" />
      <div>
        <p className="font-semibold">AI가 답변 {count}개를 평가 기준에 따라 분석하고 있어요 · {sec}초</p>
        <p className="mt-0.5 text-sm text-ink-2">그동안 수업을 계속 진행하셔도 됩니다. 학생 이름은 AI에 전달되지 않습니다.</p>
      </div>
    </Card>
  );
}

function LiveResponses({ ctx, check }: { ctx: DashCtx; check: CheckDTO }) {
  const { state } = ctx;
  const names = new Map(state.participants.map((p) => [p.id, p.nickname]));
  const list = state.responses.filter((r) => r.checkId === check.id).slice().reverse();
  if (list.length === 0) {
    return (
      <Card className="p-8 text-center text-ink-3">
        {check.status === "draft" ? "질문을 보내면 학생 답변이 여기에 실시간으로 나타납니다." : "학생 답변을 기다리고 있어요…"}
      </Card>
    );
  }
  return (
    <Card className="p-5">
      <p className="mb-3 text-sm font-semibold text-ink-3">들어온 답변 (최신순)</p>
      <ul className="grid gap-2 md:grid-cols-2">
        {list.map((r) => (
          <li key={r.id} className="rounded-lg border border-line bg-canvas/50 p-3">
            <div className="mb-1 flex items-center justify-between gap-2 text-[13px]">
              <span className="flex items-center gap-2 font-semibold text-ink-2">
                {names.get(r.participantId) ?? "학생"}
                {check.personalization && groupOf(check.personalization, r.participantId) !== "standard" && (
                  <span
                    className={cx(
                      "rounded-sm px-1.5 py-px text-[11px] font-semibold",
                      groupOf(check.personalization, r.participantId) === "support" ? "bg-misconception-soft text-misconception-ink" : "bg-understood-soft text-understood-ink",
                    )}
                  >
                    {GROUP_LABEL[groupOf(check.personalization, r.participantId)]}
                  </span>
                )}
              </span>
              {r.confidence && <span className="text-ink-3">{CONFIDENCE_LABEL[r.confidence]}</span>}
            </div>
            <p className="text-[15px] leading-relaxed whitespace-pre-line">{r.text}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
