"use client";
// 블라인드 검토: 교사가 AI 결과를 보기 전에 먼저 판단하는 모드.
// 확정 전의 '내 판단'은 이 브라우저(localStorage)에만 임시 저장한다. 확정한 판단만 서버의 teacherCategory로 기록된다.
import { useCallback, useEffect, useState } from "react";
import type { Category } from "@/lib/types";

export interface BlindState {
  on: boolean;
  /** 이 블라인드 판단이 연결된 분석 실행. 새 분석이 오면 판단을 새로 시작한다. */
  runId: string | null;
  judgments: Record<string, Category>; // classificationId → 교사 판단
  revealed: boolean;
  /** 비교 후 불일치 답변마다 교사가 고른 결과 */
  decided: Record<string, "mine" | "ai">;
}

const EMPTY: BlindState = { on: false, runId: null, judgments: {}, revealed: false, decided: {} };
const EVENT = "classlens:blind";
const key = (checkId: string) => `classlens:blind:${checkId}`;

export function readBlind(checkId: string): BlindState {
  if (typeof window === "undefined") return EMPTY;
  try {
    const v = JSON.parse(localStorage.getItem(key(checkId)) ?? "null") as BlindState | null;
    return v && typeof v === "object" ? { ...EMPTY, ...v } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export function writeBlind(checkId: string, s: BlindState) {
  try {
    localStorage.setItem(key(checkId), JSON.stringify(s));
  } catch {
    /* 저장 공간이 없으면 이번 화면에서만 유지 */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { checkId, s } }));
}

/** 같은 질문의 블라인드 상태를 여러 컴포넌트가 함께 본다 */
export function useBlind(checkId: string): [BlindState, (next: BlindState | ((p: BlindState) => BlindState)) => void] {
  const [state, setState] = useState<BlindState>(EMPTY);
  useEffect(() => {
    setState(readBlind(checkId));
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ checkId: string; s: BlindState }>).detail;
      if (d.checkId === checkId) setState(d.s);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, [checkId]);
  const update = useCallback(
    (next: BlindState | ((p: BlindState) => BlindState)) => {
      const value = typeof next === "function" ? next(readBlind(checkId)) : next;
      writeBlind(checkId, value);
    },
    [checkId],
  );
  return [state, update];
}

/** 분석을 시작하기 전에 켜고 끄는 선택 */
export function setBlindPreference(checkId: string, on: boolean) {
  writeBlind(checkId, { ...EMPTY, on });
}
