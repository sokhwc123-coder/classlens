import { MODE_HELP, MODE_LABEL, NEVER_MODE_LABEL, STAGE_LABEL } from "@/lib/write/policy";
import type { AiPolicy } from "@/lib/write/types";

/** 선생님이 정한 단계별 AI 도움 규칙 (학생에게 보여 주는 표) */
export function PolicyTable({ policy }: { policy: AiPolicy }) {
  const rows = (["1", "2", "3"] as const).map((k) => ({ k, label: STAGE_LABEL[Number(k) as 1 | 2 | 3], p: policy.stages[k] }));
  return (
    <div className="border border-line">
      <ul className="divide-y divide-line">
        {rows.map(({ k, label, p }) => (
          <li key={k} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-4">
            <span className="w-28 shrink-0 text-sm font-bold text-ink">
              {k}. {label}
            </span>
            <div className="min-w-0 text-sm text-ink-2">
              {p.modes.length === 0 || p.maxRequests === 0 ? (
                <p>
                  <b className="text-ink">{MODE_LABEL.off}</b>
                </p>
              ) : (
                <>
                  <p>
                    <b className="text-ink">{p.modes.map((m) => MODE_LABEL[m]).join(" · ")}</b>
                    <span className="text-ink-3"> · 최대 {p.maxRequests}번</span>
                  </p>
                  <ul className="mt-1 space-y-0.5 text-[13px] text-ink-3">
                    {p.modes.map((m) => (
                      <li key={m}>
                        {MODE_LABEL[m]}: {MODE_HELP[m]}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </li>
        ))}
        <li className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-4">
          <span className="w-28 shrink-0 text-sm font-bold text-ink">4. {STAGE_LABEL[4]}</span>
          <p className="text-sm font-bold text-ink">{MODE_LABEL.off}</p>
        </li>
        <li className="flex flex-col gap-1 bg-canvas px-4 py-3 sm:flex-row sm:gap-4">
          <span className="w-28 shrink-0 text-sm font-bold text-ink line-through decoration-ink-3">{NEVER_MODE_LABEL}</span>
          <p className="text-sm text-ink-2">어느 단계에서도 없어요. AI 도우미는 영어 문장을 대신 써 주지 않아요.</p>
        </li>
      </ul>
    </div>
  );
}
