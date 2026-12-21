"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Button, Card, Field, inputCls, Notice } from "@/components/ui";
import { AppBar, PageTitle } from "@/components/site/SiteChrome";
import { api, ApiError, saveLesson } from "@/lib/client/api";
import { findTemplate, PRESENT_PERFECT, type LessonTemplate } from "@/lib/templates";
import type { LessonDTO } from "@/lib/types";

export default function NewLesson() {
  return (
    <Suspense>
      <NewLessonForm />
    </Suspense>
  );
}

function NewLessonForm() {
  const router = useRouter();
  const search = useSearchParams();
  const fromLibrary = findTemplate(search.get("template"));
  const [title, setTitle] = useState("");
  const [gradeLabel, setGradeLabel] = useState("");
  const [subject, setSubject] = useState("영어");
  const [goal, setGoal] = useState("");
  const [prompt, setPrompt] = useState("");
  const [criteria, setCriteria] = useState<string[]>(["", ""]);
  const [miscon, setMiscon] = useState("");
  const [askConfidence, setAskConfidence] = useState(true);
  const [accessCode, setAccessCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [aiOn, setAiOn] = useState<boolean | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ requiresAccessCode: boolean; aiAvailable: boolean }>("/api/lessons")
      .then((r) => {
        setNeedsCode(r.requiresAccessCode);
        setAiOn(r.aiAvailable);
      })
      .catch(() => undefined);
  }, []);

  // 질문 라이브러리에서 고른 질문으로 미리 채우기
  useEffect(() => {
    if (fromLibrary) fillExample(fromLibrary);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromLibrary?.id]);

  function fillExample(t: LessonTemplate = PRESENT_PERFECT) {
    setTitle(t.title);
    setGradeLabel(t.gradeLabel);
    setSubject(t.subject);
    setGoal(t.learningGoal);
    setPrompt(t.prompt);
    setCriteria([...t.criteria]);
    setMiscon(t.expectedMisconceptions.join("\n"));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const r = await api<{ lesson: LessonDTO; teacherKey: string }>("/api/lessons", {
        body: {
          title,
          subject,
          gradeLabel,
          learningGoal: goal,
          accessCode: accessCode || undefined,
          check: {
            prompt,
            criteria,
            expectedMisconceptions: miscon.split("\n").map((s) => s.trim()).filter(Boolean),
            askConfidence,
          },
        },
      });
      saveLesson({ id: r.lesson.id, title: r.lesson.title, key: r.teacherKey, createdAt: r.lesson.createdAt, isDemo: false });
      router.push(`/teacher/lessons/${r.lesson.id}?created=1`);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "수업을 만들지 못했습니다.");
      setBusy(false);
    }
  }

  return (
    <>
    <AppBar active="teacher" />
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <PageTitle
        title="새 수업 만들기"
        sub="학습 목표, 질문, 평가 기준 세 가지만 정하면 됩니다."
        action={
          <div className="flex gap-2">
            <Link href="/library" className="inline-flex h-8 items-center rounded-sm bg-teal px-3 text-sm font-semibold text-white hover:bg-teal-ink">
              라이브러리에서 고르기
            </Link>
            <Button type="button" variant="secondary" size="sm" onClick={() => fillExample()}>
              예시로 채우기
            </Button>
          </div>
        }
      />

      {fromLibrary && (
        <Notice tone="success" className="mt-4" title={`질문 라이브러리: ${fromLibrary.label}`}>
          질문과 평가 기준을 미리 채웠습니다. 우리 반에 맞게 고친 뒤 수업을 만드세요.{" "}
          <Link href="/library" className="font-semibold underline-offset-2 hover:underline">
            다른 질문 고르기
          </Link>
        </Notice>
      )}

      {aiOn === false && (
        <Notice tone="warn" className="mt-4">
          현재 서버에 AI 분석이 연결되어 있지 않습니다. 응답 수집은 가능하지만 분석 버튼은 비활성화됩니다.
        </Notice>
      )}

      <form onSubmit={submit} className="mt-6 space-y-6" noValidate>
        <Card className="space-y-5 p-5 sm:p-6">
          <h2 className="font-bold">1. 수업 정보</h2>
          <Field label="수업 제목" htmlFor="title">
            <input id="title" className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="예: 현재완료와 단순과거의 의미 차이" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="교과" htmlFor="subject">
              <input id="subject" className={inputCls} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={40} />
            </Field>
            <Field label="대상 (선택)" htmlFor="grade">
              <input id="grade" className={inputCls} value={gradeLabel} onChange={(e) => setGradeLabel(e.target.value)} maxLength={40} placeholder="예: 고등학교 1학년" />
            </Field>
          </div>
          <Field label="학습 목표" htmlFor="goal" hint="학생이 수업 후에 할 수 있어야 하는 것을 한 문장으로 적어 주세요.">
            <textarea id="goal" rows={2} className={inputCls} value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={500} />
          </Field>
        </Card>

        <Card className="space-y-5 p-5 sm:p-6">
          <h2 className="font-bold">2. 이해를 확인할 질문</h2>
          <Field label="학생에게 보여줄 질문" htmlFor="prompt" hint="정답 하나를 고르는 질문보다 '자신의 말로 설명하기' 질문이 이해의 증거를 더 많이 보여줍니다.">
            <textarea id="prompt" rows={5} className={inputCls} value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={1500} />
          </Field>
          <Field label="평가 기준 (성공 기준)" hint="AI는 이 기준에만 근거해 답변을 분류합니다. 철자·문법이 아니라 확인하려는 개념을 적어 주세요.">
            <div className="space-y-2">
              {criteria.map((c, i) => (
                <div key={i} className="flex gap-2">
                  <span className="mt-2.5 w-6 shrink-0 text-sm font-semibold text-ink-3">{i + 1}.</span>
                  <input
                    aria-label={`평가 기준 ${i + 1}`}
                    className={inputCls}
                    value={c}
                    maxLength={300}
                    onChange={(e) => setCriteria(criteria.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  {criteria.length > 1 && (
                    <button type="button" className="shrink-0 rounded-md px-2 text-sm text-ink-3 hover:bg-canvas" onClick={() => setCriteria(criteria.filter((_, j) => j !== i))} aria-label={`평가 기준 ${i + 1} 삭제`}>
                      삭제
                    </button>
                  )}
                </div>
              ))}
              {criteria.length < 6 && (
                <button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={() => setCriteria([...criteria, ""])}>
                  + 기준 추가
                </button>
              )}
            </div>
          </Field>
          <Field label="예상되는 오개념 (선택, 한 줄에 하나)" htmlFor="miscon" hint="교사의 예상은 AI가 참고만 합니다. 답변에 근거가 있을 때만 오개념으로 표시됩니다.">
            <textarea id="miscon" rows={3} className={inputCls} value={miscon} onChange={(e) => setMiscon(e.target.value)} />
          </Field>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-brand" checked={askConfidence} onChange={(e) => setAskConfidence(e.target.checked)} />
            <span>
              <span className="font-semibold">학생에게 확신도도 묻기</span>
              <span className="block text-ink-3">&lsquo;확실해요 / 조금 헷갈려요 / 잘 모르겠어요&rsquo; — 추측한 정답과 확신하는 오개념을 구분하는 보조 정보로만 사용합니다 (AI 분류에는 사용하지 않음).</span>
            </span>
          </label>
        </Card>

        {needsCode && (
          <Card className="p-5 sm:p-6">
            <Field label="교사 접근 코드" htmlFor="access" hint="베타 기간에는 AI 사용 비용 보호를 위해 접근 코드가 필요합니다.">
              <input id="access" className={inputCls} value={accessCode} onChange={(e) => setAccessCode(e.target.value)} />
            </Field>
          </Card>
        )}

        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex justify-end gap-2">
          <Button type="submit" size="lg" loading={busy}>
            수업 만들기
          </Button>
        </div>
      </form>
    </main>
    </>
  );
}
