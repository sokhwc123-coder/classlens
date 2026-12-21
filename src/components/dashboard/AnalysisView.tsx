"use client";
import { useMemo, useState } from "react";
import { ApiError } from "@/lib/client/api";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  CONFIDENCE_LABEL,
  effectiveCategory,
  RATING_LABEL,
  type AnalysisRunDTO,
  type Category,
  type CheckDTO,
  type ClassificationDTO,
  type PatternDTO,
  type RecommendationDTO,
} from "@/lib/types";
import { Button, Card, CategoryBadge, cx, Highlighted, Notice, Pill } from "../ui";
import type { DashCtx } from "./Dashboard";
import { BlindCompare, BlindJudge, useBlindForRun } from "./BlindReview";
import { DistributionBar } from "./DistributionBar";
import { ReassessModal } from "./ReassessModal";

type Filter = { type: "all" } | { type: "category"; value: Category } | { type: "pattern"; value: string } | { type: "review" };

export function AnalysisView({ ctx, check, run }: { ctx: DashCtx; check: CheckDTO; run: AnalysisRunDTO }) {
  const [filter, setFilter] = useState<Filter>({ type: "all" });
  const [reassessOpen, setReassessOpen] = useState(false);
  const summary = run.summary!;
  const counts = useMemo(() => {
    const c: Record<Category, number> = { understood: 0, partial: 0, misconception: 0, insufficient: 0 };
    for (const x of run.classifications) c[effectiveCategory(x)]++;
    return c;
  }, [run.classifications]);
  const reviewed = run.classifications.filter((c) => c.teacherCategory).length;
  const needsReview = run.classifications.filter((c) => needsReviewOf(c)).length;
  const hasReassessment = ctx.state.checks.some((c) => c.linkedCheckId === check.id);

  const blind = useBlindForRun(check.id, run.id);

  const scrollToResponses = () => document.getElementById("responses")?.scrollIntoView({ behavior: "smooth", block: "start" });

  // 블라인드 검토 1단계: AI 분류·근거·패턴·추천을 모두 가리고 교사가 먼저 판단
  if (blind.active)
    return (
      <div className="space-y-5">
        <SourceBanner run={run} />
        <BlindJudge ctx={ctx} run={run} checkId={check.id} />
      </div>
    );

  return (
    <div className="space-y-5">
      <SourceBanner run={run} />
      {blind.compared && <BlindCompare ctx={ctx} run={run} checkId={check.id} patterns={summary.patterns} />}

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold">학급 이해 상태</h2>
          <p className="text-[13px] text-ink-3">
            답변 {run.classifications.length}개 · 교사 검토 {reviewed}개{needsReview > 0 && ` · 검토 권장 ${needsReview}개`}
          </p>
        </div>
        {summary.classSummary && <p className="mt-2 max-w-4xl text-[15px] leading-relaxed text-ink-2">{summary.classSummary}</p>}
        <div className="mt-4">
          <DistributionBar
            counts={counts}
            total={run.classifications.length}
            selected={filter.type === "category" ? filter.value : null}
            onSelect={(c) => {
              setFilter(filter.type === "category" && filter.value === c ? { type: "all" } : { type: "category", value: c });
              scrollToResponses();
            }}
          />
        </div>
        <p className="mt-3 text-[12px] text-ink-3">분류는 이번 답변에 드러난 &lsquo;이해의 증거&rsquo;이며 점수나 성적이 아닙니다. 숫자는 교사가 수정한 분류를 반영합니다.</p>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <PatternsSection
          patterns={summary.patterns}
          run={run}
          onShow={(key) => {
            setFilter({ type: "pattern", value: key });
            scrollToResponses();
          }}
        />
        <RecommendationsSection ctx={ctx} run={run} patterns={summary.patterns} />
      </div>

      {check.kind === "diagnostic" && (
        <Card id="reassess-cta" className="flex scroll-mt-40 flex-col items-start justify-between gap-4 border-brand/30 bg-brand-soft/50 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="font-bold text-brand-ink">{hasReassessment ? "재평가를 만들었습니다" : "다음 단계: 설명 후 다시 확인하기"}</p>
            <p className="mt-0.5 text-sm text-ink-2">
              {hasReassessment
                ? "위쪽 탭에서 재평가 결과와 1차 진단 대비 변화를 확인할 수 있습니다."
                : "추가 설명을 마쳤다면, 같은 학습 목표를 새로운 맥락에서 묻는 재평가로 학생별 변화를 확인하세요."}
            </p>
          </div>
          {!hasReassessment && (
            <Button size="lg" onClick={() => setReassessOpen(true)}>
              재평가 만들기
            </Button>
          )}
        </Card>
      )}

      <ResponseReview ctx={ctx} run={run} filter={filter} setFilter={setFilter} patterns={summary.patterns} />

      <ReassessModal open={reassessOpen} onClose={() => setReassessOpen(false)} ctx={ctx} baseCheck={check} draft={summary.reassessmentDraft} />
    </div>
  );
}

function needsReviewOf(c: ClassificationDTO) {
  return !c.teacherCategory && (c.aiConfidence === "low" || c.flags.includes("instruction_like_text") || c.flags.includes("analysis_missing") || c.flags.includes("not_in_precomputed"));
}

function SourceBanner({ run }: { run: AnalysisRunDTO }) {
  if (run.source === "precomputed")
    return (
      <Notice tone="demo" title="사전 작성된 예시 분석입니다 — 실제 AI 출력이 아닙니다">
        데모용 가상 학생 답변에 대해 개발팀이 미리 작성한 분석 예시입니다. 실제 수업에서는 같은 형식으로 AI가 분석하고 교사가 검토합니다.
      </Notice>
    );
  if (run.source === "mock")
    return (
      <Notice tone="warn" title="테스트용 규칙 기반 분석 (AI 아님)">
        개발·자동화 테스트용 키워드 규칙으로 만든 결과입니다. 교육적 판단에 사용하지 마세요.
      </Notice>
    );
  return (
    <p className="text-[13px] text-ink-3">
      AI 분석 · {run.model} · {run.durationMs ? `${Math.round(run.durationMs / 1000)}초` : ""} · {new Date(run.finishedAt ?? run.startedAt).toLocaleTimeString("ko-KR")} ·
      AI의 분류는 참고용이며 교사가 수정할 수 있습니다.
    </p>
  );
}

function PatternsSection({ patterns, run, onShow }: { patterns: PatternDTO[]; run: AnalysisRunDTO; onShow: (key: string) => void }) {
  const byId = new Map(run.classifications.map((c) => [c.responseId, c]));
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-bold">반복해서 나타난 패턴</h2>
      <p className="mt-0.5 text-[13px] text-ink-3">2명 이상에게 공통으로 나타난 이해의 공백과 오개념 의심입니다.</p>
      {patterns.length === 0 ? (
        <p className="mt-4 text-sm text-ink-2">여러 학생에게 공통으로 나타난 패턴이 없습니다.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {patterns.map((p) => {
            const quotes = p.responseIds
              .map((id) => byId.get(id)?.evidence[0])
              .filter(Boolean)
              .slice(0, 2) as string[];
            return (
              <li key={p.key} className="rounded-lg border border-line p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Pill className={p.kind === "misconception" ? "bg-misconception-soft text-misconception-ink" : "bg-partial-soft text-partial-ink"}>
                      {p.kind === "misconception" ? "오개념 의심" : "이해의 공백"}
                    </Pill>
                    <p className="mt-1.5 font-bold">{p.label}</p>
                  </div>
                  <p className="shrink-0 text-2xl font-extrabold tabular-nums">
                    {p.responseIds.length}
                    <span className="text-sm font-semibold text-ink-3">명</span>
                  </p>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-ink-2">{p.description}</p>
                {quotes.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {quotes.map((q, i) => (
                      <li key={i} className="border-l-2 border-line-2 pl-2 text-[13px] text-ink-2 italic">
                        &ldquo;{q}&rdquo;
                      </li>
                    ))}
                  </ul>
                )}
                <button className="mt-2 text-sm font-semibold text-brand hover:underline" onClick={() => onShow(p.key)}>
                  해당 답변 {p.responseIds.length}개 보기 →
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function RecommendationsSection({ ctx, run, patterns }: { ctx: DashCtx; run: AnalysisRunDTO; patterns: PatternDTO[] }) {
  const recs = run.summary!.recommendations;
  const labels = new Map(patterns.map((p) => [p.key, p.label]));
  const [open, setOpen] = useState<string | null>(recs[0]?.id ?? null);
  const [err, setErr] = useState<string | null>(null);
  async function setStatus(rec: RecommendationDTO, status: RecommendationDTO["status"]) {
    setErr(null);
    try {
      await ctx.call(`/runs/${run.id}/recommendations/${rec.id}`, "PATCH", { status });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "저장하지 못했습니다.");
    }
  }
  const selected = recs.filter((r) => r.status === "selected");
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-bold">추천 교수 활동</h2>
      <p className="mt-0.5 text-[13px] text-ink-3">패턴에 맞춘 5~15분짜리 활동입니다. 수업에 쓸 활동을 고르거나 제외하세요.</p>
      {selected.length > 0 && (
        <Notice tone="success" className="mt-3">
          선택한 활동 {selected.length}개 · 약 {selected.reduce((a, r) => a + r.minutes, 0)}분
        </Notice>
      )}
      {err && (
        <Notice tone="error" className="mt-3">
          {err}
        </Notice>
      )}
      {recs.length === 0 && <p className="mt-4 text-sm text-ink-2">여러 학생에게 공통된 패턴이 없어 추천 활동이 없습니다. 개별 답변을 확인해 필요한 학생에게 직접 피드백하세요.</p>}
      <ul className="mt-4 space-y-3">
        {recs.map((r) => (
          <li key={r.id} className={cx("rounded-lg border p-4", r.status === "selected" ? "border-understood/50 bg-understood-soft/40" : r.status === "dismissed" ? "border-line opacity-60" : "border-line")}>
            <button className="flex w-full items-start justify-between gap-3 text-left" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>
              <div>
                <p className="font-bold">{r.title}</p>
                <p className="mt-1 flex flex-wrap gap-1.5">
                  <Pill>약 {r.minutes}분</Pill>
                  {r.targetPatternKeys.map((k) => (
                    <Pill key={k} className="bg-canvas text-ink-3">
                      {labels.get(k) ?? k}
                    </Pill>
                  ))}
                  {r.status === "selected" && <Pill className="bg-understood-soft text-understood-ink">수업에 사용</Pill>}
                  {r.status === "dismissed" && <Pill>제외함</Pill>}
                </p>
              </div>
              <span className="text-ink-3" aria-hidden>
                {open === r.id ? "▴" : "▾"}
              </span>
            </button>
            {open === r.id && (
              <div className="mt-3 space-y-3 text-sm">
                <p className="leading-relaxed text-ink-2">{r.why}</p>
                <div>
                  <p className="font-semibold">진행 순서</p>
                  <ol className="mt-1 list-decimal space-y-1 pl-5 text-ink-2">
                    {r.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
                {r.examples.length > 0 && (
                  <div>
                    <p className="font-semibold">판서·제시 예문</p>
                    <ul className="mt-1 space-y-1">
                      {r.examples.map((s, i) => (
                        <li key={i} className="rounded bg-canvas px-2 py-1 font-mono text-[13px]">
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {r.ccqs.length > 0 && (
                  <div>
                    <p className="font-semibold">개념 확인 질문 (CCQ)</p>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-2">
                      {r.ccqs.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="flex gap-2 pt-1">
                  {r.status !== "selected" ? (
                    <Button size="sm" onClick={() => setStatus(r, "selected")}>
                      이 활동 사용하기
                    </Button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setStatus(r, "suggested")}>
                      선택 취소
                    </Button>
                  )}
                  {r.status !== "dismissed" && (
                    <Button size="sm" variant="ghost" onClick={() => setStatus(r, "dismissed")}>
                      제외
                    </Button>
                  )}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ResponseReview({ ctx, run, filter, setFilter, patterns }: { ctx: DashCtx; run: AnalysisRunDTO; filter: Filter; setFilter: (f: Filter) => void; patterns: PatternDTO[] }) {
  const { state } = ctx;
  const respById = new Map(state.responses.map((r) => [r.id, r]));
  const names = new Map(state.participants.map((p) => [p.id, p.nickname]));
  const labels = new Map(patterns.map((p) => [p.key, p.label]));
  const check = state.checks.find((c) => c.id === run.checkId)!;

  const list = run.classifications
    .filter((c) => {
      if (filter.type === "category") return effectiveCategory(c) === filter.value;
      if (filter.type === "pattern") return c.patternKeys.includes(filter.value);
      if (filter.type === "review") return needsReviewOf(c);
      return true;
    })
    .sort((a, b) => CATEGORIES.indexOf(effectiveCategory(b)) - CATEGORIES.indexOf(effectiveCategory(a)) || (names.get(respById.get(a.responseId)?.participantId ?? "") ?? "").localeCompare(names.get(respById.get(b.responseId)?.participantId ?? "") ?? ""));

  const chips: { f: Filter; label: string }[] = [
    { f: { type: "all" }, label: `전체 ${run.classifications.length}` },
    { f: { type: "review" }, label: `검토 권장 ${run.classifications.filter(needsReviewOf).length}` },
    ...CATEGORIES.map((c) => ({ f: { type: "category", value: c } as Filter, label: `${CATEGORY_LABEL[c]} ${run.classifications.filter((x) => effectiveCategory(x) === c).length}` })),
    ...patterns.map((p) => ({ f: { type: "pattern", value: p.key } as Filter, label: `${p.label} ${p.responseIds.length}` })),
  ];
  const same = (a: Filter, b: Filter) => a.type === b.type && ("value" in a ? a.value : null) === ("value" in b ? b.value : null);

  return (
    <Card className="scroll-mt-36 p-5 sm:p-6" id="responses">
      <h2 className="text-lg font-bold">학생별 답변과 판단 근거</h2>
      <p className="mt-0.5 text-[13px] text-ink-3">노란 표시는 AI가 판단 근거로 인용한 원문입니다. 분류가 맞지 않으면 바로 수정하세요.</p>
      <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="답변 필터">
        {chips.map((c, i) => (
          <button
            key={i}
            onClick={() => setFilter(c.f)}
            aria-pressed={same(filter, c.f)}
            className={cx("rounded-full border px-3 py-1 text-[13px] font-semibold", same(filter, c.f) ? "border-ink bg-ink text-white" : "border-line-2 text-ink-2 hover:bg-canvas")}
          >
            {c.label}
          </button>
        ))}
      </div>
      <ul className="mt-4 divide-y divide-line">
        {list.length === 0 && <li className="py-6 text-center text-sm text-ink-3">해당하는 답변이 없습니다.</li>}
        {list.map((c) => {
          const r = respById.get(c.responseId);
          if (!r) return null;
          return <ReviewRow key={c.id} ctx={ctx} c={c} text={r.text} nickname={names.get(r.participantId) ?? "학생"} confidence={r.confidence} criteria={check.criteria} patternLabels={c.patternKeys.map((k) => labels.get(k) ?? k)} />;
        })}
      </ul>
    </Card>
  );
}

function ReviewRow({
  ctx,
  c,
  text,
  nickname,
  confidence,
  criteria,
  patternLabels,
}: {
  ctx: DashCtx;
  c: ClassificationDTO;
  text: string;
  nickname: string;
  confidence: 1 | 2 | 3 | null;
  criteria: CheckDTO["criteria"];
  patternLabels: string[];
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const eff = effectiveCategory(c);

  async function override(value: string) {
    setBusy(true);
    setErr(null);
    try {
      const teacherCategory = value === "__ai" ? null : (value as Category);
      await ctx.call(`/classifications/${c.id}`, "PATCH", { teacherCategory });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "저장하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }
  const [rationale, guard] = c.rationale.split(" [검증: ");

  return (
    <li className="grid gap-3 py-4 md:grid-cols-[140px_minmax(0,1fr)_200px]">
      <div className="text-sm">
        <p className="font-semibold">{nickname}</p>
        {confidence && (
          <p className="mt-0.5 text-[13px] text-ink-3" title="학생 스스로 표시한 확신도 (AI 분류에는 사용하지 않음)">
            확신도: {CONFIDENCE_LABEL[confidence]}
          </p>
        )}
        {confidence === 3 && eff === "misconception" && <p className="mt-1 text-[12px] font-semibold text-misconception-ink">확신하는 오개념일 수 있음</p>}
        {confidence === 1 && eff === "understood" && <p className="mt-1 text-[12px] font-semibold text-partial-ink">이해했지만 자신감 낮음</p>}
      </div>
      <div className="min-w-0">
        <p className="text-[15px] leading-relaxed">
          <Highlighted text={text} quotes={c.evidence} />
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
          <span className="font-semibold text-ink-3">{c.teacherCategory ? "AI 판단 근거" : "판단 근거"}:</span> {rationale}
        </p>
        {guard && <p className="mt-1 text-[12px] text-insufficient-ink">자동 검증: {guard.replace(/\]$/, "")}</p>}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {patternLabels.map((l) => (
            <Pill key={l} className="bg-canvas text-ink-3">
              {l}
            </Pill>
          ))}
          {c.flags.includes("instruction_like_text") && <Pill className="bg-insufficient-soft text-insufficient-ink">지시문 포함 — 따르지 않음</Pill>}
          {c.flags.includes("not_in_precomputed") && <Pill className="bg-demo-soft text-demo">직접 참여한 답변</Pill>}
          <button className="text-[12px] font-semibold text-brand hover:underline" onClick={() => setShowDetail((v) => !v)} aria-expanded={showDetail}>
            {showDetail ? "기준별 판단 접기" : "기준별 판단"}
          </button>
        </div>
        {showDetail && (
          <ul className="mt-2 space-y-1 rounded-lg bg-canvas p-3 text-[13px]">
            {criteria.map((cr, i) => {
              const j = c.criteria.find((x) => x.criterionId === cr.id);
              return (
                <li key={cr.id} className="flex gap-2">
                  <span className={cx("w-14 shrink-0 font-semibold", j?.rating === "met" ? "text-understood-ink" : j?.rating === "contradicted" ? "text-misconception-ink" : "text-ink-3")}>
                    {j ? RATING_LABEL[j.rating] : "—"}
                  </span>
                  <span className="text-ink-2">
                    기준 {i + 1}. {cr.text}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <CategoryBadge category={eff} teacher={Boolean(c.teacherCategory)} />
          {!c.teacherCategory && c.aiConfidence === "low" && <span className="text-[12px] font-semibold text-partial-ink">확신 낮음</span>}
        </div>
        {c.teacherCategory && c.teacherCategory !== c.aiCategory && <p className="text-[12px] text-ink-3">AI 원래 판단: {CATEGORY_LABEL[c.aiCategory]}</p>}
        <label className="block">
          <span className="sr-only">{nickname} 분류 수정</span>
          <select
            className="w-full rounded-lg border border-line-2 bg-white px-2 py-1.5 text-[13px]"
            value={c.teacherCategory ?? "__ai"}
            disabled={busy}
            onChange={(e) => override(e.target.value)}
          >
            <option value="__ai">AI 판단 유지 ({CATEGORY_LABEL[c.aiCategory]})</option>
            {CATEGORIES.map((k) => (
              <option key={k} value={k}>
                교사 판단: {CATEGORY_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        {err && <p className="text-[12px] text-misconception-ink">{err}</p>}
      </div>
    </li>
  );
}
