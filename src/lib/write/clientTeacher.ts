"use client";

// 쓰기 발자국 교사 화면 도우미: 이 기기에 저장한 과제 목록, API 호출, 표시용 작은 함수.
// 교사 관리 키는 이 기기의 localStorage 에만 저장된다 (서버에는 해시만).

import { api } from "@/lib/client/api";
import { MODE_LABEL, STAGE_LABEL } from "./policy";
import type { AiPolicy, RubricCriterion, Stage } from "./types";

export interface SavedTask {
  id: string;
  title: string;
  key: string;
  joinCode: string;
  createdAt: string;
  isDemo: boolean;
}
const TASKS_KEY = "writetrail:tasks:v1";

export function getSavedTasks(): SavedTask[] {
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(localStorage.getItem(TASKS_KEY) ?? "[]");
    return Array.isArray(v) ? (v as SavedTask[]) : [];
  } catch {
    return [];
  }
}
export function saveTask(t: SavedTask) {
  const list = getSavedTasks().filter((x) => x.id !== t.id);
  list.unshift(t);
  localStorage.setItem(TASKS_KEY, JSON.stringify(list.slice(0, 100)));
}
export function forgetTask(id: string) {
  localStorage.setItem(TASKS_KEY, JSON.stringify(getSavedTasks().filter((x) => x.id !== id)));
}
export function getTaskKey(id: string): string | null {
  return getSavedTasks().find((t) => t.id === id)?.key ?? null;
}

/** 교사 API 호출 (x-teacher-key) */
export function tapi<T>(path: string, key: string, opts: { method?: string; body?: unknown; signal?: AbortSignal } = {}) {
  return api<T>(`/api/write${path}`, { ...opts, teacherKey: key });
}

export interface WriteTemplate {
  id: string;
  title: string;
  gradeLabel: string;
  prompt: string;
  minWords: number;
  maxWords: number;
  timeLimitMin: number;
  rubric: RubricCriterion[];
  policy: AiPolicy;
  teacherNote?: string;
}

export function manageTaskUrl(taskId: string, key: string) {
  return `${window.location.origin}/write/teacher/${taskId}#k=${encodeURIComponent(key)}`;
}
export function joinUrl(code: string) {
  return `${window.location.origin}/write/join?code=${encodeURIComponent(code)}`;
}
export function fmtCode(code: string) {
  return code.replace(/^(\d{3})(\d{3})$/, "$1 $2");
}

// ---------- 시간 ----------

/** 경과 ms → "12:05" */
export function mmss(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
/** ms → "3분 20초" / "45초" */
export function durKo(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}초`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m}분 ${r}초` : `${m}분`;
}
/** 서버 시각 기준 "12초 전" */
export function agoKo(iso: string | null, nowMs: number) {
  if (!iso) return "기록 없음";
  const d = Math.max(0, nowMs - new Date(iso).getTime());
  const s = Math.round(d / 1000);
  if (s < 5) return "방금";
  if (s < 60) return `${s}초 전`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}시간 전` : `${Math.floor(h / 24)}일 전`;
}
export function timeKo(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

// ---------- 글 ----------

export function countWords(text: string) {
  const m = text.trim().match(/[A-Za-z0-9’']+(?:[-’'][A-Za-z0-9]+)*/g);
  return m ? m.length : 0;
}

/** 문장 나누기 (마침표·물음표·느낌표·줄바꿈 기준) */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
export function normSentence(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9가-힣 ]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * 두 글의 차이: 공통 앞부분·뒷부분을 뺀 가운데만 바뀐 것으로 본다.
 * 스냅숏은 5초 간격이라 대개 한 군데만 바뀌므로 이 정도로 충분하다.
 */
export function simpleDiff(prev: string, next: string): { before: string; removed: string; added: string; after: string } {
  let a = 0;
  const max = Math.min(prev.length, next.length);
  while (a < max && prev[a] === next[a]) a++;
  let b = 0;
  while (b < max - a && prev[prev.length - 1 - b] === next[next.length - 1 - b]) b++;
  return { before: next.slice(0, a), removed: prev.slice(a, prev.length - b), added: next.slice(a, next.length - b), after: next.slice(next.length - b) };
}

/** 초안 → 최종 문장 비교: 최종 문장마다 초안에 같은 문장이 있었는지 */
export function sentenceCompare(draft: string, final: string) {
  const draftSet = new Set(splitSentences(draft).map(normSentence));
  const finalList = splitSentences(final);
  const finalSet = new Set(finalList.map(normSentence));
  return {
    final: finalList.map((s) => ({ text: s, same: draftSet.has(normSentence(s)) })),
    draft: splitSentences(draft).map((s) => ({ text: s, kept: finalSet.has(normSentence(s)) })),
  };
}

// ---------- 정책을 학생 말로 ----------

export function policyLines(policy: AiPolicy): { stage: Stage; text: string }[] {
  return (["1", "2", "3"] as const).map((k) => {
    const sp = policy.stages[k];
    const stage = Number(k) as Stage;
    if (!sp.modes.length || sp.maxRequests === 0) return { stage, text: "AI 도움 없이 혼자 씁니다." };
    const modes = sp.modes.map((m) => `'${MODE_LABEL[m]}'`).join("·");
    return { stage, text: `AI에게 ${modes} 도움을 ${sp.maxRequests}번까지 받을 수 있습니다.` };
  });
}

export function stageName(s: Stage) {
  return `${s} ${STAGE_LABEL[s]}`;
}
