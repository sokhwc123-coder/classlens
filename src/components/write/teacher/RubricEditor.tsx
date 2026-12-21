"use client";
import { Button, inputCls } from "@/components/ui";
import type { RubricCriterion } from "@/lib/write/types";

export const LEVEL_NAME: Record<1 | 2 | 3, string> = { 3: "잘함", 2: "보통", 1: "노력 필요" };
export const MAX_CRITERIA = 5;

export function blankCriterion(i: number): RubricCriterion {
  return {
    id: `c${i}`,
    name: "",
    levels: [
      { level: 3, descriptor: "" },
      { level: 2, descriptor: "" },
      { level: 1, descriptor: "" },
    ],
  };
}

export const DEFAULT_RUBRIC: RubricCriterion[] = [
  {
    id: "c1",
    name: "과제 수행",
    levels: [
      { level: 3, descriptor: "요구한 내용을 모두 담고 이유나 예를 들어 설명한다." },
      { level: 2, descriptor: "요구한 내용을 대부분 담았으나 설명이 짧다." },
      { level: 1, descriptor: "요구한 내용 중 빠진 것이 많다." },
    ],
  },
  {
    id: "c2",
    name: "구성과 연결",
    levels: [
      { level: 3, descriptor: "처음-중간-끝이 분명하고 연결어를 알맞게 쓴다." },
      { level: 2, descriptor: "구성은 있으나 연결이 어색한 곳이 있다." },
      { level: 1, descriptor: "문장이 나열되어 흐름을 따라가기 어렵다." },
    ],
  },
  {
    id: "c3",
    name: "언어 사용",
    levels: [
      { level: 3, descriptor: "오류가 있어도 뜻 전달에 지장이 없다." },
      { level: 2, descriptor: "오류로 뜻이 흐려지는 곳이 몇 군데 있다." },
      { level: 1, descriptor: "오류가 많아 뜻을 알기 어렵다." },
    ],
  },
];

export function RubricEditor({ rubric, onChange }: { rubric: RubricCriterion[]; onChange: (r: RubricCriterion[]) => void }) {
  function update(i: number, c: RubricCriterion) {
    onChange(rubric.map((x, j) => (j === i ? c : x)));
  }
  function add() {
    const used = new Set(rubric.map((c) => c.id));
    let n = rubric.length + 1;
    while (used.has(`c${n}`)) n++;
    onChange([...rubric, blankCriterion(n)]);
  }
  return (
    <div className="space-y-3">
      {rubric.map((c, i) => (
        <div key={c.id} className="rounded-sm border border-line bg-canvas/60 p-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-ink-3">기준 {i + 1}</span>
            <input
              className={inputCls + " h-9 flex-1 py-1.5"}
              value={c.name}
              placeholder="기준 이름 (예: 과제 수행)"
              aria-label={`기준 ${i + 1} 이름`}
              maxLength={40}
              onChange={(e) => update(i, { ...c, name: e.target.value })}
            />
            <button
              type="button"
              disabled={rubric.length <= 1}
              onClick={() => onChange(rubric.filter((_, j) => j !== i))}
              className="shrink-0 rounded-sm px-2 py-1 text-[13px] text-ink-3 hover:bg-surface disabled:opacity-40"
              aria-label={`기준 ${i + 1} 삭제`}
            >
              삭제
            </button>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {c.levels.map((l, li) => (
              <label key={l.level} className="block">
                <span className="mb-1 block text-xs font-semibold text-ink-2">
                  {l.level} · {LEVEL_NAME[l.level]}
                </span>
                <textarea
                  className={inputCls + " min-h-[96px] resize-y py-1.5 text-sm leading-snug"}
                  value={l.descriptor}
                  maxLength={200}
                  aria-label={`기준 ${i + 1} ${LEVEL_NAME[l.level]} 설명`}
                  onChange={(e) => update(i, { ...c, levels: c.levels.map((x, k) => (k === li ? { ...x, descriptor: e.target.value } : x)) })}
                />
              </label>
            ))}
          </div>
        </div>
      ))}
      <div className="flex items-center gap-3">
        <Button type="button" size="sm" variant="secondary" onClick={add} disabled={rubric.length >= MAX_CRITERIA}>
          + 기준 추가
        </Button>
        <span className="text-[13px] text-ink-3">3~5개를 권장합니다 (최대 {MAX_CRITERIA}개). 숫자는 수준 표시이며 점수 환산은 학교 규정을 따릅니다.</span>
      </div>
    </div>
  );
}
