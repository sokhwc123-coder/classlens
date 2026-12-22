"use client";
import { cx } from "@/components/ui";
import { useState } from "react";
import { MAX_AI_REQUESTS_PER_STAGE, MODE_HELP, MODE_LABEL, NEVER_MODE_LABEL, POLICY_PRESETS, STAGE_LABEL } from "@/lib/write/policy";
import type { AiMode, AiPolicy, Stage } from "@/lib/write/types";

const MODES: Exclude<AiMode, "off">[] = ["ask", "locate", "words"];
const KEYS = ["1", "2", "3"] as const;

/**
 * 단계 × 도움 수준 표. '대신 써 주기' 열은 늘 비어 있고 고를 수 없다 (이 도구에 없는 기능).
 */
export function PolicyEditor({ policy, onChange }: { policy: AiPolicy; onChange: (p: AiPolicy) => void }) {
  function toggle(k: (typeof KEYS)[number], m: Exclude<AiMode, "off">) {
    const sp = policy.stages[k];
    const modes = sp.modes.includes(m) ? sp.modes.filter((x) => x !== m) : MODES.filter((x) => x === m || sp.modes.includes(x));
    onChange({
      ...policy,
      stages: { ...policy.stages, [k]: { ...sp, modes } },
    });
  }
  function setMax(k: (typeof KEYS)[number], n: number) {
    const sp = policy.stages[k];
    onChange({
      ...policy,
      stages: { ...policy.stages, [k]: { ...sp, maxRequests: n } },
    });
  }

  const sameAs = (a: AiPolicy, b: AiPolicy) => JSON.stringify(a.stages) === JSON.stringify(b.stages);
  const preset = POLICY_PRESETS.find((p) => sameAs(p.policy, policy))?.id ?? "custom";
  const [custom, setCustom] = useState(preset === "custom");
  const showTable = custom || preset === "custom";

  return (
    <div>
      <fieldset>
        <legend className="sr-only">쓰는 동안 AI 사용</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {POLICY_PRESETS.map((p) => {
            const on = !showTable && preset === p.id;
            return (
              <label
                key={p.id}
                className={cx(
                  "flex cursor-pointer gap-2.5 rounded-sm border p-3",
                  on ? "border-teal bg-teal/5 ring-1 ring-teal" : "border-line-2 hover:border-ink/40",
                )}
              >
                <input
                  type="radio"
                  name="ai-preset"
                  className="mt-0.5 accent-[#3d7c77]"
                  checked={on}
                  onChange={() => {
                    setCustom(false);
                    onChange({
                      ...policy,
                      stages: structuredClone(p.policy.stages),
                    });
                  }}
                />
                <span>
                  <span className="block text-sm font-semibold">{p.label}</span>
                  <span className="block text-[13px] leading-snug text-ink-2">{p.help}</span>
                </span>
              </label>
            );
          })}
          <label
            className={cx(
              "flex cursor-pointer gap-2.5 rounded-sm border p-3",
              showTable ? "border-teal bg-teal/5 ring-1 ring-teal" : "border-line-2 hover:border-ink/40",
            )}
          >
            <input type="radio" name="ai-preset" className="mt-0.5 accent-[#3d7c77]" checked={showTable} onChange={() => setCustom(true)} />
            <span>
              <span className="block text-sm font-semibold">직접 설정</span>
              <span className="block text-[13px] leading-snug text-ink-2">단계마다 허용할 도움과 횟수를 고릅니다.</span>
            </span>
          </label>
        </div>
      </fieldset>
      {showTable && (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <caption className="sr-only">단계별 AI 도움 허용 설정</caption>
              <thead>
                <tr className="border-b-2 border-ink text-left">
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    단계
                  </th>
                  {MODES.map((m) => (
                    <th key={m} scope="col" className="px-2 py-2 text-center font-semibold" title={MODE_HELP[m]}>
                      {MODE_LABEL[m]}
                    </th>
                  ))}
                  <th scope="col" className="px-2 py-2 text-center font-semibold">
                    요청 횟수
                  </th>
                  <th scope="col" className="bg-canvas px-2 py-2 text-center font-semibold text-ink-3">
                    {NEVER_MODE_LABEL}
                  </th>
                </tr>
              </thead>
              <tbody>
                {KEYS.map((k) => {
                  const sp = policy.stages[k];
                  const off = sp.modes.length === 0;
                  return (
                    <tr key={k} className="border-b border-line">
                      <th scope="row" className="py-2.5 pr-3 text-left font-semibold whitespace-nowrap">
                        <span className="mr-1.5 font-mono text-xs text-ink-3">{k}</span>
                        {STAGE_LABEL[Number(k) as Stage]}
                        {off && <span className="ml-2 text-xs font-normal text-ink-3">AI 없음</span>}
                      </th>
                      {MODES.map((m) => {
                        const on = sp.modes.includes(m);
                        return (
                          <td key={m} className="px-2 py-2 text-center">
                            <label
                              className={cx(
                                "inline-flex size-9 cursor-pointer items-center justify-center rounded-sm border",
                                on ? "border-teal bg-teal/10" : "border-line-2 hover:border-ink/50",
                              )}
                            >
                              <input
                                type="checkbox"
                                className="size-4 accent-[#3d7c77]"
                                checked={on}
                                onChange={() => toggle(k, m)}
                                aria-label={`${STAGE_LABEL[Number(k) as Stage]} 단계 ${MODE_LABEL[m]}`}
                              />
                            </label>
                          </td>
                        );
                      })}
                      <td className="px-2 py-2 text-center">
                        <select
                          value={sp.maxRequests}
                          disabled={off}
                          onChange={(e) => setMax(k, Number(e.target.value))}
                          aria-label={`${STAGE_LABEL[Number(k) as Stage]} 단계 최대 요청 횟수`}
                          className="h-9 rounded-sm border border-line-2 bg-surface px-2 text-sm disabled:text-ink-3"
                        >
                          {Array.from({ length: MAX_AI_REQUESTS_PER_STAGE + 1 }, (_, i) => (
                            <option key={i} value={i}>
                              {i}회
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="bg-canvas px-2 py-2 text-center text-ink-3">
                        <span
                          className="inline-flex size-9 items-center justify-center rounded-sm border border-dashed border-line-2"
                          aria-label="고를 수 없음"
                        >
                          <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
                            <path d="M4 8h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                          </svg>
                        </span>
                      </td>
                    </tr>
                  );
                })}
                <tr className="border-b border-line text-ink-3">
                  <th scope="row" className="py-2.5 pr-3 text-left font-semibold whitespace-nowrap">
                    <span className="mr-1.5 font-mono text-xs">4</span>
                    {STAGE_LABEL[4]}
                  </th>
                  <td colSpan={5} className="px-2 py-2 text-[13px]">
                    점검 단계에서는 AI를 쓰지 않습니다. 학생은 체크리스트(와 AI를 허용했다면 자동 정리된 활용 내역)를 확인하고 한 줄 성찰을 씁니다.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-2 border-l-4 border-line-2 pl-3 text-[13px] leading-relaxed text-ink-2">
            <b>{NEVER_MODE_LABEL} — 이 도구에는 없음.</b> 학생 글에 없는 영어 문장(5단어 이상 이어진 것)이 AI 응답에 섞이면 서버가 그 응답을 버립니다.
            프롬프트가 아니라 코드로 막습니다.
          </p>
          <dl className="mt-3 grid gap-x-4 gap-y-1 text-[13px] text-ink-2 sm:grid-cols-3">
            {MODES.map((m) => (
              <div key={m}>
                <dt className="font-semibold text-ink">{MODE_LABEL[m]}</dt>
                <dd>{MODE_HELP[m]}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">외부 붙여넣기</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {(
            [
              ["block", "막기 (기본)", "붙여넣기가 되지 않습니다. 시도한 횟수만 기록합니다."],
              ["allow", "허용하고 기록", "붙여넣을 수 있고, 붙여넣은 양과 시점을 기록합니다."],
            ] as const
          ).map(([v, label, help]) => (
            <label
              key={v}
              className={cx(
                "flex cursor-pointer gap-2.5 rounded-sm border p-3",
                policy.paste === v ? "border-teal bg-teal/5" : "border-line-2 hover:border-ink/40",
              )}
            >
              <input
                type="radio"
                name="paste"
                className="mt-0.5 accent-[#3d7c77]"
                checked={policy.paste === v}
                onChange={() => onChange({ ...policy, paste: v })}
              />
              <span>
                <span className="block text-sm font-semibold">{label}</span>
                <span className="block text-[13px] text-ink-2">{help}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
