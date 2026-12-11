"use client";

// 브라우저 측 API 호출 및 로컬 저장소 도우미.
// 교사 관리 키와 학생 참여 토큰은 이 기기의 localStorage에만 저장된다 (서버에는 해시만 저장).

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown; teacherKey?: string; participantToken?: string; signal?: AbortSignal } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.teacherKey) headers["x-teacher-key"] = opts.teacherKey;
  if (opts.participantToken) headers["x-participant-token"] = opts.participantToken;
  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: "no-store",
      signal: opts.signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError("인터넷 연결을 확인해 주세요. 연결되면 자동으로 다시 시도합니다.", 0, "network");
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* empty */
  }
  if (!res.ok) {
    const d = data as { error?: string; code?: string } | null;
    throw new ApiError(d?.error ?? "요청을 처리하지 못했습니다.", res.status, d?.code ?? "error");
  }
  return data as T;
}

// ----- 교사: 이 기기에 저장된 수업 목록 -----
export interface SavedLesson {
  id: string;
  title: string;
  key: string;
  createdAt: string;
  isDemo: boolean;
}
const LESSONS_KEY = "classlens:lessons:v1";

export function getSavedLessons(): SavedLesson[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(LESSONS_KEY) ?? "[]") as SavedLesson[];
  } catch {
    return [];
  }
}

export function saveLesson(l: SavedLesson) {
  const list = getSavedLessons().filter((x) => x.id !== l.id);
  list.unshift(l);
  localStorage.setItem(LESSONS_KEY, JSON.stringify(list.slice(0, 100)));
}

export function forgetLesson(id: string) {
  localStorage.setItem(LESSONS_KEY, JSON.stringify(getSavedLessons().filter((x) => x.id !== id)));
}

export function getTeacherKey(lessonId: string): string | null {
  return getSavedLessons().find((l) => l.id === lessonId)?.key ?? null;
}

// ----- 학생: 참여 정보 -----
export interface StudentSession {
  token: string;
  lessonId: string;
  nickname: string;
  code: string;
}
const STUDENT_KEY = "classlens:student:v1";

export function getStudentSession(): StudentSession | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem(STUDENT_KEY) ?? "null") as StudentSession | null;
  } catch {
    return null;
  }
}
export function setStudentSession(s: StudentSession | null) {
  if (s) localStorage.setItem(STUDENT_KEY, JSON.stringify(s));
  else localStorage.removeItem(STUDENT_KEY);
}

// ----- 학생: 작성 중인 답변 임시 저장 (네트워크 끊김·새로고침 대비) -----
export function draftKey(checkId: string) {
  return `classlens:draft:${checkId}`;
}

export function manageUrl(lessonId: string, key: string): string {
  return `${window.location.origin}/teacher/lessons/${lessonId}#k=${encodeURIComponent(key)}`;
}
