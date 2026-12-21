"use client";
import { useMemo, useRef, useState } from "react";
import { mmss } from "@/lib/write/clientTeacher";
import { STAGE_LABEL } from "@/lib/write/policy";
import type { Snapshot, Stage, TrailEvent } from "@/lib/write/types";
import { eventMarks, MarkLegend, MarkShape } from "./markers";

const W = 760;
const H = 240;
const M = { l: 40, r: 14, t: 22, b: 44 };

/** 시간에 따른 단어 수. 선 하나, 단계는 옅은 띠, 사건은 아래쪽 줄에 모양으로. */
export function WordChart({
  series,
  snaps,
  events,
  minWords,
  maxWords,
  cursorMs,
  onPick,
}: {
  series: [number, number][];
  snaps: Snapshot[];
  events: TrailEvent[];
  minWords: number;
  maxWords: number;
  cursorMs: number | null;
  onPick: (tMs: number) => void;
}) {
  const [table, setTable] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const marks = useMemo(() => eventMarks(events), [events]);

  // 학생이 늦게 들어오면(예: 체험) 과제 시작부터 그리면 그래프가 오른쪽 끝에 몰린다 → 첫 기록 직전 분부터 그린다.
  const tFirst = Math.min(...snaps.map((s) => s.tMs), ...series.map((p) => p[0]), Infinity);
  const tMin = Number.isFinite(tFirst) && tFirst > 3 * 60_000 ? Math.floor(tFirst / 60_000) * 60_000 : 0;
  const tMax = Math.max(tMin + 60_000, ...series.map((p) => p[0]), ...snaps.map((s) => s.tMs));
  const yMaxRaw = Math.max(maxWords, ...series.map((p) => p[1]));
  const yStep = yMaxRaw > 200 ? 50 : yMaxRaw > 80 ? 25 : 10;
  const yMax = Math.ceil(yMaxRaw / yStep) * yStep;
  const x = (t: number) => M.l + ((t - tMin) / (tMax - tMin)) * (W - M.l - M.r);
  const y = (v: number) => M.t + (1 - v / yMax) * (H - M.t - M.b);
  const span = tMax - tMin;
  const minStep = span > 30 * 60_000 ? 10 : span > 12 * 60_000 ? 5 : span > 4 * 60_000 ? 2 : 1;
  const xTicks: number[] = [];
  for (let m = Math.ceil(tMin / 60_000 / minStep) * minStep; m * 60_000 <= tMax; m += minStep) xTicks.push(m);
  const yTicks: number[] = [];
  for (let v = 0; v <= yMax; v += yStep) yTicks.push(v);

  // 단계 띠: 스냅숏의 단계가 바뀌는 지점
  const bands: { stage: Stage; from: number; to: number }[] = [];
  for (const s of snaps) {
    const last = bands[bands.length - 1];
    if (last && last.stage === s.stage) last.to = s.tMs;
    else {
      if (last) last.to = s.tMs;
      bands.push({ stage: s.stage, from: last ? s.tMs : tMin, to: s.tMs });
    }
  }
  if (bands.length) bands[bands.length - 1]!.to = tMax;

  const path = series.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join("");
  const hp = hover !== null ? series[hover] : null;

  function onMove(e: React.MouseEvent<SVGSVGElement>) {
    const r = svgRef.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const t = tMin + ((px - M.l) / (W - M.l - M.r)) * (tMax - tMin);
    let best = 0;
    for (let i = 1; i < series.length; i++) if (Math.abs(series[i]![0] - t) < Math.abs(series[best]![0] - t)) best = i;
    setHover(series.length ? best : null);
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <MarkLegend />
        <button className="text-[13px] font-semibold text-brand hover:underline" onClick={() => setTable((v) => !v)} aria-pressed={table}>
          {table ? "그래프로 보기" : "표로 보기"}
        </button>
      </div>
      {table ? (
        <div className="max-h-72 overflow-y-auto rounded-sm border border-line">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">시간에 따른 단어 수</caption>
            <thead className="sticky top-0 bg-canvas">
              <tr className="text-left text-[13px] text-ink-2">
                <th className="px-3 py-1.5 font-semibold">경과 시간</th>
                <th className="px-3 py-1.5 text-right font-semibold">단어 수</th>
                <th className="px-3 py-1.5 font-semibold">이 사이 사건</th>
              </tr>
            </thead>
            <tbody>
              {series.map((p, i) => {
                const prev = i ? series[i - 1]![0] : -1;
                const ev = marks.filter((m) => m.tMs > prev && m.tMs <= p[0]);
                return (
                  <tr key={i} className="border-t border-line">
                    <td className="px-3 py-1 tabular-nums">{mmss(p[0])}</td>
                    <td className="px-3 py-1 text-right tabular-nums">{p[1]}</td>
                    <td className="px-3 py-1 text-ink-2">{ev.map((m) => m.label).join(" · ")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full cursor-crosshair select-none"
            role="img"
            aria-label={`시간에 따른 단어 수 그래프. 마지막 ${series.at(-1)?.[1] ?? 0}단어. 표로 보기를 누르면 숫자로 볼 수 있습니다.`}
            onMouseMove={onMove}
            onMouseLeave={() => setHover(null)}
            onClick={() => hp && onPick(hp[0])}
          >
            {bands.map((b, i) => (
              <g key={i}>
                <rect x={x(b.from)} y={M.t} width={Math.max(0, x(b.to) - x(b.from))} height={H - M.t - M.b} fill={i % 2 ? "#f6f8fb" : "#eef3f2"} />
                {x(b.to) - x(b.from) > 40 && (
                  <text x={x(b.from) + 4} y={M.t - 7} fontSize="11" fill="#5d6b7e">
                    {b.stage} {STAGE_LABEL[b.stage]}
                  </text>
                )}
              </g>
            ))}
            {/* 목표 단어 범위 */}
            <rect x={M.l} y={y(maxWords)} width={W - M.l - M.r} height={Math.max(0, y(minWords) - y(maxWords))} fill="none" stroke="#85bbb6" strokeDasharray="3 3" />
            <text x={W - M.r - 2} y={y(maxWords) - 3} fontSize="10" fill="#5d6b7e" textAnchor="end">
              목표 {minWords}~{maxWords}
            </text>
            {yTicks.map((v) => (
              <g key={v}>
                <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke="#e3e8ef" strokeWidth={v === 0 ? 1.2 : 0.7} />
                <text x={M.l - 6} y={y(v) + 3.5} fontSize="10.5" fill="#5d6b7e" textAnchor="end">
                  {v}
                </text>
              </g>
            ))}
            {xTicks.map((m) => (
              <text key={m} x={x(m * 60_000)} y={H - M.b + 14} fontSize="10.5" fill="#5d6b7e" textAnchor="middle">
                {m}분
              </text>
            ))}
            <path d={path} fill="none" stroke="#16202e" strokeWidth={1.8} strokeLinejoin="round" />
            {/* 사건 줄 */}
            <line x1={M.l} x2={W - M.r} y1={H - 12} y2={H - 12} stroke="#e3e8ef" />
            {marks.map((m, i) => (
              <g key={i}>
                <title>{`${mmss(m.tMs)} ${m.label}`}</title>
                <line x1={x(m.tMs)} x2={x(m.tMs)} y1={M.t} y2={H - M.b} stroke="#cfd7e2" strokeWidth={0.8} strokeDasharray="2 3" />
                <MarkShape kind={m.kind} x={x(m.tMs)} y={H - 12} s={4.5} />
              </g>
            ))}
            {cursorMs !== null && <line x1={x(cursorMs)} x2={x(cursorMs)} y1={M.t} y2={H - M.b} stroke="#3d7c77" strokeWidth={1.5} />}
            {hp && (
              <g pointerEvents="none">
                <line x1={x(hp[0])} x2={x(hp[0])} y1={M.t} y2={H - M.b} stroke="#3d4a5c" strokeWidth={0.8} />
                <circle cx={x(hp[0])} cy={y(hp[1])} r={3.5} fill="#16202e" stroke="#fff" strokeWidth={1.2} />
              </g>
            )}
          </svg>
          {hp && (
            <div
              className="pointer-events-none absolute top-1 rounded-sm border border-line bg-white px-2 py-1 text-xs shadow-sm"
              style={{ left: `${Math.min(80, (x(hp[0]) / W) * 100)}%` }}
            >
              <b className="tabular-nums">{mmss(hp[0])}</b> · {hp[1]}단어
              <span className="block text-ink-3">눌러서 재생 위치로</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
