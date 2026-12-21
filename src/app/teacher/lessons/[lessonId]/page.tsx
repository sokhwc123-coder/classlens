"use client";
import { Suspense, use, useEffect, useState } from "react";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { ButtonLink, Card, Spinner } from "@/components/ui";
import { AppBar } from "@/components/site/SiteChrome";
import { getSavedLessons, getTeacherKey, saveLesson } from "@/lib/client/api";

/**
 * 교사 대시보드. 관리 키는 URL 해시(#k=...)로 전달되면 이 기기에 저장하고 주소창에서 지운다.
 * (해시는 서버로 전송되지 않으므로 서버 로그에 키가 남지 않는다)
 */
export default function LessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = use(params);
  const [key, setKey] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const m = window.location.hash.match(/k=([^&]+)/);
    if (m) {
      const k = decodeURIComponent(m[1]!);
      if (!getSavedLessons().some((l) => l.id === lessonId)) {
        saveLesson({ id: lessonId, title: "가져온 수업", key: k, createdAt: new Date().toISOString(), isDemo: false });
      } else {
        const existing = getSavedLessons().find((l) => l.id === lessonId)!;
        saveLesson({ ...existing, key: k });
      }
      history.replaceState(null, "", window.location.pathname + window.location.search);
      setKey(k);
    } else {
      setKey(getTeacherKey(lessonId));
    }
  }, [lessonId]);

  if (key === undefined) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <Spinner className="size-6 text-brand" />
      </main>
    );
  }
  if (key === null) {
    return (
      <>
      <AppBar active="teacher" />
      <main className="mx-auto w-full max-w-lg flex-1 px-5 py-10">
        <Card className="p-6">
          <h1 className="text-lg font-bold">이 기기에서 관리할 수 없는 수업입니다</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">
            수업을 만든 기기에서 &lsquo;관리 링크 복사&rsquo;를 눌러 받은 링크로 접속하면 이 기기에서도 관리할 수 있습니다. 관리 링크는 비밀번호처럼 다른 사람과
            공유하지 마세요.
          </p>
          <ButtonLink href="/teacher" variant="secondary" className="mt-5">
            내 수업으로
          </ButtonLink>
        </Card>
      </main>
      </>
    );
  }
  return (
    <Suspense>
      <Dashboard lessonId={lessonId} teacherKey={key} />
    </Suspense>
  );
}
