"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, Notice } from "@/components/ui";
import { PageTitle } from "@/components/site/SiteChrome";
import { TeacherBar } from "@/components/write/teacher/common";
import { api, ApiError } from "@/lib/client/api";
import { saveTask } from "@/lib/write/clientTeacher";
import type { TaskDTO } from "@/lib/write/types";

export default function WriteDemo() {
  const router = useRouter();
  const [busy, setBusy] = useState<null | "no_ai" | "guided">(null);
  const [err, setErr] = useState<string | null>(null);

  async function start(variant: "no_ai" | "guided") {
    setErr(null);
    setBusy(variant);
    try {
      const r = await api<{ task: TaskDTO; teacherKey: string }>("/api/write/demo", { method: "POST", body: { variant } });
      saveTask({
        id: r.task.id,
        title: r.task.title,
        key: r.teacherKey,
        joinCode: r.task.joinCode,
        createdAt: r.task.createdAt,
        isDemo: true,
      });
      router.push(`/write/teacher/${r.task.id}`);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "가상 학급을 만들지 못했습니다.");
      setBusy(null);
    }
  }

  return (
    <>
      <TeacherBar active="demo" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <PageTitle title="가상 학급으로 체험하기" sub="고1 영어 쓰기 평가를 마친 가상 학급(24명)의 교사 화면을 엽니다." />
        <Card className="mt-6 p-6">
          <ol className="space-y-3 text-[15px] leading-relaxed">
            <li>
              <b className="mr-2 font-mono text-teal-ink">1</b>학생 한 명이 글을 쓰고 고친 과정을 재생해 봅니다.
            </li>
            <li>
              <b className="mr-2 font-mono text-teal-ink">2</b>&lsquo;확인할 지점&rsquo;이 있는 학생의 리포트에서, 판정 대신 구술 질문으로 확인하는 흐름을
              봅니다.
            </li>
            <li>
              <b className="mr-2 font-mono text-teal-ink">3</b>&lsquo;제출 후 피드백&rsquo; 초안을 읽고 빼거나 고친 뒤 학생에게 보냅니다. AI는 쓰는 동안이
              아니라 이때 선생님을 돕습니다.
            </li>
            <li>
              <b className="mr-2 font-mono text-teal-ink">4</b>새 탭에서 직접 학생이 되어 2분 써 보고, 교사 화면에 내 기록이 생기는 것을 봅니다.
            </li>
            <li>
              <b className="mr-2 font-mono text-teal-ink">5</b>학급 요약에서 다음 수업 지도 포인트를 봅니다.
            </li>
          </ol>
          <Notice tone="demo" className="mt-5" title="모두 지어낸 데이터입니다">
            학생 이름, 글, 과정 기록은 실제 학생 것이 아닙니다. 피드백 초안과 AI 응답도 미리 만들어 둔 체험용 예시이며 화면에 &lsquo;체험용 예시&rsquo;로
            표시됩니다. 가상 학급은 24시간 뒤 자동으로 지워집니다.
          </Notice>
          {err && (
            <Notice tone="error" className="mt-4">
              {err}
            </Notice>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button size="lg" variant="demo" loading={busy === "no_ai"} disabled={busy !== null} onClick={() => void start("no_ai")}>
              가상 학급 열기 (AI 없이 쓴 반)
            </Button>
            <Button size="lg" variant="secondary" loading={busy === "guided"} disabled={busy !== null} onClick={() => void start("guided")}>
              비교: AI 도움을 일부 허용한 반
            </Button>
          </div>
          <p className="mt-2 text-[13px] text-ink-3">
            기본은 수행평가에 권장하는 &lsquo;AI 없이&rsquo; 설정입니다. 연습 쓰기에서 단계별 도움을 허용하면 기록이 어떻게 달라지는지 비교해 볼 수 있습니다.
          </p>
        </Card>
      </main>
    </>
  );
}
