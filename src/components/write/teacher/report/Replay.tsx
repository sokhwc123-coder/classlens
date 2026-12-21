"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/components/ui";
import { countWords, mmss, simpleDiff } from "@/lib/write/clientTeacher";
import { STAGE_LABEL } from "@/lib/write/policy";
import type { Snapshot, TrailEvent } from "@/lib/write/types";
import { eventMarks, indexForTime, MarkLegend, MarkShape, prevTextFor } from "./markers";

const SPEEDS = [1, 4, 16] as const;
const DOC_NAME: Record<number, string> = { 1: "구상 메모", 2: "초안", 3: "최종 글", 4: "최종 글" };

export function Replay({ snaps, events, idx, setIdx }: { snaps: Snapshot[]; events: TrailEvent[]; idx: number; setIdx: (i: number) => void }) {
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(4);
  const [showDeleted, setShowDeleted] = useState(true);
  const n = snaps.length;
  const marks = useMemo(() => eventMarks(events), [events]);
  const idxRef = useRef(idx);
  useEffect(() => {
    idxRef.current = idx;
  }, [idx]);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setIdx(Math.min(n - 1, idxRef.current + speed));
    }, 450);
    return () => clearInterval(t);
  }, [playing, speed, n, setIdx]);
  useEffect(() => {
    if (playing && idx >= n - 1) setPlaying(false);
  }, [idx, n, playing]);

  if (!n) return <p className="rounded-sm border border-dashed border-line-2 p-6 text-center text-sm text-ink-2">저장된 기록이 없습니다.</p>;

  const cur = snaps[idx]!;
  const prevText = prevTextFor(snaps, idx);
  const d = simpleDiff(prevText, cur.text);
  const prevT = idx > 0 ? snaps[idx - 1]!.tMs : -1;
  const between = marks.filter((m) => m.tMs > prevT && m.tMs <= cur.tMs);
  const total = snaps[n - 1]!.tMs;
  const pos = (i: number) => (n <= 1 ? 0 : (i / (n - 1)) * 100);

  return (
    <div data-testid="replay">
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => {
            if (idx >= n - 1) setIdx(0);
            setPlaying((p) => !p);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-night px-3 text-sm font-semibold text-white hover:brightness-125"
          aria-label={playing ? "일시 정지" : "재생"}
        >
          {playing ? (
            <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
              <path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
              <path d="M4 2.5l9 5.5-9 5.5z" fill="currentColor" />
            </svg>
          )}
          {playing ? "멈춤" : "재생"}
        </button>
        <div className="flex" role="group" aria-label="재생 속도">
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => setSpeed(s)}
              aria-pressed={speed === s}
              className={cx("h-9 border border-line-2 px-2.5 text-sm font-semibold -ml-px first:ml-0", speed === s ? "bg-ink text-white" : "bg-surface text-ink-2 hover:bg-canvas")}
            >
              {s}×
            </button>
          ))}
        </div>
        <button className="h-9 rounded-sm border border-line-2 px-2.5 text-sm hover:bg-canvas" onClick={() => setIdx(Math.max(0, idx - 1))} aria-label="이전 기록">
          ◀
        </button>
        <button className="h-9 rounded-sm border border-line-2 px-2.5 text-sm hover:bg-canvas" onClick={() => setIdx(Math.min(n - 1, idx + 1))} aria-label="다음 기록">
          ▶
        </button>
        <span className="ml-auto text-sm tabular-nums text-ink-2" data-testid="replay-time">
          <b className="text-ink">{mmss(cur.tMs)}</b> / {mmss(total)} · 기록 {idx + 1}/{n}
        </span>
      </div>

      {/* 슬라이더 + 사건 표시 */}
      <div className="relative mt-3 px-2">
        <div className="relative h-4" aria-hidden={false}>
          {marks.map((m, i) => {
            const at = indexForTime(snaps, m.tMs);
            return (
              <button
                key={i}
                onClick={() => setIdx(at)}
                title={`${mmss(m.tMs)} ${m.label}`}
                aria-label={`${mmss(m.tMs)} ${m.label} — 이 시점으로`}
                className="absolute top-0 -ml-[7px] size-[14px]"
                style={{ left: `${pos(at)}%` }}
              >
                <svg viewBox="0 0 14 14" className="size-full" aria-hidden>
                  <MarkShape kind={m.kind} x={7} y={7} s={5} />
                </svg>
              </button>
            );
          })}
        </div>
        <input
          type="range"
          min={0}
          max={n - 1}
          value={idx}
          onChange={(e) => {
            setPlaying(false);
            setIdx(Number(e.target.value));
          }}
          className="mt-1 w-full accent-[#3d7c77]"
          aria-label="과정 재생 위치"
          aria-valuetext={`${mmss(cur.tMs)}, ${STAGE_LABEL[cur.stage]}`}
          data-testid="replay-slider"
        />
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <MarkLegend />
        <label className="inline-flex items-center gap-1.5 text-xs text-ink-2">
          <input type="checkbox" checked={showDeleted} onChange={(e) => setShowDeleted(e.target.checked)} className="accent-[#3d7c77]" />
          지운 부분 보기
        </label>
      </div>

      <div className="mt-3 rounded-sm border border-line">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-canvas px-3 py-2 text-[13px]">
          <span className="font-semibold">
            <span className="mr-1 font-mono text-xs text-ink-3">{cur.stage}</span>
            {STAGE_LABEL[cur.stage]}
          </span>
          <span className="text-ink-3">{DOC_NAME[cur.stage]}</span>
          <span className="tabular-nums text-ink-2">{countWords(cur.text)}단어</span>
          {d.added.trim() && (
            <span className="inline-flex items-center gap-1 text-ink-2">
              <span className="inline-block h-3 w-4 bg-teal-band/50" aria-hidden />
              새로 쓴 부분 +{countWords(d.added)}단어
            </span>
          )}
          {d.removed.trim() && showDeleted && (
            <span className="inline-flex items-center gap-1 text-ink-2">
              <span className="text-ink-3 line-through">abc</span> 지운 부분
            </span>
          )}
        </div>
        {between.length > 0 && (
          <p className="border-b border-line bg-white px-3 py-1.5 text-[13px] text-ink-2">
            직전 기록 이후: {between.map((m) => m.label).join(" · ")}
          </p>
        )}
        <div className="max-h-[360px] min-h-[180px] overflow-y-auto bg-white px-4 py-3 text-[15px] leading-[1.8] whitespace-pre-wrap" data-testid="replay-text">
          {d.before}
          {showDeleted && d.removed && <del className="text-ink-3 decoration-ink-3">{d.removed}</del>}
          {d.added && <mark className="bg-teal-band/45 text-inherit">{d.added}</mark>}
          {d.after}
          {!cur.text && <span className="text-ink-3">(빈 글)</span>}
        </div>
      </div>
    </div>
  );
}

