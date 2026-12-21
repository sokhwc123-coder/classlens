"use client";
import { durKo, mmss } from "@/lib/write/clientTeacher";
import { MODE_LABEL, STAGE_LABEL } from "@/lib/write/policy";
import type { Snapshot, TrailEvent } from "@/lib/write/types";

export type MarkKind = "ai" | "away" | "paste" | "paste_blocked";
export interface Mark {
  tMs: number;
  kind: MarkKind;
  label: string;
}

export const MARK_NAME: Record<MarkKind, string> = { ai: "AI 요청", away: "화면 이탈", paste: "붙여넣기", paste_blocked: "막힌 붙여넣기" };

export function eventMarks(events: TrailEvent[]): Mark[] {
  const out: Mark[] = [];
  for (const e of events) {
    const d = e.data;
    if (d.kind === "ai") out.push({ tMs: e.tMs, kind: "ai", label: `AI 요청 · ${MODE_LABEL[d.exchange.mode]} (${STAGE_LABEL[e.stage]})` });
    else if (d.kind === "away") out.push({ tMs: e.tMs, kind: "away", label: `화면 이탈 ${durKo(d.ms)}` });
    else if (d.kind === "paste") out.push({ tMs: e.tMs, kind: "paste", label: `붙여넣기 ${d.words}단어` });
    else if (d.kind === "paste_blocked") out.push({ tMs: e.tMs, kind: "paste_blocked", label: `막힌 붙여넣기 시도 (${d.chars}자)` });
  }
  return out.sort((a, b) => a.tMs - b.tMs);
}

/** 모양으로 구분 (색만으로 구분하지 않음): AI = 원, 이탈 = 아래 삼각형, 붙여넣기 = 채운 네모, 막힌 붙여넣기 = 빈 네모 */
export function MarkShape({ kind, x, y, s = 5 }: { kind: MarkKind; x: number; y: number; s?: number }) {
  switch (kind) {
    case "ai":
      return <circle cx={x} cy={y} r={s} fill="#3d7c77" stroke="#fff" strokeWidth={1} />;
    case "away":
      return <path d={`M${x - s} ${y - s * 0.8}L${x + s} ${y - s * 0.8}L${x} ${y + s}Z`} fill="#3d4a5c" stroke="#fff" strokeWidth={1} />;
    case "paste":
      return <rect x={x - s * 0.85} y={y - s * 0.85} width={s * 1.7} height={s * 1.7} fill="#16202e" stroke="#fff" strokeWidth={1} />;
    case "paste_blocked":
      return <rect x={x - s * 0.75} y={y - s * 0.75} width={s * 1.5} height={s * 1.5} fill="#fff" stroke="#16202e" strokeWidth={1.6} />;
  }
}

export function MarkLegend({ kinds }: { kinds?: MarkKind[] }) {
  const list = kinds ?? (["ai", "away", "paste", "paste_blocked"] as MarkKind[]);
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-label="표시 모양 설명">
      {list.map((k) => (
        <li key={k} className="inline-flex items-center gap-1.5">
          <svg viewBox="0 0 14 14" className="size-3.5" aria-hidden>
            <MarkShape kind={k} x={7} y={7} s={5} />
          </svg>
          {MARK_NAME[k]}
        </li>
      ))}
    </ul>
  );
}

/** 스냅숏 i 의 '이전 글' (같은 글 기준. 고쳐쓰기 첫 기록은 마지막 초안과 비교) */
export function docOf(stage: number) {
  return stage === 1 ? "plan" : stage === 2 ? "draft" : "final";
}
export function prevTextFor(snaps: Snapshot[], i: number): string {
  const doc = docOf(snaps[i]!.stage);
  for (let j = i - 1; j >= 0; j--) if (docOf(snaps[j]!.stage) === doc) return snaps[j]!.text;
  if (doc === "final") for (let j = i - 1; j >= 0; j--) if (docOf(snaps[j]!.stage) === "draft") return snaps[j]!.text;
  return "";
}

/** 시각 t 를 보여 주기에 알맞은 스냅숏 번호 (t 이후 첫 기록) */
export function indexForTime(snaps: Snapshot[], t: number) {
  const i = snaps.findIndex((s) => s.tMs >= t);
  return i < 0 ? snaps.length - 1 : i;
}

export function timeLabel(ms: number) {
  return mmss(ms);
}
