"use client";

// 쓰기 발자국 학생 화면: 서버 API 호출과 이 기기에 남기는 값(참여 토큰, 작성 중인 글, 보내지 못한 기록).
// 참여 토큰은 이 기기의 localStorage 에만 둔다 (서버에는 해시만 저장).

import { api } from "@/lib/client/api";
import type { AiMode, CoachReply, Source, Stage, StudentState, SyncInput, TaskStatus } from "./types";

// ---------- 참여 정보 ----------
export interface WriteSession {
  token: string;
  studentId: string;
  taskId: string;
  nickname: string;
  code: string;
}
const SESSION_KEY = "writetrail:student:v1";

export function getWriteSession(): WriteSession | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as WriteSession | null;
  } catch {
    return null;
  }
}
export function setWriteSession(s: WriteSession | null) {
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  else localStorage.removeItem(SESSION_KEY);
}

// ---------- API ----------
export type AiRemaining = Record<"1" | "2" | "3", number>;

export function joinTask(code: string, nickname: string) {
  return api<{ token: string; studentId: string; taskId: string }>("/api/write/join", { body: { code, nickname } });
}
export function fetchMe(token: string, signal?: AbortSignal) {
  return api<StudentState>("/api/write/me", { participantToken: token, signal });
}
export function sendConsent(token: string) {
  return api<{ ok: true }>("/api/write/me/consent", { participantToken: token, body: {} });
}
export function sendSync(token: string, input: SyncInput, signal?: AbortSignal) {
  return api<{ ok: true; currentStage: Stage; status: TaskStatus }>("/api/write/me/sync", { participantToken: token, body: input, signal });
}
export function askCoach(token: string, mode: Exclude<AiMode, "off">, question?: string) {
  return api<{ reply: CoachReply; source: Source; aiRemaining: AiRemaining }>("/api/write/me/ai", {
    participantToken: token,
    body: question === undefined ? { mode } : { mode, question },
  });
}
export function sendSubmit(token: string, reflection: string) {
  return api<{ ok: true }>("/api/write/me/submit", { participantToken: token, body: { reflection } });
}

// ---------- 작성 중인 글 백업 (새로고침·연결 끊김 대비, 이 기기에만) ----------
export interface LocalTexts {
  plan: string;
  draft: string;
  final: string;
  reflection: string;
  stage: Stage;
  savedAt: number;
}
const textsKey = (taskId: string, studentId: string) => `writetrail:texts:${taskId}:${studentId}`;

export function loadLocalTexts(taskId: string, studentId: string): LocalTexts | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem(textsKey(taskId, studentId)) ?? "null") as LocalTexts | null;
  } catch {
    return null;
  }
}
export function saveLocalTexts(taskId: string, studentId: string, t: Omit<LocalTexts, "savedAt">) {
  try {
    localStorage.setItem(textsKey(taskId, studentId), JSON.stringify({ ...t, savedAt: Date.now() }));
  } catch {
    /* 저장 공간이 가득 찬 경우: 서버 저장은 계속된다 */
  }
}
export function clearLocalTexts(taskId: string, studentId: string) {
  localStorage.removeItem(textsKey(taskId, studentId));
}

// ---------- 단어 수: 교사 화면·서버와 같은 기준 ----------
export { countWords } from "./text";

/** 경과 ms → "12:05" */
export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}
