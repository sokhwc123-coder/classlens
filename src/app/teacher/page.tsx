"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ButtonLink, Card, Logo, Pill } from "@/components/ui";
import { forgetLesson, getSavedLessons, type SavedLesson } from "@/lib/client/api";

export default function TeacherHome() {
  const [lessons, setLessons] = useState<SavedLesson[] | null>(null);
  useEffect(() => setLessons(getSavedLessons()), []);

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-6">
      <header className="mb-8 flex items-center justify-between">
        <Link href="/">
          <Logo />
        </Link>
        <ButtonLink href="/teacher/new">+ 새 수업 만들기</ButtonLink>
      </header>
      <h1 className="text-2xl font-bold">내 수업</h1>
      <p className="mt-1 text-sm text-ink-2">이 기기의 브라우저에 저장된 수업입니다. 다른 기기에서 관리하려면 수업 화면의 &lsquo;관리 링크 복사&rsquo;를 사용하세요.</p>
      <div className="mt-6 space-y-3">
        {lessons === null ? null : lessons.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="font-semibold">아직 만든 수업이 없어요.</p>
            <p className="mt-1 text-sm text-ink-2">처음이라면 데모로 전체 흐름을 먼저 살펴보세요.</p>
            <div className="mt-5 flex justify-center gap-2">
              <ButtonLink href="/demo" variant="demo">
                데모 체험
              </ButtonLink>
              <ButtonLink href="/teacher/new" variant="secondary">
                새 수업 만들기
              </ButtonLink>
            </div>
          </Card>
        ) : (
          lessons.map((l) => (
            <Card key={l.id} className="flex items-center justify-between gap-4 p-4">
              <Link href={`/teacher/lessons/${l.id}`} className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {l.isDemo && <Pill className="mr-2 bg-demo-soft text-demo">데모</Pill>}
                  {l.title}
                </p>
                <p className="mt-0.5 text-[13px] text-ink-3">{new Date(l.createdAt).toLocaleString("ko-KR")}</p>
              </Link>
              <button
                className="shrink-0 rounded-md px-2 py-1 text-[13px] text-ink-3 hover:bg-canvas"
                onClick={() => {
                  if (confirm("이 기기의 목록에서만 지웁니다. 수업 데이터 자체를 삭제하려면 수업 화면에서 '수업 삭제'를 사용하세요.")) {
                    forgetLesson(l.id);
                    setLessons(getSavedLessons());
                  }
                }}
              >
                목록에서 지우기
              </button>
            </Card>
          ))
        )}
      </div>
    </main>
  );
}
