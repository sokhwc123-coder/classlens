"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ButtonLink, Card, Pill } from "@/components/ui";
import { PageTitle } from "@/components/site/SiteChrome";
import { TeacherBar } from "@/components/write/teacher/common";
import { fmtCode, forgetTask, getSavedTasks, type SavedTask } from "@/lib/write/clientTeacher";

export default function WriteTeacherHome() {
  const [tasks, setTasks] = useState<SavedTask[] | null>(null);
  useEffect(() => setTasks(getSavedTasks()), []);

  return (
    <>
      <TeacherBar active="teacher" />
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8">
        <PageTitle title="내 쓰기 과제" sub="이 브라우저에 저장된 과제입니다. 다른 기기에서 열려면 과제 화면의 '관리 링크 복사'를 쓰세요." action={<ButtonLink href="/write/new">+ 새 쓰기 평가</ButtonLink>} />
        <div className="mt-6 space-y-3">
          {tasks === null ? null : tasks.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="font-semibold">아직 만든 쓰기 과제가 없습니다.</p>
              <p className="mt-1 text-sm text-ink-2">처음이라면 가상 학급으로 먼저 살펴보세요.</p>
              <div className="mt-5 flex justify-center gap-2">
                <ButtonLink href="/write/demo" variant="demo">
                  가상 학급으로 체험
                </ButtonLink>
                <ButtonLink href="/write/new" variant="secondary">
                  새 쓰기 평가
                </ButtonLink>
              </div>
            </Card>
          ) : (
            tasks.map((t) => (
              <Card key={t.id} className="flex items-center justify-between gap-4 p-4">
                <Link href={`/write/teacher/${t.id}`} className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {t.isDemo && <Pill className="mr-2 bg-demo text-white">가상</Pill>}
                    {t.title}
                  </p>
                  <p className="mt-0.5 text-[13px] text-ink-3">
                    {new Date(t.createdAt).toLocaleString("ko-KR")}
                    {t.joinCode && <span className="ml-2 font-mono">코드 {fmtCode(t.joinCode)}</span>}
                  </p>
                </Link>
                <button
                  className="shrink-0 rounded-sm px-2 py-1 text-[13px] text-ink-3 hover:bg-canvas"
                  onClick={() => {
                    if (confirm("이 기기의 목록에서만 지웁니다. 과제 데이터를 삭제하려면 과제 화면에서 '과제 삭제'를 쓰세요.")) {
                      forgetTask(t.id);
                      setTasks(getSavedTasks());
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
    </>
  );
}
