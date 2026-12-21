"use client";
import { useRef, useState } from "react";
import { ApiError } from "@/lib/client/api";
import type { CheckDTO } from "@/lib/types";
import { scenarioForPrompt } from "@/lib/demo/scenarios";
import { BlindToggle } from "./BlindReview";
import { Button, ButtonLink, cx } from "../ui";
import type { DashCtx } from "./Dashboard";

/** 심사위원·처음 사용하는 교사가 설명 없이 전체 순환을 체험하도록 안내하는 데모 가이드 */
export function DemoGuide({ ctx, active }: { ctx: DashCtx; active: CheckDTO }) {
  const { state } = ctx;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const streaming = useRef(false);

  const first = state.checks[0]!;
  const re = state.checks.find((c) => c.kind === "reassessment");
  const target = re ?? first;
  const run = ctx.runFor(target.id);
  const simCount = state.responses.filter((r) => r.checkId === target.id && state.participants.find((p) => p.id === r.participantId)?.isSimulated).length;
  const scenario = scenarioForPrompt(first.prompt);
  const expected = re ? scenario.round2.length : scenario.round1.length;
  const absent = scenario.round1.length - scenario.round2.length;
  const grade = scenario.gradeLabel.split(" · ")[0];
  const topic = scenario.title.replace("[데모] ", "");
  const topPatterns = scenario.round1Summary.patterns
    .map((p) => ({ label: p.label, n: scenario.round1.filter((i) => i.patterns.includes(p.key)).length }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 2);

  async function act(fn: () => Promise<unknown>) {
    setErr(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "요청을 처리하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function stream() {
    if (streaming.current) return;
    streaming.current = true;
    await act(async () => {
      for (let i = 0; i < 20; i++) {
        let r: { added: number; remaining: number };
        try {
          r = await ctx.call<{ added: number; remaining: number }>(`/checks/${target.id}/simulate`, "POST", { count: 3 });
        } catch (e) {
          // 도중에 교사가 응답을 마감하면 조용히 멈춘다
          if (e instanceof ApiError && e.status === 409) break;
          throw e;
        }
        if (r.remaining <= 0 || r.added === 0) break;
        await new Promise((res) => setTimeout(res, 450));
      }
    });
    streaming.current = false;
  }

  let step: { n: number; title: string; body: React.ReactNode; action?: React.ReactNode };
  if (first.status === "draft") {
    step = {
      n: 1,
      title: `${grade} 영어 수업, 방금 개념 설명을 마쳤습니다`,
      body: `주제: ${topic}. "이해했나요?"라고 묻는 대신, 학생 자신의 말로 설명하게 합니다. 아래 질문을 학생들에게 보내 보세요.`,
      action: <Button variant="demo" loading={busy} onClick={() => act(() => ctx.call(`/checks/${first.id}`, "PATCH", { status: "open" }))}>질문 보내기</Button>,
    };
  } else if (!re && !run && simCount < expected) {
    step = {
      n: 2,
      title: "학생들이 휴대폰으로 답하고 있습니다",
      body: (
        <>
          가상 학생 {scenario.round1.length}명의 답변이 실시간으로 들어오는 모습을 확인하세요. 휴대폰으로 <b>{location.host}/join</b>에 접속해 코드 <b>{state.lesson.joinCode}</b>를 입력하면 직접 학생으로 참여할 수도 있습니다.
        </>
      ),
      action: <Button variant="demo" loading={busy} onClick={stream}>가상 학생 {scenario.round1.length}명 응답 받기</Button>,
    };
  } else if (!re && (!run || run.status !== "done")) {
    step = {
      n: 3,
      title: "30개의 서술형 답변, 교사 혼자 수업 중에 다 읽을 수 있을까요?",
      body: "응답을 마감하고 분석 결과를 확인하세요. 실제 서비스에서는 AI가 평가 기준에 따라 분석하며, 데모에서는 미리 작성한 예시 분석을 보여줍니다.",
      action: (
        <div className="space-y-3">
          <BlindToggle checkId={first.id} className="max-w-xl rounded-lg bg-white/70 p-2.5" />
          <Button variant="demo" loading={busy} onClick={() => act(async () => { await ctx.call(`/checks/${first.id}`, "PATCH", { status: "closed" }); await ctx.call(`/checks/${first.id}/analyze`, "POST", { mode: "precomputed" }); })}>
            응답 마감하고 분석 보기
          </Button>
        </div>
      ),
    };
  } else if (!re) {
    step = {
      n: 4,
      title: "정답률이 아니라 '무엇을 오해하는지'가 보입니다",
      body: `패턴 카드에서 ${topPatterns.map((p) => `'${p.label}'(${p.n}명)`).join("과 ")}을 확인하고, 추천 활동 하나를 '이 활동 사용하기'로 고르세요. 학생별 답변의 노란 표시가 판단 근거이며, 분류는 교사가 수정할 수 있습니다. 설명을 마쳤다면 아래 '재평가 만들기'를 누르세요. 1차 결과에 따라 학생마다 한 줄(생각할 거리·도전 과제)을 덧붙여 보낼 수 있습니다.`,
      action: <Button variant="demo" onClick={() => document.getElementById("reassess-cta")?.scrollIntoView({ behavior: "smooth", block: "center" })}>재평가 버튼으로 이동</Button>,
    };
  } else if (!run && simCount < expected) {
    step = {
      n: 5,
      title: "같은 목표, 새로운 맥락으로 다시 확인합니다",
      body: `${scenario.reassessNote}${re.personalization ? " 오해가 보였던 학생은 '생각할 거리'가, 이미 이해한 학생은 '도전 과제'가 덧붙은 질문을 받았습니다." : ""} 가상 학생들의 재평가 응답을 받아 보세요.${absent > 0 ? ` (${absent}명은 결석으로 설정되어 있습니다)` : ""}`,
      action: <Button variant="demo" loading={busy} onClick={stream}>재평가 응답 받기</Button>,
    };
  } else if (!run || run.status !== "done") {
    step = {
      n: 5,
      title: "재평가 응답이 모였습니다",
      body: "응답을 마감하고 분석하면 1차 진단과 학생별로 연결된 변화가 나타납니다.",
      action: (
        <Button variant="demo" loading={busy} onClick={() => act(async () => { await ctx.call(`/checks/${re.id}`, "PATCH", { status: "closed" }); await ctx.call(`/checks/${re.id}/analyze`, "POST", { mode: "precomputed" }); })}>
          변화 확인하기
        </Button>
      ),
    };
  } else {
    step = {
      n: 6,
      title: "수업을 조정한 뒤 무엇이 달라졌는지 확인합니다",
      body: "누가 올라섰는지, 어떤 오개념이 아직 남아 있는지, 다음 수업에서 누구를 개별로 확인해야 하는지가 정리됩니다. (가상 시나리오이며 실제 학습 효과의 근거가 아닙니다)",
      action: (
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/teacher/new" variant="demo">내 수업 만들기</ButtonLink>
          <ButtonLink href="/demo" variant="secondary">다른 데모 수업 고르기</ButtonLink>
        </div>
      ),
    };
  }

  if (hidden) {
    return (
      <button className="no-print mb-4 text-sm font-semibold text-ink-2 hover:underline" onClick={() => setHidden(false)}>
        데모 안내 다시 보기
      </button>
    );
  }

  return (
    <section className="no-print mb-5 border-l-4 border-demo bg-demo-soft p-4 sm:p-5" aria-label="데모 안내">
      <div className="flex items-start gap-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-demo text-base font-bold text-white">{step.n}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold tracking-wide text-demo">데모 체험 · {step.n} / 6 · 학생 이름과 답변은 모두 지어낸 가상 데이터입니다</p>
          <p className="mt-0.5 text-[17px] font-bold text-ink">{step.title}</p>
          <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{step.body}</p>
          {step.action && <div className={cx("mt-3")}>{step.action}</div>}
          {err && <p className="mt-2 text-sm text-misconception-ink">{err}</p>}
        </div>
        <button className="shrink-0 rounded-md px-2 py-1 text-[13px] text-ink-3 hover:bg-white/60" onClick={() => setHidden(true)}>
          숨기기
        </button>
      </div>
      {active.id !== target.id && step.n >= 5 && <p className="mt-2 pl-13 text-[13px] text-ink-3">위쪽 &lsquo;재평가&rsquo; 탭을 선택하세요.</p>}
    </section>
  );
}
