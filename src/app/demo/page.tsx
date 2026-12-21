"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { AppBar, PageTitle } from "@/components/site/SiteChrome";
import { TopicArt } from "@/components/site/Tiles";
import { Notice, Spinner } from "@/components/ui";
import { api, ApiError, saveLesson } from "@/lib/client/api";
import { DEMO_SCENARIOS } from "@/lib/demo/scenarios";
import { findTemplate } from "@/lib/templates";
import type { LessonDTO } from "@/lib/types";

/** 데모 수업 고르기 → 가상 학생 30명이 있는 데모 수업을 만들고 교사 화면으로 이동 (?s=id 이면 바로 시작) */
export default function DemoPage() {
  return (
    <Suspense>
      <DemoChooser />
    </Suspense>
  );
}

function DemoChooser() {
  const router = useRouter();
  const search = useSearchParams();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const auto = useRef(false);

  async function start(id: string) {
    setError(null);
    setBusy(id);
    try {
      const r = await api<{ lesson: LessonDTO; teacherKey: string }>("/api/demo", { body: { scenario: id } });
      saveLesson({ id: r.lesson.id, title: r.lesson.title, key: r.teacherKey, createdAt: r.lesson.createdAt, isDemo: true });
      router.replace(`/teacher/lessons/${r.lesson.id}?tour=1`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "데모를 시작하지 못했습니다.");
      setBusy(null);
    }
  }

  useEffect(() => {
    const s = search.get("s");
    if (s && !auto.current && DEMO_SCENARIOS.some((x) => x.templateId === s)) {
      auto.current = true;
      void start(s);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  return (
    <>
      <AppBar active="demo" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
        <PageTitle title="3분 데모: 수업을 하나 고르세요" sub="가상 학생 30명이 이미 답을 준비해 둔 교실입니다. 이름과 답변은 모두 지어낸 것입니다." />
        {error && (
          <Notice tone="error" className="mt-5">
            {error}
          </Notice>
        )}
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {DEMO_SCENARIOS.map((s) => {
            const t = findTemplate(s.templateId)!;
            const n = (c: string) => s.round1.filter((i) => i.category === c).length;
            return (
              <li key={s.templateId}>
                <button
                  onClick={() => start(s.templateId)}
                  disabled={busy !== null}
                  aria-label={`${s.title.replace("[데모] ", "")} 데모 시작`}
                  className="group flex h-full w-full flex-col border border-line bg-white text-left transition-colors hover:border-ink disabled:opacity-60"
                >
                  <div className="relative h-28 overflow-hidden bg-teal">
                    <TopicArt topic={t.topic} className="absolute top-2 right-3 h-24 w-40 opacity-90" />
                    <span className="absolute bottom-3 left-4 bg-night px-2 py-0.5 text-[12px] font-bold tracking-wide text-white">{s.gradeLabel.split(" · ")[0]}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h2 className="text-[18px] leading-snug font-bold">{s.title.replace("[데모] ", "")}</h2>
                    <p className="mt-1.5 text-[14px] text-ink-2">{s.blurb}</p>
                    <p className="mt-3 text-[13px] text-ink-3">
                      1차 답변 30개 · 오개념 의심 {n("misconception")} · 판단 보류 {n("insufficient")} · 재평가 {s.round2.length}명
                    </p>
                    <span className="mt-4 inline-flex items-center gap-2 self-start font-semibold text-teal-ink group-hover:underline">
                      {busy === s.templateId ? (
                        <>
                          <Spinner className="size-4" /> 교실 준비 중…
                        </>
                      ) : (
                        "이 수업으로 시작 →"
                      )}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-6 text-[13px] text-ink-3">
          데모의 분석 결과는 미리 작성해 둔 예시이며 실제 AI 출력이 아닙니다. 1차와 재평가 사이의 변화도 가상 데이터이므로 학습 효과의 증거가 아닙니다.
        </p>
      </main>
    </>
  );
}
