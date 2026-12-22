"use client";

// 쓰기 과정 기록 훅.
// - SNAPSHOT_INTERVAL_MS 마다, 지금 단계의 글이 마지막으로 보낸 것과 다르면 스냅숏을 보낸다.
// - 붙여넣기·끌어다 놓기: 정책이 block 이면 막고 시도만 기록, allow 면 그대로 두고 길이만 기록.
//   (같은 글 안에서 복사해 붙여 넣은 것과 밖에서 가져온 것은 브라우저에서 구분할 수 없어 모두 같은 '붙여넣기'로 다룬다.)
// - 다른 화면으로 나갔다 돌아오면(탭 전환·창 이탈) 2초 이상일 때만 {away, ms} 를 기록한다. tMs 는 돌아온 시각.
// - 보내지 못한 사건은 sessionStorage 에 남겨 두었다가 다시 연결되면 보낸다. 글 자체는 화면 쪽에서 localStorage 에 백업한다.
// - 키 하나하나의 입력, 다른 앱·사이트의 내용, 카메라·마이크는 기록하지 않는다.

import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";
import { ApiError } from "@/lib/client/api";
import { SNAPSHOT_INTERVAL_MS } from "./policy";
import { countWords, sendSync } from "./clientStudent";
import type { Stage, SyncInput, TaskStatus } from "./types";

type QueuedEvent = NonNullable<SyncInput["events"]>[number];
type TextField = "plan" | "draft" | "final";
export type Texts = Record<TextField, string>;
export type SaveStatus = "idle" | "saving" | "saved" | "offline" | "error";

export const AWAY_MIN_MS = 2_000;
const MAX_EVENTS_PER_SYNC = 50;
const MAX_QUEUE = 300;

export function fieldForStage(stage: Stage): TextField {
  return stage === 1 ? "plan" : stage === 2 ? "draft" : "final";
}

export interface RecorderOptions {
  token: string;
  studentId: string;
  /** 동의했고, 과제가 열려 있고, 아직 제출하지 않았을 때만 기록 */
  enabled: boolean;
  stage: Stage;
  texts: Texts;
  /** 서버가 이미 가진 글 (처음 한 번만 읽어 '보낸 적 있음'의 기준으로 삼는다) */
  serverTexts: Texts;
  openedAt: string | null;
  serverNow: string | null;
  paste: "block" | "allow";
  onServer?: (r: { currentStage: Stage; status: TaskStatus }) => void;
}

export function useTrailRecorder(o: RecorderOptions) {
  const queueKey = `writetrail:queue:${o.studentId}`;
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pasteNotice, setPasteNotice] = useState(false);

  const latest = useRef(o);
  latest.current = o;
  const sentTexts = useRef<Texts | null>(null);
  if (sentTexts.current === null) sentTexts.current = { ...o.serverTexts };
  const sentSnap = useRef<Texts>({ ...o.serverTexts });
  const queue = useRef<QueuedEvent[] | null>(null);
  const offset = useRef(0);
  const chain = useRef<Promise<boolean>>(Promise.resolve(true));

  // 서버 시계 보정: 학생 기기 시계가 틀려도 tMs 는 서버 기준
  useEffect(() => {
    if (o.serverNow) offset.current = Date.parse(o.serverNow) - Date.now();
  }, [o.serverNow]);

  const getQueue = useCallback((): QueuedEvent[] => {
    if (queue.current === null) {
      try {
        queue.current = JSON.parse(sessionStorage.getItem(queueKey) ?? "[]") as QueuedEvent[];
      } catch {
        queue.current = [];
      }
    }
    return queue.current;
  }, [queueKey]);
  const persistQueue = useCallback(() => {
    try {
      sessionStorage.setItem(queueKey, JSON.stringify(queue.current ?? []));
    } catch {
      /* ignore */
    }
  }, [queueKey]);

  const nowTMs = useCallback(() => {
    const opened = latest.current.openedAt ? Date.parse(latest.current.openedAt) : NaN;
    if (Number.isNaN(opened)) return 0;
    return Math.max(0, Math.round(Date.now() + offset.current - opened));
  }, []);

  const queueEvent = useCallback(
    (data: QueuedEvent["data"]) => {
      const q = getQueue();
      q.push({ tMs: nowTMs(), data });
      if (q.length > MAX_QUEUE) q.splice(0, q.length - MAX_QUEUE);
      persistQueue();
    },
    [getQueue, nowTMs, persistQueue],
  );

  const doSync = useCallback(
    async (stageOverride?: Stage): Promise<boolean> => {
      const cur = latest.current;
      const stage = stageOverride ?? cur.stage;
      const sent = sentTexts.current!;
      const input: SyncInput = { stage };
      let changed = false;
      if (cur.texts.plan !== sent.plan) ((input.planText = cur.texts.plan), (changed = true));
      if (cur.texts.draft !== sent.draft) ((input.draftText = cur.texts.draft), (changed = true));
      if (cur.texts.final !== sent.final) ((input.finalText = cur.texts.final), (changed = true));
      const field = fieldForStage(stage);
      const snapText = cur.texts[field];
      if (snapText !== sentSnap.current[field]) input.snapshot = { tMs: nowTMs(), text: snapText };
      const q = getQueue();
      const batch = q.slice(0, MAX_EVENTS_PER_SYNC);
      if (batch.length) input.events = batch;
      if (!changed && !input.snapshot && !batch.length && stageOverride === undefined) return true;

      setStatus("saving");
      try {
        const r = await sendSync(cur.token, input);
        sentTexts.current = { plan: input.planText ?? sent.plan, draft: input.draftText ?? sent.draft, final: input.finalText ?? sent.final };
        if (input.snapshot) sentSnap.current = { ...sentSnap.current, [field]: input.snapshot.text };
        q.splice(0, batch.length);
        persistQueue();
        setStatus("saved");
        setErrorMsg(null);
        setLastSavedAt(Date.now());
        latest.current.onServer?.(r);
        return true;
      } catch (e) {
        const network = e instanceof ApiError && e.code === "network";
        setStatus(network ? "offline" : "error");
        setErrorMsg(e instanceof ApiError ? e.message : "저장하지 못했어요.");
        return false;
      }
    },
    [getQueue, nowTMs, persistQueue],
  );

  /** 지금까지의 글과 기록을 바로 보낸다 (단계 이동·AI 요청·제출 전). 요청이 겹치지 않게 줄 세운다. */
  const flush = useCallback(
    (stageOverride?: Stage) => {
      const next = chain.current.then(() => doSync(stageOverride));
      chain.current = next.catch(() => false);
      return next;
    },
    [doSync],
  );

  // 주기적 저장
  useEffect(() => {
    if (!o.enabled) return;
    const id = setInterval(() => void flush(), SNAPSHOT_INTERVAL_MS);
    const onOnline = () => void flush();
    window.addEventListener("online", onOnline);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", onOnline);
    };
  }, [o.enabled, flush]);

  // 다른 화면으로 나간 시간
  useEffect(() => {
    if (!o.enabled) return;
    let awayStart: number | null = null;
    const leave = () => {
      if (awayStart === null) awayStart = Date.now();
    };
    const back = () => {
      if (awayStart === null) return;
      const ms = Date.now() - awayStart;
      awayStart = null;
      if (ms >= AWAY_MIN_MS) {
        queueEvent({ kind: "away", ms });
        void flush();
      }
    };
    const onVis = () => (document.visibilityState === "hidden" ? leave() : back());
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", leave);
    window.addEventListener("focus", back);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", leave);
      window.removeEventListener("focus", back);
    };
  }, [o.enabled, queueEvent, flush]);

  const handleIncoming = useCallback(
    (text: string, prevent: () => void) => {
      if (!latest.current.enabled) return;
      if (latest.current.paste === "block") {
        prevent();
        setPasteNotice(true);
        queueEvent({ kind: "paste_blocked", chars: text.length });
      } else {
        queueEvent({ kind: "paste", chars: text.length, words: countWords(text) });
      }
    },
    [queueEvent],
  );

  /** 글쓰기 칸에 그대로 펼쳐 넣는 속성: 붙여넣기·끌어다 놓기 처리, 맞춤법 검사·자동 고침 끔 */
  const guardProps = {
    onPaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => handleIncoming(e.clipboardData.getData("text/plain"), () => e.preventDefault()),
    onDrop: (e: React.DragEvent<HTMLTextAreaElement>) => handleIncoming(e.dataTransfer.getData("text/plain"), () => e.preventDefault()),
    spellCheck: false,
    autoCorrect: "off",
    autoCapitalize: "off",
    autoComplete: "off",
    "data-gramm": "false",
    "data-gramm_editor": "false",
    "data-enable-grammarly": "false",
    translate: "no",
  } as const;

  return {
    status,
    lastSavedAt,
    errorMsg,
    pasteNotice,
    dismissPasteNotice: () => setPasteNotice(false),
    queueEvent,
    flush,
    nowTMs,
    guardProps,
  };
}
