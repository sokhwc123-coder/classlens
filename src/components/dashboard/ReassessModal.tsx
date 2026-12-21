"use client";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/client/api";
import { templateForPrompt } from "@/lib/templates";
import { GROUP_HELP, GROUP_LABEL, groupFor, type PersonalGroup } from "@/lib/personalize";
import type { CheckDTO } from "@/lib/types";
import { Button, cx, Field, inputCls, Modal, Notice } from "../ui";
import type { DashCtx } from "./Dashboard";

/** 재평가 만들기: AI(또는 예시) 초안을 교사가 검토·수정한 뒤 1차 진단과 연결해 바로 보낸다 */
export function ReassessModal({ open, onClose, ctx, baseCheck, draft }: { open: boolean; onClose: () => void; ctx: DashCtx; baseCheck: CheckDTO; draft: { prompt: string; note: string } | null }) {
  const [prompt, setPrompt] = useState("");
  const [criteria, setCriteria] = useState<string[]>([]);
  const [personal, setPersonal] = useState(true);
  const [support, setSupport] = useState("");
  const [challenge, setChallenge] = useState("");
  const [busy, setBusy] = useState(false);

  // 1차 판단(교사 수정 우선)으로 학생별 그룹을 미리 계산해 보여 준다 (실제 배정은 보내는 순간 서버가 같은 규칙으로 저장)
  const run = ctx.runFor(baseCheck.id);
  const hasRun = run?.status === "done";
  const counts: Record<PersonalGroup, number> = { support: 0, standard: 0, challenge: 0 };
  if (hasRun) for (const c of run!.classifications) counts[groupFor(c.teacherCategory ?? c.aiCategory)]++;
  const unanswered = Math.max(0, ctx.state.participants.length - (hasRun ? run!.classifications.length : 0));
  counts.standard += unanswered;
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    // 예시(템플릿) 질문으로 진단한 경우, 설명+적용 과제로 미리 설계한 재평가 문항과 기준을 우선 제안한다
    const t = templateForPrompt(baseCheck.prompt);
    setPrompt(t ? t.reassessment.prompt : (draft?.prompt ?? ""));
    setCriteria(t ? [...t.reassessment.criteria] : baseCheck.criteria.map((c) => c.text));
    setSupport(t?.reassessment.personalized.support ?? "두 문장이 각각 '지금'에 대해 무엇을 말해 주는지 먼저 따져 본 뒤 답해 보세요.");
    setChallenge(t?.reassessment.personalized.challenge ?? "(선택) 같은 차이를 보여 주는 나만의 예문을 한 쌍 만들고 차이를 설명해 보세요.");
    setPersonal(true);
    setErr(null);
  }, [open, draft, baseCheck]);

  async function create() {
    setBusy(true);
    setErr(null);
    try {
      const r = await ctx.call<{ check: CheckDTO }>("/checks", "POST", {
        prompt,
        criteria,
        expectedMisconceptions: baseCheck.expectedMisconceptions,
        askConfidence: baseCheck.askConfidence,
        linkedCheckId: baseCheck.id,
        openNow: true,
        personalization: personal && hasRun ? { support, challenge } : null,
      });
      ctx.selectCheck(r.check.id);
      onClose();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "재평가를 만들지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="재평가 만들기" wide>
      <p className="text-sm leading-relaxed text-ink-2">
        같은 학습 목표를 <b>새로운 맥락</b>에서 확인합니다. 학생 답변은 1차 진단과 학생별로 연결되어 변화를 보여줍니다.
        {draft?.note && <span className="mt-1 block text-ink-3">초안 메모: {draft.note}</span>}
      </p>
      <div className="mt-4 space-y-4">
        <Field label="재평가 질문 (수정 가능)" htmlFor="re-prompt" hint="설명하기와 함께 '상황에 맞는 문장 고르고 이유 쓰기' 같은 적용 과제를 넣으면, 규칙을 외운 것인지 실제로 쓸 수 있는지 구분하는 데 도움이 됩니다.">
          <textarea id="re-prompt" rows={7} className={inputCls} value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={1500} />
        </Field>
        <Field label="평가 기준">
          <div className="space-y-2">
            {criteria.map((c, i) => (
              <input key={i} aria-label={`재평가 기준 ${i + 1}`} className={inputCls} value={c} onChange={(e) => setCriteria(criteria.map((x, j) => (j === i ? e.target.value : x)))} />
            ))}
          </div>
        </Field>

        <section className="border-t border-line pt-4" aria-label="학생별 재평가">
          <label className="flex items-start gap-2.5">
            <input type="checkbox" className="mt-1 size-4 accent-[var(--color-teal)]" checked={personal && hasRun} disabled={!hasRun} onChange={(e) => setPersonal(e.target.checked)} />
            <span>
              <span className="font-semibold">1차 결과에 따라 학생별로 다르게 주기</span>
              <span className="block text-[13px] text-ink-3">
                {hasRun
                  ? "질문과 평가 기준은 모두 같고, 학생에 따라 아래 한 줄이 덧붙습니다. 학생에게는 자기 질문만 보이며, 1차 판단 결과는 보이지 않습니다."
                  : "1차 분석 결과가 있어야 학생별로 나눌 수 있습니다."}
              </span>
            </span>
          </label>
          {personal && hasRun && (
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {(["support", "standard", "challenge"] as PersonalGroup[]).map((g) => (
                <div key={g} className={cx("border-t-4 bg-canvas p-3", g === "support" ? "border-misconception" : g === "challenge" ? "border-understood" : "border-line-2")}>
                  <p className="text-[14px] font-bold">
                    {GROUP_LABEL[g]} <span className="font-semibold text-ink-3">· {counts[g]}명</span>
                  </p>
                  <p className="mt-0.5 text-[12px] text-ink-3">{GROUP_HELP[g]}</p>
                  {g === "standard" ? (
                    <p className="mt-2 text-[13px] text-ink-2">위의 재평가 질문만 받습니다.</p>
                  ) : (
                    <textarea
                      aria-label={g === "support" ? "생각할 거리 (오개념 의심·판단 보류 학생)" : "도전 과제 (개념 이해 학생)"}
                      rows={4}
                      maxLength={200}
                      className={cx(inputCls, "mt-2 text-[14px]")}
                      value={g === "support" ? support : challenge}
                      onChange={(e) => (g === "support" ? setSupport(e.target.value) : setChallenge(e.target.value))}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      {err && (
        <Notice tone="error" className="mt-4">
          {err}
        </Notice>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          취소
        </Button>
        <Button onClick={create} loading={busy} disabled={!prompt.trim()}>
          재평가 학생에게 보내기
        </Button>
      </div>
    </Modal>
  );
}
