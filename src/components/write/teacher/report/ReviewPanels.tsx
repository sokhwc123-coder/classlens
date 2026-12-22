"use client";
import { useState } from "react";
import { Button, cx, Highlighted, inputCls, Notice } from "@/components/ui";
import { ApiError } from "@/lib/client/api";
import { tapi, timeKo } from "@/lib/write/clientTeacher";
import { FEEDBACK_TYPE_LABEL } from "@/lib/write/policy";
import type { LocateItem, Review, RubricCriterion, Source, VivaQuestion } from "@/lib/write/types";
import { SourceTag } from "../common";
import { LEVEL_NAME } from "../RubricEditor";

const RESULT: { v: NonNullable<VivaQuestion["result"]>; label: string }[] = [
  { v: "explained", label: "설명함" },
  { v: "partly", label: "일부" },
  { v: "not_explained", label: "설명 못함" },
];

type SaveFn = (body: {
  viva?: VivaQuestion[];
  rubricScores?: Record<string, 1 | 2 | 3>;
  teacherNote?: string;
  feedback?: { items: LocateItem[]; strength: string } | null;
  feedbackRelease?: boolean;
}) => Promise<Review>;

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
      const r = await tapi<{
        review?: Review;
        viva?: VivaQuestion[];
        source?: Source;
      }>(`/tasks/${taskId}/students/${studentId}/viva`, teacherKey, {
        method: "POST",
        body: {},
      });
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
          학생 자신의 문장을 인용한 질문입니다. <b>수업 중 1~2분, 학생과 일대일로</b> 물어보고 결과를 남기세요. 설명하지 못했다고 해서 부정행위로 단정하지
          않습니다.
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
                  <span className="text-ink-3">인용:</span> &ldquo;
                  <mark className="evidence">{q.quote}</mark>&rdquo;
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

// ---------- 제출 후 피드백 (AI 초안 → 교사 확인 → 학생에게) ----------

export function FeedbackPanel({
  taskId,
  studentId,
  teacherKey,
  review,
  finalText,
  submitted,
  onReview,
}: {
  taskId: string;
  studentId: string;
  teacherKey: string;
  review: Review;
  finalText: string;
  submitted: boolean;
  onReview: (r: Review) => void;
}) {
  const save = useReviewSaver(taskId, studentId, teacherKey);
  const fb = review.feedback;
  const [items, setItems] = useState<LocateItem[]>(fb?.items ?? []);
  const [strength, setStrength] = useState(fb?.strength ?? "");
  const [busy, setBusy] = useState<null | "gen" | "save" | "send">(null);
  const [err, setErr] = useState<string | null>(null);
  const released = Boolean(fb?.releasedAt);
  const dirty = Boolean(fb) && (JSON.stringify(items) !== JSON.stringify(fb!.items) || strength !== fb!.strength);

  function sync(r: Review) {
    onReview(r);
    setItems(r.feedback?.items ?? []);
    setStrength(r.feedback?.strength ?? "");
  }
  async function run(kind: "gen" | "save" | "send" | "unsend") {
    setErr(null);
    setBusy(kind === "unsend" ? "send" : kind);
    try {
      if (kind === "gen") {
        const r = await tapi<{ review: Review }>(`/tasks/${taskId}/students/${studentId}/feedback`, teacherKey, { method: "POST", body: {} });
        sync(r.review);
      } else if (kind === "save") {
        sync(await save({ feedback: { items, strength } }));
      } else {
        sync(
          await save({
            ...(dirty ? { feedback: { items, strength } } : {}),
            feedbackRelease: kind === "send",
          }),
        );
      }
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "처리하지 못했습니다.");
    } finally {
      setBusy(null);
    }
  }

  if (!submitted) return <p className="text-sm text-ink-3">제출한 뒤에 피드백 초안을 만들 수 있습니다.</p>;

  return (
    <div data-testid="feedback">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-[13px] leading-relaxed text-ink-2">
          제출한 글에서 <b>다시 볼 곳</b>(원문 인용 · 유형 · 한국어 힌트)과 잘한 점의 초안입니다. <b>고친 문장은 주지 않습니다.</b> 선생님이 읽고 빼거나 고친 뒤
          보내야 학생에게 보입니다. 점수와는 관계없습니다.
        </p>
        <div className="flex items-center gap-2">
          {fb && <SourceTag source={fb.source} />}
          {fb?.editedByTeacher && <span className="text-[11px] font-semibold text-ink-3">교사 수정</span>}
          {!released && (
            <Button size="sm" variant={fb ? "secondary" : "primary"} onClick={() => void run("gen")} loading={busy === "gen"}>
              {fb ? "초안 다시 만들기" : "피드백 초안 만들기"}
            </Button>
          )}
        </div>
      </div>
      {err && (
        <Notice tone="error" className="mt-3">
          {err}
        </Notice>
      )}
      {fb && (
        <>
          <div className="mt-3 rounded-sm border border-line bg-white px-4 py-3 text-[15px] leading-[1.8]">
            <p className="mb-1 text-xs font-semibold text-ink-3">최종 글 (다시 볼 곳 표시)</p>
            <Highlighted text={finalText} quotes={items.map((q) => q.quote)} />
          </div>
          {items.length === 0 && <p className="mt-3 text-sm text-ink-3">다시 볼 곳이 없습니다. 잘한 점만 보냅니다.</p>}
          <ol className="mt-3 space-y-2">
            {items.map((it, i) => (
              <li key={it.quote + i} className="rounded-sm border border-line bg-surface p-3" data-testid="feedback-item">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm">
                    <span className="mr-1.5 rounded-sm bg-canvas px-1.5 py-0.5 text-xs font-semibold text-ink-2">{FEEDBACK_TYPE_LABEL[it.type]}</span>
                    &ldquo;<mark className="evidence">{it.quote}</mark>&rdquo;
                  </p>
                  {!released && (
                    <button
                      className="text-xs font-semibold text-ink-3 hover:text-ink hover:underline"
                      onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}
                    >
                      빼기
                    </button>
                  )}
                </div>
                {released ? (
                  <p className="mt-1.5 text-[15px]">{it.hint}</p>
                ) : (
                  <input
                    className={inputCls + " mt-1.5 h-9 py-1 text-[15px]"}
                    value={it.hint}
                    maxLength={300}
                    aria-label={`다시 볼 곳 ${i + 1} 힌트`}
                    onChange={(e) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, hint: e.target.value } : x)))}
                  />
                )}
              </li>
            ))}
          </ol>
          <label className="mt-3 block">
            <span className="mb-1 block text-sm font-semibold">잘한 점</span>
            {released ? (
              <p className="border-l-4 border-teal bg-canvas px-3 py-2 text-[15px]">{strength || "(없음)"}</p>
            ) : (
              <input className={inputCls + " h-9 py-1 text-[15px]"} value={strength} maxLength={300} onChange={(e) => setStrength(e.target.value)} />
            )}
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {released ? (
              <>
                <span className="text-sm font-semibold text-understood-ink" role="status">
                  학생에게 보냄 · {timeKo(fb.releasedAt!)}
                </span>
                <Button size="sm" variant="secondary" onClick={() => void run("unsend")} loading={busy === "send"}>
                  보내기 취소
                </Button>
              </>
            ) : (
              <>
                <Button onClick={() => void run("send")} loading={busy === "send"} disabled={strength.trim() === "" && items.length === 0}>
                  확인했어요 · 학생에게 보내기
                </Button>
                {dirty && (
                  <Button variant="secondary" onClick={() => void run("save")} loading={busy === "save"}>
                    수정 저장
                  </Button>
                )}
                <span className="text-[13px] text-ink-3" role="status">
                  {dirty ? "저장하지 않은 수정이 있습니다." : "아직 학생에게 보이지 않습니다."}
                </span>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ---------- h. 루브릭 채점 ----------

export function RubricScoring({ rubric, review, save, onReview }: { rubric: RubricCriterion[]; review: Review; save: SaveFn; onReview: (r: Review) => void }) {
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
      <p className="mb-3 text-[13px] text-ink-2">
        채점은 선생님만 합니다. 이 도구는 AI 점수를 만들지 않습니다. 숫자는 수준 표시이며 점수 환산은 학교 규정을 따릅니다.
      </p>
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
                      className={cx(
                        "flex cursor-pointer flex-col rounded-sm border p-2.5 text-sm",
                        on ? "border-ink bg-ink/[0.04] ring-1 ring-ink" : "border-line-2 hover:border-ink/40",
                      )}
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
        <textarea
          className={inputCls + " min-h-[72px] resize-y text-sm"}
          value={note}
          maxLength={1000}
          onChange={(e) => setNote(e.target.value)}
          placeholder="학생에게 돌려줄 말, 다음에 볼 점 (이 기록은 선생님만 봅니다)"
        />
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
