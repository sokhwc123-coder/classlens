"use client";
import type { ReactNode } from "react";
import { Button, cx } from "@/components/ui";
import { durKo, mmss, sentenceCompare } from "@/lib/write/clientTeacher";
import {
  allowsAiDuringWriting,
  CHECKPOINT_HELP,
  CHECKPOINT_LABEL,
  FEEDBACK_TYPE_LABEL,
  FOLLOWUP_LABEL,
  L2_NOTE,
  MODE_LABEL,
  STAGE_LABEL,
} from "@/lib/write/policy";
import type { AiExchange, AiFollowUp, Checkpoint, ProcessMetrics, StudentReport, TrailEvent } from "@/lib/write/types";
import { SourceTag } from "../common";
import { THRESHOLD_TEXT } from "../SummaryView";

// ---------- c. 지표 ----------

export function MetricCards({ m, policyPaste }: { m: ProcessMetrics; policyPaste: "block" | "allow" }) {
  return (
    <div>
      <dl className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
        <Metric label="쓰기 시간" value={durKo(m.activeMs)} sub={`전체 ${durKo(m.totalMs)} 중 입력이 있던 시간`} />
        <Metric label="화면 이탈" value={`${m.awayCount}회`} sub={m.awayCount ? `합계 ${durKo(m.awayMs)}` : "없음"} />
        <Metric
          label="붙여넣기"
          value={policyPaste === "block" ? `시도 ${m.pasteBlockedCount}회` : `${m.pasteCount}회`}
          sub={policyPaste === "block" ? "막힘 설정 · 시도만 기록" : `허용 설정${m.pasteBlockedCount ? ` · 막힌 시도 ${m.pasteBlockedCount}` : ""}`}
        />
        <Metric
          label="AI 요청"
          value={`${m.aiCount}회`}
          sub={(["1", "2", "3"] as const).map((k) => `${STAGE_LABEL[Number(k) as 1 | 2 | 3]} ${m.aiByStage[k] ?? 0}`).join(" · ")}
        />
        <Metric label="지운 글자" value={`${m.deletedChars.toLocaleString()}자`} sub="고쳐 쓴 정도" />
        <Metric
          label="초안 → 최종"
          value={`${m.changedSentences}/${m.totalFinalSentences}문장`}
          sub={`바뀌거나 새로 쓴 문장 · 초안 ${m.draftWords} → 최종 ${m.finalWords}단어`}
        />
      </dl>
      <p className="mt-2 text-[13px] text-ink-3">
        한 번에 가장 많이 늘어난 양: {m.maxJumpWords}단어
        {m.maxJumpAtMs !== null ? ` (${mmss(m.maxJumpAtMs)})` : ""}. {L2_NOTE}
      </p>
    </div>
  );
}

function Metric({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="bg-surface p-3">
      <dt className="text-xs font-semibold text-ink-3">{label}</dt>
      <dd className="mt-0.5 text-xl font-bold tabular-nums">{value}</dd>
      <dd className="mt-0.5 text-[12px] leading-snug text-ink-3">{sub}</dd>
    </div>
  );
}

// ---------- d. 초안 → 최종 ----------

export function DraftDiff({ draft, final }: { draft: string; final: string }) {
  if (!draft.trim() && !final.trim()) return <p className="text-sm text-ink-2">아직 쓴 글이 없습니다.</p>;
  const c = sentenceCompare(draft, final);
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-5 bg-teal-band/45" aria-hidden />
          최종: 새로 쓰거나 고친 문장 (표시: 고침)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="text-ink-3 line-through">abc</span> 초안: 최종에 그대로 남지 않은 문장
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Col title="초안" words={draft}>
          {c.draft.length ? (
            c.draft.map((s, i) => (
              <span key={i} className={cx(!s.kept && "text-ink-3 line-through decoration-ink-3/60")}>
                {s.text}{" "}
              </span>
            ))
          ) : (
            <span className="text-ink-3">(초안 없음)</span>
          )}
        </Col>
        <Col title="최종" words={final}>
          {c.final.length ? (
            c.final.map((s, i) =>
              s.same ? (
                <span key={i}>{s.text} </span>
              ) : (
                <span key={i}>
                  <mark className="bg-teal-band/45 text-inherit">{s.text}</mark>
                  <sup className="mx-0.5 text-[10px] font-semibold text-teal-ink">고침</sup>{" "}
                </span>
              ),
            )
          ) : (
            <span className="text-ink-3">(최종 글 없음)</span>
          )}
        </Col>
      </div>
    </div>
  );
}

function Col({ title, words, children }: { title: string; words: string; children: ReactNode }) {
  const n = words.trim() ? words.trim().split(/\s+/).length : 0;
  return (
    <div className="rounded-sm border border-line">
      <p className="flex justify-between border-b border-line bg-canvas px-3 py-1.5 text-[13px] font-semibold">
        {title} <span className="font-normal text-ink-3">{n}단어</span>
      </p>
      <p className="px-3 py-2 text-[15px] leading-[1.8]">{children}</p>
    </div>
  );
}

// ---------- e. AI 활용 내역서 ----------

export function AiLog({ report, onPrint }: { report: StudentReport; onPrint: () => void }) {
  const ai = report.events.filter((e): e is TrailEvent & { data: { kind: "ai"; exchange: AiExchange } } => e.data.kind === "ai");
  return (
    <div data-testid="ai-log">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <p className="max-w-2xl text-[13px] leading-relaxed text-ink-2">
          학생이 AI에 묻고 받은 내용과, 그 뒤 해당 문장을 어떻게 했는지 자동으로 정리했습니다. 수행평가 AI 활용 관리 방안의 &lsquo;출처·사용 과정 명기&rsquo;
          기록으로 쓸 수 있습니다.
        </p>
        <Button size="sm" variant="secondary" onClick={onPrint} className="no-print">
          인쇄 / PDF로 저장
        </Button>
      </div>
      {ai.length === 0 ? (
        <p className="rounded-sm border border-line px-3 py-3 text-sm text-ink-2">
          {allowsAiDuringWriting(report.task.policy)
            ? "AI 도움을 쓰지 않았습니다."
            : "이 평가는 쓰는 동안 AI를 쓸 수 없게 설정했습니다 (AI 없이). 붙여넣기·화면 이탈 기록은 '과정 지표'와 '확인할 지점'에 있습니다."}
        </p>
      ) : (
        <ol className="space-y-3">
          {ai.map((e, i) => (
            <AiItem key={i} n={i + 1} e={e} exchange={e.data.exchange} followUps={report.followUps.filter((f) => f.eventIndex === i)} />
          ))}
        </ol>
      )}
      <div className="mt-3 rounded-sm border border-line px-3 py-2.5 break-inside-avoid">
        <p className="text-xs font-semibold text-ink-3">학생의 한 줄 성찰</p>
        <p className="mt-0.5 text-[15px]">{report.reflection.trim() || <span className="text-ink-3">(아직 없음)</span>}</p>
      </div>
    </div>
  );
}

function AiItem({ n, e, exchange, followUps }: { n: number; e: TrailEvent; exchange: AiExchange; followUps: AiFollowUp[] }) {
  const r = exchange.reply;
  return (
    <li className="rounded-sm border border-line break-inside-avoid">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-canvas px-3 py-1.5 text-[13px]">
        <span className="font-mono text-ink-3">#{n}</span>
        <span className="font-semibold">
          {e.stage} {STAGE_LABEL[e.stage]}
        </span>
        <span className="tabular-nums text-ink-2">{mmss(e.tMs)}</span>
        <span className="text-ink-2">{MODE_LABEL[exchange.mode]}</span>
        <span className="ml-auto">
          <SourceTag source={exchange.source} />
        </span>
      </div>
      <div className="grid gap-3 px-3 py-2.5 text-sm md:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="text-xs font-semibold text-ink-3">학생이 물은 것</p>
          <p className="mt-0.5">{exchange.request.trim() || <span className="text-ink-3">(글 전체 점검 요청)</span>}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-ink-3">AI가 준 것</p>
          {r.mode === "ask" && (
            <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
              {r.questions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ul>
          )}
          {r.mode === "words" && (
            <ul className="mt-0.5 space-y-0.5">
              {r.items.map((w, i) => (
                <li key={i}>
                  <b>{w.word}</b> <span className="text-ink-3">({w.pos})</span> — {w.meaning}
                </li>
              ))}
            </ul>
          )}
          {r.mode === "locate" && (
            <ul className="mt-0.5 space-y-2">
              {r.items.map((it, i) => {
                const fu = followUps.find((f) => f.quote === it.quote);
                return (
                  <li key={i} className="border-l-2 border-line-2 pl-2">
                    <p>
                      <span className="mr-1 text-xs font-semibold text-ink-3">[{FEEDBACK_TYPE_LABEL[it.type]}]</span>
                      &ldquo;<span className="bg-partial/20">{it.quote}</span>
                      &rdquo;
                    </p>
                    <p className="text-ink-2">힌트: {it.hint}</p>
                    {fu && (
                      <p className="mt-0.5 text-[13px]">
                        <span className="font-semibold">그 뒤: {FOLLOWUP_LABEL[fu.followUp]}</span>
                        {fu.after && <span className="text-ink-2"> → &ldquo;{fu.after}&rdquo;</span>}
                      </p>
                    )}
                  </li>
                );
              })}
              {r.strength && <li className="text-ink-2">잘한 점: {r.strength}</li>}
              {r.items.length === 0 && <li className="text-ink-3">짚은 곳 없음</li>}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}

// ---------- f. 확인할 지점 ----------

export function Checkpoints({ list, onJump }: { list: Checkpoint[]; onJump: (tMs: number) => void }) {
  if (!list.length) return <p className="rounded-sm border border-line px-3 py-3 text-sm text-ink-2">확인할 지점이 없습니다.</p>;
  return (
    <ul className="space-y-2" data-testid="checkpoints">
      {list.map((c, i) => (
        <li key={i} className="rounded-sm border border-line border-l-4 border-l-ink-3 bg-surface px-3 py-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold">
                {CHECKPOINT_LABEL[c.kind]}
                {c.tMs !== null && <span className="ml-2 text-sm font-normal tabular-nums text-ink-3">{mmss(c.tMs)}</span>}
              </p>
              <p className="mt-0.5 text-sm">{c.detail}</p>
              <p className="mt-1 text-[13px] text-ink-2">{CHECKPOINT_HELP[c.kind]}</p>
              <p className="mt-0.5 text-xs text-ink-3">기준: {THRESHOLD_TEXT[c.kind]}</p>
            </div>
            {c.tMs !== null && (
              <Button size="sm" variant="secondary" onClick={() => onJump(c.tMs!)} className="no-print">
                재생에서 보기
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
