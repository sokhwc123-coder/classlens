"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * 주기적으로 데이터를 가져온다. 탭이 숨겨지면 멈추고, 실패하면 간격을 늘려 재시도한다.
 * 30명 동시 접속에서도 서버 부하가 작도록 단순 폴링을 쓴다 (docs/DECISIONS.md D-06).
 */
export function usePolling<T>(fetcher: (signal: AbortSignal) => Promise<T>, intervalMs: number, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const failures = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controller = useRef<AbortController | null>(null);
  const intervalRef = useRef(intervalMs);
  intervalRef.current = intervalMs;

  const run = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    try {
      const d = await fetcherRef.current(c.signal);
      if (c.signal.aborted) return;
      setData(d);
      setError(null);
      failures.current = 0;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError(e as Error);
      failures.current++;
    } finally {
      if (!c.signal.aborted) {
        setLoading(false);
        const backoff = Math.min(30_000, intervalRef.current * Math.pow(1.6, failures.current));
        if (enabled && typeof document !== "undefined") {
          timer.current = setTimeout(() => {
            if (document.visibilityState === "visible") void run();
            else timer.current = setTimeout(() => void run(), 1000);
          }, backoff);
        }
      }
    }
  }, [enabled]);

  useEffect(() => {
    void run();
    const onVis = () => {
      if (document.visibilityState === "visible") void run();
    };
    const onOnline = () => void run();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("online", onOnline);
      if (timer.current) clearTimeout(timer.current);
      controller.current?.abort();
    };
  }, [run]);

  return { data, error, loading, refresh: run, setData };
}
