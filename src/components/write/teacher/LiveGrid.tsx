"use client";
import Link from "next/link";
import { cx } from "@/components/ui";
import { agoKo } from "@/lib/write/clientTeacher";
import { allowsAiDuringWriting } from "@/lib/write/policy";
import type { StudentRow, TaskDTO } from "@/lib/write/types";
import { StageBadge } from "./common";

export function byNickname(a: StudentRow, b: StudentRow) {
  return a.nickname.localeCompare(b.nickname, "ko", { numeric: true });
}

/** 학생별 진행 표. 별명 순으로만 정렬한다 (단어 수·점수 순 정렬 없음 — 서열화 금지). */
export function LiveGrid({ task, students, nowMs }: { task: TaskDTO; students: StudentRow[]; nowMs: number }) {
  // AI 없이 쓰는 과제에서는 'AI 사용' 열을 숨긴다 (늘 0)
  const aiCol = allowsAiDuringWriting(task.policy) || students.some((s) => s.aiCount > 0);
  const rows = [...students].sort(byNickname);
  if (!rows.length)
    return (
      <div className="rounded-sm border border-dashed border-line-2 bg-surface p-10 text-center text-sm text-ink-2">
        아직 참여한 학생이 없습니다. 참여 코드를 화면에 띄워 주세요.
      </div>
    );
  return (
    <div className="overflow-x-auto rounded-sm border border-line bg-surface">
      <table className="w-full min-w-[860px] border-collapse text-sm">
        <caption className="sr-only">학생별 쓰기 진행 (별명 순)</caption>
        <thead>
          <tr className="border-b-2 border-ink text-left text-[13px] text-ink-2">
            <th scope="col" className="px-3 py-2 font-semibold">
              별명 <span className="font-normal text-ink-3">(가나다순)</span>
            </th>
            <th scope="col" className="px-2 py-2 font-semibold">
              단계
            </th>
            <th scope="col" className="px-2 py-2 font-semibold">
              단어 수{" "}
              <span className="font-normal text-ink-3">
                ({task.minWords}~{task.maxWords})
              </span>
            </th>
            <th scope="col" className="px-2 py-2 font-semibold">
              마지막 입력
            </th>
            {aiCol && (
              <th scope="col" className="px-2 py-2 text-right font-semibold">
                AI 사용
              </th>
            )}
            <th scope="col" className="px-2 py-2 text-right font-semibold">
              이탈
            </th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">
              붙여넣기
            </th>
            <th scope="col" className="px-2 py-2 font-semibold">
              확인 지점
            </th>
            <th scope="col" className="px-2 py-2">
              <span className="sr-only">리포트</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} data-testid="student-row" className="group border-b border-line last:border-b-0 hover:bg-canvas">
              <th scope="row" className="px-3 py-2 text-left font-semibold">
                <Link href={`/write/teacher/${task.id}/students/${s.id}`} className="hover:underline">
                  {s.nickname}
                </Link>
                {!s.consented && <span className="ml-2 text-xs font-normal text-ink-3">안내 확인 전</span>}
              </th>
              <td className="px-2 py-2">
                <StageBadge stage={s.stage} submitted={s.submitted} />
              </td>
              <td className="px-2 py-2">
                <WordsBar words={s.words} min={task.minWords} max={task.maxWords} />
              </td>
              <td className="px-2 py-2 whitespace-nowrap text-ink-2">{s.submitted ? "제출함" : agoKo(s.lastActiveAt, nowMs)}</td>
              {aiCol && <Num n={s.aiCount} />}
              <Num n={s.awayCount} />
              <Num n={s.pasteCount} />
              <td className="px-2 py-2">
                {s.checkpointCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-ink-3/40 bg-canvas px-1.5 py-0.5 text-xs font-semibold text-ink-2">
                    <svg viewBox="0 0 16 16" className="size-3" aria-hidden>
                      <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                      <path d="M8 5v3.5M8 11v.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                    {s.checkpointCount}곳
                  </span>
                ) : (
                  <span className="text-ink-3">-</span>
                )}
              </td>
              <td className="px-2 py-2 text-right">
                <Link
                  href={`/write/teacher/${task.id}/students/${s.id}`}
                  className="text-[13px] font-semibold whitespace-nowrap text-brand hover:underline"
                  aria-label={`${s.nickname} 과정 리포트`}
                >
                  리포트 →
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Num({ n }: { n: number }) {
  return <td className={cx("px-2 py-2 text-right tabular-nums", n === 0 ? "text-ink-3" : "font-semibold text-ink")}>{n}</td>;
}

/** 단어 수 막대: 목표 범위는 옅은 띠, 현재 단어 수는 짙은 막대 */
export function WordsBar({ words, min, max }: { words: number; min: number; max: number }) {
  const scale = Math.max(max * 1.25, words, 1);
  const pct = (v: number) => `${Math.min(100, (v / scale) * 100)}%`;
  const inRange = words >= min && words <= max;
  return (
    <div className="flex items-center gap-2" title={`${words}단어 · 목표 ${min}~${max}`}>
      <div className="relative h-2.5 w-28 bg-canvas" aria-hidden>
        <div className="absolute inset-y-0 bg-teal-band/45" style={{ left: pct(min), width: `calc(${pct(max)} - ${pct(min)})` }} />
        <div className="absolute inset-y-[3px] left-0 bg-ink-2" style={{ width: pct(words) }} />
      </div>
      <span className="w-16 text-[13px] tabular-nums">
        <b>{words}</b>
        <span className="text-ink-3">{inRange ? "" : words < min ? " 부족" : " 초과"}</span>
      </span>
    </div>
  );
}
