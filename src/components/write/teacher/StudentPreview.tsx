"use client";
import { policyLines } from "@/lib/write/clientTeacher";
import { STAGE_LABEL } from "@/lib/write/policy";
import type { AiPolicy } from "@/lib/write/types";

/** 학생이 시작 전에 보는 안내 요약. 정책상 '사전 안내' 역할도 한다. */
export function StudentPreview({ policy, minWords, maxWords, timeLimitMin, compact }: { policy: AiPolicy; minWords: number; maxWords: number; timeLimitMin: number; compact?: boolean }) {
  return (
    <div className="rounded-sm border border-line bg-surface">
      <div className="border-b border-line bg-night px-4 py-2 text-[13px] font-semibold text-white">학생에게 이렇게 안내됩니다</div>
      <div className="space-y-3 p-4 text-[14px] leading-relaxed">
        <p>
          <b>{timeLimitMin}분</b> 동안 영어로{" "}
          <b>
            {minWords}~{maxWords}단어
          </b>
          를 씁니다.
        </p>
        <ul className="space-y-1.5">
          {policyLines(policy).map((l) => (
            <li key={l.stage} className="flex gap-2">
              <span className="w-[4.5rem] shrink-0 font-semibold">
                <span className="mr-1 font-mono text-xs text-ink-3">{l.stage}</span>
                {STAGE_LABEL[l.stage]}
              </span>
              <span className="text-ink-2">{l.text}</span>
            </li>
          ))}
        </ul>
        <p className="text-ink-2">AI는 어느 단계에서도 글을 대신 써 주지 않습니다.</p>
        <p className="text-ink-2">{policy.paste === "block" ? "다른 곳에서 글을 붙여 넣을 수 없습니다. 시도하면 기록됩니다." : "붙여 넣을 수 있지만, 붙여 넣은 양과 시점이 기록됩니다."}</p>
        {!compact && (
          <div className="border-l-4 border-teal bg-teal/5 px-3 py-2 text-[13px] text-ink-2">
            <p className="font-semibold text-ink">기록되는 것</p>
            <p>글을 쓰는 과정(몇 초마다 저장), 붙여넣기, 다른 화면으로 이동, AI에게 묻고 받은 내용.</p>
            <p className="mt-1 font-semibold text-ink">기록하지 않는 것</p>
            <p>카메라, 다른 앱의 내용, 키 하나하나의 입력. 기록은 담당 선생님만 봅니다.</p>
          </div>
        )}
      </div>
    </div>
  );
}
