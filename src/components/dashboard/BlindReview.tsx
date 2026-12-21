"use client";
import { useMemo, useState } from "react";
import { ApiError } from "@/lib/client/api";
import { setBlindPreference, useBlind, type BlindState } from "@/lib/client/blind";
import { CATEGORIES, CATEGORY_HELP, CATEGORY_LABEL, CONFIDENCE_LABEL, type AnalysisRunDTO, type Category, type ClassificationDTO, type PatternDTO } from "@/lib/types";
import { Button, CAT_STYLE, Card, CategoryBadge, CategoryIcon, cx, Highlighted, Notice } from "../ui";
import type { DashCtx } from "./Dashboard";

/** 분석 시작 전 선택: AI 결과를 보기 전에 교사가 먼저 판단 */
export function BlindToggle({ checkId, className }: { checkId: string; className?: string }) {
  const [b] = useBlind(checkId);
  return (
    <label className={cx("flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug", className)}>
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-teal" checked={b.on} onChange={(e) => setBlindPreference(checkId, e.target.checked)} />
      <span>
        <span className="font-semibold text-ink">블라인드 검토</span>
        <span className="text-ink-2"> — AI 결과를 보기 전에 내가 먼저 판단하기 (AI 판단에 끌려가는 앵커링 방지)</span>
      </span>
    </label>
  );
}

/** 블라인드 상태를 현재 분석 실행에 맞춘다 (새 분석이면 판단을 새로 시작) */
export function useBlindForRun(checkId: string, runId: string) {
  const [raw, update] = useBlind(checkId);
  const b: BlindState = raw.on && raw.runId !== runId ? { ...raw, runId, judgments: {}, revealed: false, decided: {} } : raw;
  const set = (fn: (p: BlindState) => BlindState) =>
    update((p) => {
      const base = p.on && p.runId !== runId ? { ...p, runId, judgments: {}, revealed: false, decided: {} } : p;
      return fn(base);
    });
  return { b, set, active: b.on && !b.revealed, compared: b.on && b.revealed };
}

interface RowData {
  c: ClassificationDTO;
  text: string;
  nickname: string;
  confidence: 1 | 2 | 3 | null;
}

/** 1단계: AI 결과를 가리고 교사가 판단 */
export function BlindJudge({ ctx, run, checkId }: { ctx: DashCtx; run: AnalysisRunDTO; checkId: string }) {
  const { b, set } = useBlindForRun(checkId, run.id);
  const rows = useRows(ctx, run);
  const judged = rows.filter((r) => b.judgments[r.c.id]).length;
  const [warn, setWarn] = useState(false);

  const pick = (id: string, cat: Category) => set((p) => ({ ...p, judgments: { ...p.judgments, [id]: cat } }));
  const reveal = () => {
    if (judged < rows.length && !warn) return setWarn(true);
    set((p) => ({ ...p, revealed: true }));
  };

  return (
    <Card className="border-teal/40 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-bold tracking-wide text-teal">블라인드 검토 · 1단계</p>
          <h2 className="mt-0.5 text-lg font-bold">AI 결과를 가렸습니다. 먼저 판단해 보세요</h2>
          <p className="mt-1 max-w-3xl text-[14px] leading-relaxed text-ink-2">
            답변마다 네 범주 중 하나를 고르세요. 다 고른 뒤 &lsquo;AI 판단과 비교하기&rsquo;를 누르면 AI와 판단이 다른 답변만 모아 보여 줍니다. 이 단계의 판단은 이
            브라우저에만 임시로 저장됩니다.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setBlindPreference(checkId, false)}>
          블라인드 검토 그만두기
        </Button>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-canvas" aria-hidden>
          <div className="h-full rounded-full bg-teal transition-all" style={{ width: `${rows.length ? (judged / rows.length) * 100 : 0}%` }} />
        </div>
        <p className="shrink-0 text-[13px] font-semibold tabular-nums" aria-live="polite">
          {judged} / {rows.length} 판단함
        </p>
      </div>

      <ul className="mt-4 divide-y divide-line">
        {rows.map(({ c, text, nickname, confidence }) => {
          const mine = b.judgments[c.id];
          return (
            <li key={c.id} className="grid gap-3 py-4 md:grid-cols-[120px_minmax(0,1fr)_auto] md:items-start">
              <div className="text-sm">
                <p className="font-semibold">{nickname}</p>
                {confidence && <p className="mt-0.5 text-[12px] text-ink-3">확신도: {CONFIDENCE_LABEL[confidence]}</p>}
              </div>
              <p className="text-[15px] leading-relaxed">{text}</p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:w-[250px] md:grid-cols-2" role="group" aria-label={`${nickname} 답변 판단`}>
                {CATEGORIES.map((k) => (
                  <button
                    key={k}
                    title={CATEGORY_HELP[k]}
                    aria-pressed={mine === k}
                    onClick={() => pick(c.id, k)}
                    className={cx(
                      "inline-flex items-center justify-center gap-1 rounded-full border px-2.5 py-1.5 text-[13px] font-semibold",
                      mine === k ? cx(CAT_STYLE[k].soft, CAT_STYLE[k].ink, "border-current") : "border-line-2 bg-white text-ink-2 hover:bg-canvas",
                    )}
                  >
                    <CategoryIcon category={k} />
                    {CATEGORY_LABEL[k]}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-0 -mx-5 mt-2 border-t border-line bg-white/95 px-5 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        {warn && judged < rows.length && (
          <p className="mb-2 text-[13px] text-partial-ink">아직 판단하지 않은 답변 {rows.length - judged}개는 비교에서 빠집니다. 그래도 비교하려면 한 번 더 누르세요.</p>
        )}
        <Button size="lg" onClick={reveal} disabled={judged === 0} variant="teal">
          AI 판단과 비교하기
        </Button>
      </div>
    </Card>
  );
}

/** 2단계: 일치율과 불일치 답변 */
export function BlindCompare({ ctx, run, checkId, patterns }: { ctx: DashCtx; run: AnalysisRunDTO; checkId: string; patterns: PatternDTO[] }) {
  const { b, set } = useBlindForRun(checkId, run.id);
  const rows = useRows(ctx, run);
  const [open, setOpen] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const judgedRows = rows.filter((r) => b.judgments[r.c.id]);
  const diff = judgedRows.filter((r) => b.judgments[r.c.id] !== r.c.aiCategory);
  const agree = judgedRows.length - diff.length;
  const undecided = diff.filter((r) => !decisionOf(r.c, b));

  // 같은 패턴으로 묶인 답변에 교사가 서로 다른 판단을 했는지 (채점 흔들림 점검)
  const drift = useMemo(() => {
    const out: { label: string; counts: [Category, number][] }[] = [];
    for (const p of patterns) {
      const cats = new Map<Category, number>();
      for (const id of p.responseIds) {
        const row = rows.find((r) => r.c.responseId === id);
        const mine = row && b.judgments[row.c.id];
        if (mine) cats.set(mine, (cats.get(mine) ?? 0) + 1);
      }
      if (cats.size > 1) out.push({ label: p.label, counts: [...cats.entries()] });
    }
    return out;
  }, [patterns, rows, b.judgments]);

  async function decide(r: RowData, which: "mine" | "ai") {
    setErr(null);
    setBusy(r.c.id);
    try {
      await ctx.call(`/classifications/${r.c.id}`, "PATCH", { teacherCategory: which === "mine" ? b.judgments[r.c.id] : null });
      set((p) => ({ ...p, decided: { ...p.decided, [r.c.id]: which } }));
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "저장하지 못했습니다.");
    } finally {
      setBusy(null);
    }
  }
  async function decideAllMine() {
    for (const r of undecided) await decide(r, "mine");
  }

  const pct = judgedRows.length ? Math.round((agree / judgedRows.length) * 100) : 0;

  return (
    <Card className="border-teal/40 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-bold tracking-wide text-teal">블라인드 검토 · 2단계</p>
          <h2 className="mt-0.5 text-lg font-bold">내 판단과 AI 판단 비교</h2>
        </div>
        <button className="text-sm font-semibold text-teal hover:underline" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? "접기" : "펼치기"}
        </button>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
        <Stat label="내가 판단한 답변" value={`${judgedRows.length}개`} />
        <Stat label="AI와 일치" value={`${agree}개 · ${pct}%`} />
        <Stat label="판단이 다른 답변" value={`${diff.length}개`} strong={diff.length > 0} />
      </dl>
      <p className="mt-2 text-[12px] text-ink-3">일치율은 AI가 맞다는 뜻이 아닙니다. 판단이 다른 답변은 기준을 다시 읽어 볼 지점입니다.</p>

      {open && (
        <>
          {drift.length > 0 && (
            <Notice tone="warn" className="mt-4" title="같은 패턴의 답변에 서로 다른 판단을 했습니다">
              <ul className="mt-1 space-y-0.5">
                {drift.map((d) => (
                  <li key={d.label}>
                    &lsquo;{d.label}&rsquo; — {d.counts.map(([k, n]) => `${CATEGORY_LABEL[k]} ${n}`).join(", ")}
                  </li>
                ))}
              </ul>
              <span className="mt-1 block">비슷한 답에 다른 판단을 했다면 평가 기준을 다시 확인해 보세요. (패턴 묶음은 AI가 만든 것이므로 참고만 하세요)</span>
            </Notice>
          )}
          {err && (
            <Notice tone="error" className="mt-3">
              {err}
            </Notice>
          )}
          {diff.length === 0 ? (
            <p className="mt-4 text-sm text-ink-2">판단한 모든 답변에서 AI와 판단이 같았습니다. 아래 결과를 그대로 활용하세요.</p>
          ) : (
            <>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">판단이 다른 답변 {diff.length}개 · 남은 결정 {undecided.length}개</p>
                {undecided.length > 0 && (
                  <Button size="sm" variant="secondary" onClick={decideAllMine} loading={busy !== null}>
                    남은 답변 모두 내 판단으로 확정
                  </Button>
                )}
              </div>
              <ul className="mt-2 divide-y divide-line">
                {diff.map((r) => {
                  const mine = b.judgments[r.c.id]!;
                  const d = decisionOf(r.c, b);
                  const [rationale] = r.c.rationale.split(" [검증: ");
                  return (
                    <li key={r.c.id} className="grid gap-3 py-4 md:grid-cols-[120px_minmax(0,1fr)_230px]">
                      <p className="text-sm font-semibold">{r.nickname}</p>
                      <div className="min-w-0">
                        <p className="text-[15px] leading-relaxed">
                          <Highlighted text={r.text} quotes={r.c.evidence} />
                        </p>
                        <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
                          <span className="font-semibold text-ink-3">AI 판단 근거:</span> {rationale}
                        </p>
                      </div>
                      <div className="space-y-2 text-[13px]">
                        <p className="flex items-center gap-2">
                          <span className="w-9 text-ink-3">나</span>
                          <CategoryBadge category={mine} size="sm" />
                        </p>
                        <p className="flex items-center gap-2">
                          <span className="w-9 text-ink-3">AI</span>
                          <CategoryBadge category={r.c.aiCategory} size="sm" />
                        </p>
                        {d ? (
                          <p className="font-semibold text-understood-ink">{d === "mine" ? "내 판단으로 확정함" : "AI 판단을 채택함"}</p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <Button size="sm" onClick={() => decide(r, "mine")} loading={busy === r.c.id} variant="teal">
                              내 판단으로 확정
                            </Button>
                            <Button size="sm" variant="secondary" onClick={() => decide(r, "ai")} disabled={busy === r.c.id}>
                              AI 판단 채택
                            </Button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      )}
    </Card>
  );
}

function decisionOf(c: ClassificationDTO, b: BlindState): "mine" | "ai" | null {
  const d = b.decided[c.id];
  if (d === "mine" && c.teacherCategory === b.judgments[c.id]) return "mine";
  if (d === "ai" && !c.teacherCategory) return "ai";
  // 다른 화면(학생별 답변 목록)에서 이미 같은 판단으로 수정했다면 확정으로 본다
  if (c.teacherCategory && c.teacherCategory === b.judgments[c.id]) return "mine";
  return null;
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-lg bg-canvas px-2 py-3">
      <dt className="text-[12px] text-ink-3">{label}</dt>
      <dd className={cx("mt-0.5 text-[18px] font-extrabold tabular-nums", strong && "text-misconception-ink")}>{value}</dd>
    </div>
  );
}

function useRows(ctx: DashCtx, run: AnalysisRunDTO): RowData[] {
  const { state } = ctx;
  return useMemo(() => {
    const respById = new Map(state.responses.map((r) => [r.id, r]));
    const names = new Map(state.participants.map((p) => [p.id, p.nickname]));
    return run.classifications
      .map((c) => {
        const r = respById.get(c.responseId);
        return r ? { c, text: r.text, nickname: names.get(r.participantId) ?? "학생", confidence: r.confidence } : null;
      })
      .filter((x): x is RowData => x !== null)
      .sort((a, b) => a.nickname.localeCompare(b.nickname, "ko"));
  }, [state.responses, state.participants, run.classifications]);
}
