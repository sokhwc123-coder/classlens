// 쓰기 발자국: 과정 지표·확인 지점·AI 피드백 후속 행동. 순수 함수 (DB·화면·네트워크 없음).
// 설계: docs/writetrail/DESIGN.md §8. 문턱값은 policy.ts THRESHOLDS 한곳에서만 가져온다.
import { SNAPSHOT_INTERVAL_MS, STAGE_LABEL, THRESHOLDS } from "./policy";
import type {
  AiFollowUp,
  AiPolicy,
  Checkpoint,
  LocateItem,
  ProcessMetrics,
  Snapshot,
  Stage,
  TrailEvent,
} from "./types";
import { countWords, normalizeForMatch, splitSentences, tokenEditRatio, tokenJaccard } from "./text";

export interface ProcessInput {
  snapshots: Snapshot[];
  events: TrailEvent[];
  draftText: string;
  finalText: string;
  /** 제출 시각. snapshots·events 의 tMs 와 같은 기준(과제 시작 후 경과 ms). 미제출이면 null */
  submittedAtMs: number | null;
}

/** 한 스냅숏 간격 안의 '입력 시간'으로 인정하는 최대 길이 */
const ACTIVE_GAP_CAP_MS = 2 * SNAPSHOT_INTERVAL_MS;
const MAX_SERIES_POINTS = 120;

/** 단계 → 글 종류. 3(고쳐쓰기)·4(점검)는 같은 최종 글을 고친다 */
type Doc = "plan" | "draft" | "final";
const docOf = (s: Stage): Doc => (s === 1 ? "plan" : s === 2 ? "draft" : "final");

/** 스냅숏 하나와 '같은 글의 바로 앞 상태' */
interface Step {
  tMs: number;
  stage: Stage;
  doc: Doc;
  prevText: string;
  text: string;
  /** 시간상 바로 앞 스냅숏(단계 무관)과의 간격 */
  gapMs: number;
}

function sortedSnapshots(snapshots: Snapshot[]): Snapshot[] {
  return snapshots
    .map((s, i) => ({ s, i }))
    .sort((a, b) => a.s.tMs - b.s.tMs || a.i - b.i)
    .map((x) => x.s);
}

/**
 * 스냅숏을 '같은 글의 앞 상태 → 지금 상태' 단계로 바꾼다.
 * 최종 글(3·4단계)의 첫 스냅숏은 초안(draftText)에서 시작한다 — 고쳐쓰기는 초안을 이어서 고치기 때문.
 * 구상·초안의 첫 스냅숏은 빈 글에서 시작한다.
 */
function buildSteps(snapshots: Snapshot[], draftText: string): Step[] {
  const last: Partial<Record<Doc, string>> = {};
  const steps: Step[] = [];
  let prevT: number | null = null;
  for (const s of sortedSnapshots(snapshots)) {
    const doc = docOf(s.stage);
    const prevText = last[doc] ?? (doc === "final" ? draftText : "");
    steps.push({
      tMs: s.tMs,
      stage: s.stage,
      doc,
      prevText,
      text: s.text,
      gapMs: prevT === null ? Math.max(0, s.tMs) : Math.max(0, s.tMs - prevT),
    });
    last[doc] = s.text;
    prevT = s.tMs;
  }
  return steps;
}

/** 앞뒤 공통 부분을 뺀 가운데에서 지워진 글자 수 */
export function removedChars(before: string, after: string): number {
  const max = Math.min(before.length, after.length);
  let p = 0;
  while (p < max && before[p] === after[p]) p++;
  let q = 0;
  while (q < max - p && before[before.length - 1 - q] === after[after.length - 1 - q]) q++;
  return before.length - p - q;
}

function downsample<T>(xs: T[], max: number): T[] {
  if (xs.length <= max) return xs.slice();
  const out: T[] = [];
  for (let i = 0; i < max; i++) out.push(xs[Math.round((i * (xs.length - 1)) / (max - 1))]);
  return out;
}

function changedSentenceCount(draftText: string, finalText: string): { changed: number; total: number } {
  const draftSet = new Set(splitSentences(draftText).map(normalizeForMatch));
  const finals = splitSentences(finalText).map(normalizeForMatch).filter(Boolean);
  return { changed: finals.filter((s) => !draftSet.has(s)).length, total: finals.length };
}

export function computeMetrics(input: ProcessInput): ProcessMetrics {
  const { snapshots, events, draftText, finalText, submittedAtMs } = input;
  const steps = buildSteps(snapshots, draftText);

  let activeMs = 0;
  let deletedChars = 0;
  let maxJumpWords = 0;
  let maxJumpAtMs: number | null = null;
  for (const st of steps) {
    if (st.text !== st.prevText) activeMs += Math.min(st.gapMs, ACTIVE_GAP_CAP_MS);
    deletedChars += removedChars(st.prevText, st.text);
    if (st.doc !== "plan") {
      const jump = countWords(st.text) - countWords(st.prevText);
      if (jump > maxJumpWords) {
        maxJumpWords = jump;
        maxJumpAtMs = st.tMs;
      }
    }
  }

  const times = [...snapshots.map((s) => s.tMs), ...events.map((e) => e.tMs)];
  const first = times.length ? Math.min(...times) : 0;
  const lastRecord = times.length ? Math.max(...times) : 0;
  const end = submittedAtMs ?? lastRecord;
  const totalMs = times.length || submittedAtMs !== null ? Math.max(0, end - first) : 0;

  let awayCount = 0;
  let awayMs = 0;
  let pasteCount = 0;
  let pasteBlockedCount = 0;
  let aiCount = 0;
  const aiByStage: Record<"1" | "2" | "3", number> = { "1": 0, "2": 0, "3": 0 };
  for (const e of events) {
    const d = e.data;
    if (d.kind === "away") {
      awayCount++;
      awayMs += Math.max(0, d.ms);
    } else if (d.kind === "paste") pasteCount++;
    else if (d.kind === "paste_blocked") pasteBlockedCount++;
    else if (d.kind === "ai") {
      aiCount++;
      if (e.stage <= 3) aiByStage[String(e.stage) as "1" | "2" | "3"]++;
    }
  }

  const { changed, total } = changedSentenceCount(draftText, finalText);
  const series: [number, number][] = sortedSnapshots(snapshots)
    .filter((s) => s.stage >= 2)
    .map((s) => [s.tMs, countWords(s.text)]);

  return {
    activeMs,
    totalMs,
    awayCount,
    awayMs,
    pasteCount,
    pasteBlockedCount,
    aiCount,
    aiByStage,
    deletedChars,
    maxJumpWords,
    maxJumpAtMs,
    draftWords: countWords(draftText),
    finalWords: countWords(finalText),
    changedSentences: changed,
    totalFinalSentences: total,
    wordSeries: downsample(series, MAX_SERIES_POINTS),
  };
}

/** 한국어 시간 표기: "45초", "3분 05초", "1시간 02분" */
export function formatDuration(ms: number): string {
  const sec = Math.max(0, Math.round((Number.isFinite(ms) ? ms : 0) / 1000));
  if (sec < 60) return `${sec}초`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m < 60) return `${m}분 ${String(s).padStart(2, "0")}초`;
  return `${Math.floor(m / 60)}시간 ${String(m % 60).padStart(2, "0")}분`;
}

/**
 * 확인할 지점 (판정이 아니라 대화로 확인할 곳). detail 에는 근거 숫자만 쓴다.
 * - burst_after_away: away 사건의 tMs 는 '돌아온 시각'으로 본다(클라이언트가 화면에 돌아올 때 기록).
 *   돌아온 뒤 첫 초안/최종 스냅숏에서 같은 글의 앞 상태보다 THRESHOLDS.burstWords 이상 늘면 표시.
 * - large_paste: 허용된 붙여넣기 중 THRESHOLDS.largePasteWords 이상.
 * - paste_blocked_repeated: 막힌 붙여넣기 시도 THRESHOLDS.pasteBlockedRepeat 회 이상 (한 번만 표시).
 * - final_unlike_draft: 최종 글 문장 중 초안에 없는 문장 비율 ≥ THRESHOLDS.unlikeDraftRatio 이고
 *   최종 글 스냅숏(3·4단계) 수 ≤ THRESHOLDS.fewRevisionSnapshots. 최종 글이 2문장 미만이면 보지 않는다.
 */
export function findCheckpoints(input: ProcessInput & { policy: AiPolicy }): Checkpoint[] {
  const { snapshots, events, draftText, finalText, policy } = input;
  const steps = buildSteps(snapshots, draftText);
  const out: Checkpoint[] = [];

  // burst_after_away
  for (const e of events) {
    if (e.data.kind !== "away" || e.data.ms < THRESHOLDS.awayMsForBurst) continue;
    const next = steps.find((st) => st.tMs >= e.tMs && st.doc !== "plan");
    if (!next) continue;
    const gained = countWords(next.text) - countWords(next.prevText);
    if (gained >= THRESHOLDS.burstWords) {
      const sec = Math.max(0, Math.round((next.tMs - e.tMs) / 1000));
      const within = sec === 0 ? "곧바로" : `${sec}초 안에`;
      out.push({
        kind: "burst_after_away",
        tMs: next.tMs,
        detail: `${formatDuration(e.data.ms)} 동안 다른 화면에 있다가 돌아온 뒤 ${within} ${STAGE_LABEL[next.stage]} 글이 ${gained}단어 늘었습니다.`,
      });
    }
  }

  // large_paste
  for (const e of events) {
    if (e.data.kind !== "paste" || e.data.words < THRESHOLDS.largePasteWords) continue;
    const setting = policy.paste === "allow" ? "붙여넣기를 허용한 과제에서 " : "";
    out.push({
      kind: "large_paste",
      tMs: e.tMs,
      detail: `${setting}${STAGE_LABEL[e.stage]} 단계에 ${e.data.words}단어(${e.data.chars}자)를 한 번에 붙여 넣었습니다.`,
    });
  }

  // paste_blocked_repeated
  const blocked = events.filter((e) => e.data.kind === "paste_blocked");
  if (blocked.length >= THRESHOLDS.pasteBlockedRepeat) {
    const byStage = new Map<Stage, number>();
    for (const e of blocked) byStage.set(e.stage, (byStage.get(e.stage) ?? 0) + 1);
    const parts = [...byStage.entries()].sort((a, b) => a[0] - b[0]).map(([s, n]) => `${STAGE_LABEL[s]} ${n}번`);
    out.push({
      kind: "paste_blocked_repeated",
      tMs: Math.min(...blocked.map((e) => e.tMs)),
      detail: `막힌 붙여넣기 시도가 ${blocked.length}번 있었습니다(${parts.join(", ")}).`,
    });
  }

  // final_unlike_draft
  const { changed, total } = changedSentenceCount(draftText, finalText);
  if (total >= 2 && countWords(draftText) > 0) {
    const ratio = changed / total;
    const finalSnaps = snapshots.filter((s) => s.stage >= 3);
    if (ratio >= THRESHOLDS.unlikeDraftRatio && finalSnaps.length <= THRESHOLDS.fewRevisionSnapshots) {
      out.push({
        kind: "final_unlike_draft",
        tMs: finalSnaps.length ? Math.min(...finalSnaps.map((s) => s.tMs)) : null,
        detail: `최종 글 ${total}문장 중 ${changed}문장(${Math.round(ratio * 100)}%)이 초안에 없는 문장인데, 고쳐쓰기 단계의 입력 기록(스냅숏)은 ${finalSnaps.length}개입니다.`,
      });
    }
  }

  return out.sort((a, b) => (a.tMs ?? Infinity) - (b.tMs ?? Infinity));
}

/** 문장 짝짓기 문턱: 단어 Jaccard 가 이 값 이상이면 '같은 문장을 고친 것'으로 본다 */
export const FOLLOWUP_MATCH_JACCARD = 0.4;
/** 'applied' 로 보는 최대 단어 편집 비율 (문장 단어의 40% 이하가 바뀜) */
export const FOLLOWUP_APPLIED_EDIT_RATIO = 0.4;
/** 'applied' 에서 인용 밖 단어가 최종 문장에 남아 있어야 하는 비율 */
const OUTSIDE_KEPT_RATIO = 0.7;

export interface FollowUpContext {
  /** 있으면 AI 요청 시점의 글을 정확히 찾는다 */
  snapshots?: Snapshot[];
  /** 고쳐쓰기는 초안에서 시작하므로, 시점 글이 없을 때 초안에서 인용 문장을 찾는다 */
  draftText?: string;
}

/**
 * AI '문제 위치' 피드백 항목마다 최종 글에서 어떻게 되었는지 (투명한 규칙):
 * 1. 인용이 최종 글에 글자 그대로 있으면 → unchanged (after = null)
 * 2. 요청 시점 글에서 인용이 들어 있던 문장 S 를 찾는다
 *    (그 시점 이전 마지막 같은 글 스냅숏 → 초안 → 못 찾으면 인용 자체를 S 로).
 * 3. 최종 글 문장 중 S 와 단어 Jaccard 가 가장 높은 문장 F (≥ 0.4) 를 고른다. 없으면 → removed.
 * 4. F 가 S 에서 조금만, 인용 근처만 바뀌었으면 → applied:
 *    단어 편집 비율(S→F) ≤ 0.4 이고, S 에서 인용 밖 단어의 70% 이상이 F 에 남아 있음.
 *    그 밖(문장을 크게 다시 씀) → changed_own_way.
 * 이 구분은 '어떻게 고쳤는지'의 모양만 본다. 잘 고쳤는지 평가하지 않는다.
 */
export function aiFollowUps(events: TrailEvent[], finalText: string, context: FollowUpContext = {}): AiFollowUp[] {
  const out: AiFollowUp[] = [];
  const finalSentences = splitSentences(finalText);
  const sorted = context.snapshots ? sortedSnapshots(context.snapshots) : [];
  let aiIndex = -1;
  for (const e of events) {
    if (e.data.kind !== "ai") continue;
    aiIndex++;
    const reply = e.data.exchange.reply;
    if (reply.mode !== "locate") continue;
    const sourceText = textAt(sorted, e, context.draftText);
    for (const item of reply.items) {
      out.push(classifyItem(aiIndex, item, sourceText, finalText, finalSentences));
    }
  }
  return out;
}

function textAt(sorted: Snapshot[], e: TrailEvent, draftText?: string): string {
  const doc = docOf(e.stage);
  let found: string | null = null;
  for (const s of sorted) {
    if (s.tMs > e.tMs) break;
    if (docOf(s.stage) === doc) found = s.text;
  }
  if (found !== null) return found;
  return draftText ?? "";
}

function classifyItem(eventIndex: number, item: LocateItem, sourceText: string, finalText: string, finalSentences: string[]): AiFollowUp {
  const base = { eventIndex, quote: item.quote, type: item.type, hint: item.hint };
  if (item.quote && finalText.includes(item.quote)) return { ...base, followUp: "unchanged", after: null };
  const S = splitSentences(sourceText).find((s) => s.includes(item.quote)) ?? item.quote;
  let best: string | null = null;
  let bestSim = -1;
  for (const f of finalSentences) {
    const sim = tokenJaccard(S, f);
    if (sim > bestSim) {
      bestSim = sim;
      best = f;
    }
  }
  if (best === null || bestSim < FOLLOWUP_MATCH_JACCARD) return { ...base, followUp: "removed", after: null };
  const edit = tokenEditRatio(S, best);
  const idx = S.indexOf(item.quote);
  const outside = idx >= 0 ? S.slice(0, idx) + " " + S.slice(idx + item.quote.length) : "";
  const outsideTokens = normalizeForMatch(outside).split(" ").filter(Boolean);
  const finalTokens = new Set(normalizeForMatch(best).split(" ").filter(Boolean));
  const kept = outsideTokens.length ? outsideTokens.filter((t) => finalTokens.has(t)).length / outsideTokens.length : 1;
  const applied = edit <= FOLLOWUP_APPLIED_EDIT_RATIO && kept >= OUTSIDE_KEPT_RATIO;
  return { ...base, followUp: applied ? "applied" : "changed_own_way", after: best };
}
