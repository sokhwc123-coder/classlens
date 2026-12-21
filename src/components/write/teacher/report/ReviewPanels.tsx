"use client";
import { useState } from "react";
import { Button, cx, Highlighted, inputCls, Notice } from "@/components/ui";
import { ApiError } from "@/lib/client/api";
import { tapi, timeKo } from "@/lib/write/clientTeacher";
import type { Review, RubricCriterion, Source, VivaQuestion } from "@/lib/write/types";
import { SourceTag } from "../common";
import { LEVEL_NAME } from "../RubricEditor";

const RESULT: { v: NonNullable<VivaQuestion["result"]>; label: string }[] = [
  { v: "explained", label: "설명함" },
  { v: "partly", label: "일부" },
  { v: "not_explained", label: "설명 못함" },
];

type SaveFn = (body: { viva?: VivaQuestion[]; rubricScores?: Record<string, 1 | 2 | 3>; teacherNote?: string }) => Promise<Review>;

export function useReviewSaver(taskId: string, studentId: string, teacherKey: string): SaveFn {
  return async (body) => {
    const r = await tapi<{ review: Review }>(`/tasks/${taskId}/students/${studentId}/review`, teacherKey, { method: "PUT", body });
    return r.review;
  };
}

// ---------- g. 구술 확인 질문 ----------

export function VivaPanel({
  taskId,
  studentId,
  teacherKey,
  review,
  finalText,
  onReview,
}: {
  taskId: string;
  studentId: string;
  teacherKey: string;
  review: Review;
  finalText: string;
  onReview: (r: Review) => void;
}) {
  const save = useReviewSaver(taskId, studentId, teacherKey);
  const [viva, setViva] = useState<VivaQuestion[] | null>(review.viva);
  const [source, setSource] = useState<Source | null>(review.vivaSource);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  async function generate() {
    if (viva?.some((q) => q.result) && !confirm("기록한 확인 결과가 지워집니다. 질문을 새로 만들까요?")) return;
    setErr(null);
    setBusy(true);
    try {
      // 서버는 {review} (저장된 리뷰) 또는 {viva, source} 를 돌려준다
      const r = await tapi<{ review?: Review; viva?: VivaQuestion[]; source?: Source }>(`/tasks/${taskId}/students/${studentId}/viva`, teacherKey, { method: "POST", body: {} });
      const q = r.review?.viva ?? r.viva ?? [];
      const src = r.review?.vivaSource ?? r.source ?? null;
      setViva(q);
      setSource(src);
      onReview(r.review ?? { ...review, viva: q, vivaSource: src });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "질문을 만들지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function persist(next: VivaQuestion[]) {
    setSaving(true);
    setErr(null);
    try {
      const r = await save({ viva: next });
      onReview(r);
      setSavedAt(r.updatedAt ?? new Date().toISOString());
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }

  function update(i: number, patch: Partial<VivaQuestion>, now = false) {
    if (!viva) return;
    const next = viva.map((q, j) => (j === i ? { ...q, ...patch } : q));
    setViva(next);
    if (now) void persist(next);
  }

  return (
    <div data-testid="viva">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-[13px] leading-relaxed text-ink-2">
          학생 자신의 문장을 인용한 질문입니다. <b>수업 중 1~2분, 학생과 일대일로</b> 물어보고 결과를 남기세요. 설명하지 못했다고 해서 부정행위로 단정하지 않습니다.
        </p>
        <div className="flex items-center gap-2">
          {source && <SourceTag source={source} />}
          <Button size="sm" variant={viva ? "secondary" : "primary"} onClick={generate} loading={busy}>
            {viva ? "질문 다시 만들기" : "질문 만들기"}
          </Button>
        </div>
      </div>
      {err && (
        <Notice tone="error" className="mt-3">
          {err}
        </Notice>
      )}
      {viva && viva.length > 0 && (
        <>
          <div className="mt-3 rounded-sm border border-line bg-white px-4 py-3 text-[15px] leading-[1.8]">
            <p className="mb-1 text-xs font-semibold text-ink-3">최종 글 (질문이 인용한 부분 표시)</p>
            <Highlighted text={finalText} quotes={viva.map((q) => q.quote)} />
          </div>
          <ol className="mt-3 space-y-3">
            {viva.map((q, i) => (
              <li key={i} className="rounded-sm border border-line bg-surface p-3" data-testid="viva-q">
                <p className="text-sm">
                  <span className="mr-1.5 font-mono text-teal-ink">Q{i + 1}</span>
                  <span className="text-ink-3">인용:</span> &ldquo;<mark className="evidence">{q.quote}</mark>&rdquo;
                </p>
                <p className="mt-1.5 text-[16px] font-semibold">{q.question}</p>
                <p className="mt-1 text-[13px] text-ink-2">들어 볼 점: {q.lookFor}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <div className="flex" role="group" aria-label={`Q${i + 1} 확인 결과`}>
                    {RESULT.map((r) => (
                      <button
                        key={r.v}
                        onClick={() => update(i, { result: q.result === r.v ? null : r.v }, true)}
                        aria-pressed={q.result === r.v}
                        className={cx(
                          "-ml-px h-8 border px-3 text-sm font-semibold first:ml-0",
                          q.result === r.v ? "z-10 border-ink bg-ink text-white" : "border-line-2 bg-surface text-ink-2 hover:bg-canvas",
                        )}
                      >
                        {q.result === r.v && "✓ "}
                        {r.label}
                      </button>
                    ))}
                  </div>
                  <input
                    className={inputCls + " h-8 min-w-[200px] flex-1 py-1 text-sm"}
                    placeholder="메모 (선택)"
                    value={q.note}
                    maxLength={300}
                    aria-label={`Q${i + 1} 메모`}
                    onChange={(e) => update(i, { note: e.target.value })}
                    onBlur={() => viva && void persist(viva)}
                  />
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-ink-3" role="status">
            {saving ? "저장 중…" : savedAt ? `저장됨 · ${timeKo(savedAt)}` : "결과 버튼을 누르면 바로 저장됩니다."}
          </p>
        </>
      )}
    </div>
  );
}

// ---------- h. 루브릭 채점 ----------

export function RubricScoring({
  rubric,
  review,
  save,
  onReview,
}: {
  rubric: RubricCriterion[];
  review: Review;
  save: SaveFn;
  onReview: (r: Review) => void;
}) {
  const [scores, setScores] = useState<Record<string, 1 | 2 | 3>>(review.rubricScores ?? {});
  const [note, setNote] = useState(review.teacherNote ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(review.updatedAt && Object.keys(review.rubricScores ?? {}).length ? review.updatedAt : null);
  const dirty = JSON.stringify(scores) !== JSON.stringify(review.rubricScores ?? {}) || note !== (review.teacherNote ?? "");

  async function submit() {
    setErr(null);
    setBusy(true);
    try {
      const r = await save({ rubricScores: scores, teacherNote: note });
      onReview(r);
      setSavedAt(r.updatedAt ?? new Date().toISOString());
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "저장하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-testid="rubric">
      <p className="mb-3 text-[13px] text-ink-2">채점은 선생님만 합니다. 이 도구는 AI 점수를 만들지 않습니다. 숫자는 수준 표시이며 점수 환산은 학교 규정을 따릅니다.</p>
      <div className="space-y-3">
        {rubric.map((c) => (
          <fieldset key={c.id} className="rounded-sm border border-line p-3">
            <legend className="px-1 text-sm font-bold">{c.name}</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {[...c.levels]
                .sort((a, b) => b.level - a.level)
                .map((l) => {
                  const on = scores[c.id] === l.level;
                  return (
                    <label
                      key={l.level}
                      className={cx("flex cursor-pointer flex-col rounded-sm border p-2.5 text-sm", on ? "border-ink bg-ink/[0.04] ring-1 ring-ink" : "border-line-2 hover:border-ink/40")}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`rub-${c.id}`}
                          checked={on}
                          onChange={() => setScores((s) => ({ ...s, [c.id]: l.level }))}
                          className="accent-[#16202e]"
                          aria-label={`${c.name} ${l.level} ${LEVEL_NAME[l.level]}`}
                        />
                        <span className="font-semibold">
                          {l.level} · {LEVEL_NAME[l.level]}
                        </span>
                      </span>
                      <span className="mt-1 text-[13px] leading-snug text-ink-2">{l.descriptor}</span>
                    </label>
                  );
                })}
            </div>
          </fieldset>
        ))}
      </div>
      <label className="mt-3 block">
        <span className="mb-1 block text-sm font-semibold">교사 메모</span>
        <textarea className={inputCls + " min-h-[72px] resize-y text-sm"} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="학생에게 돌려줄 말, 다음에 볼 점 (이 기록은 선생님만 봅니다)" />
      </label>
      {err && (
        <Notice tone="error" className="mt-2">
          {err}
        </Notice>
      )}
      <div className="mt-3 flex items-center gap-3">
        <Button onClick={submit} loading={busy} disabled={!dirty && Boolean(savedAt)}>
          채점 저장
        </Button>
        <span className="text-[13px] text-ink-3" role="status">
          {dirty ? "저장하지 않은 변경이 있습니다." : savedAt ? `저장됨 · ${timeKo(savedAt)}` : `${Object.keys(scores).length}/${rubric.length} 기준 선택`}
        </span>
      </div>
    </div>
  );
}
