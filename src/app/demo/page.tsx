"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Logo, Notice, Spinner } from "@/components/ui";
import { api, ApiError, saveLesson } from "@/lib/client/api";
import type { LessonDTO } from "@/lib/types";

/** 데모 수업을 만들고 교사 대시보드로 이동한다 */
export default function DemoStart() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  async function start() {
    setError(null);
    try {
      const r = await api<{ lesson: LessonDTO; teacherKey: string }>("/api/demo", { body: {} });
      saveLesson({ id: r.lesson.id, title: r.lesson.title, key: r.teacherKey, createdAt: r.lesson.createdAt, isDemo: true });
      router.replace(`/teacher/lessons/${r.lesson.id}?tour=1`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "데모를 시작하지 못했습니다.");
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-5 text-center">
      <Logo />
      {error ? (
        <>
          <Notice tone="error">{error}</Notice>
          <Button onClick={start}>다시 시도</Button>
        </>
      ) : (
        <>
          <Spinner className="size-6 text-brand" />
          <p className="text-ink-2">가상 학생 30명이 있는 데모 교실을 준비하고 있어요…</p>
        </>
      )}
    </main>
  );
}
