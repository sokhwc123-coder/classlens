"use client";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/client/api";
import { PRESENT_PERFECT } from "@/lib/templates";
import type { CheckDTO } from "@/lib/types";
import { Button, Field, inputCls, Modal, Notice } from "../ui";
import type { DashCtx } from "./Dashboard";

/** 재평가 만들기: AI(또는 예시) 초안을 교사가 검토·수정한 뒤 1차 진단과 연결해 바로 보낸다 */
export function ReassessModal({ open, onClose, ctx, baseCheck, draft }: { open: boolean; onClose: () => void; ctx: DashCtx; baseCheck: CheckDTO; draft: { prompt: string; note: string } | null }) {
  const [prompt, setPrompt] = useState("");
  const [criteria, setCriteria] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    // 예시(템플릿) 질문으로 진단한 경우, 설명+적용 과제로 미리 설계한 재평가 문항과 기준을 우선 제안한다
    const isTemplate = baseCheck.prompt === PRESENT_PERFECT.prompt;
    setPrompt(isTemplate ? PRESENT_PERFECT.reassessment.prompt : (draft?.prompt ?? ""));
    setCriteria(isTemplate ? [...PRESENT_PERFECT.reassessment.criteria] : baseCheck.criteria.map((c) => c.text));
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
