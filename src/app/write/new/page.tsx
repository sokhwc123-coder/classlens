"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, cx, Field, inputCls, Notice } from "@/components/ui";
import { PageTitle } from "@/components/site/SiteChrome";
import { PolicyEditor } from "@/components/write/teacher/PolicyEditor";
import { DEFAULT_RUBRIC, RubricEditor } from "@/components/write/teacher/RubricEditor";
import { DeviceChecklist } from "@/components/write/teacher/DeviceChecklist";
import { StudentPreview } from "@/components/write/teacher/StudentPreview";
import { TeacherBar } from "@/components/write/teacher/common";
import { api, ApiError } from "@/lib/client/api";
import { saveTask, type WriteTemplate } from "@/lib/write/clientTeacher";
import { DEFAULT_POLICY } from "@/lib/write/policy";
import type { AiPolicy, RubricCriterion, TaskDTO } from "@/lib/write/types";

export default function NewWriteTask() {
  const router = useRouter();
  const [templates, setTemplates] = useState<WriteTemplate[] | null>(null);
  const [picked, setPicked] = useState<string>("blank");
  const [title, setTitle] = useState("");
  const [gradeLabel, setGradeLabel] = useState("고1 영어");
  const [prompt, setPrompt] = useState("");
  const [minWords, setMinWords] = useState(80);
  const [maxWords, setMaxWords] = useState(150);
  const [timeLimitMin, setTimeLimitMin] = useState(35);
  const [rubric, setRubric] = useState<RubricCriterion[]>(DEFAULT_RUBRIC);
  const [policy, setPolicy] = useState<AiPolicy>(DEFAULT_POLICY);
  const [note, setNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const [accessCode, setAccessCode] = useState("");
  const [aiOn, setAiOn] = useState<boolean | null>(null);

  useEffect(() => {
    api<{ requiresAccessCode: boolean; aiAvailable: boolean }>("/api/write/tasks")
      .then((r) => {
        setNeedsCode(r.requiresAccessCode);
        setAiOn(r.aiAvailable);
      })
      .catch(() => undefined);
    api<WriteTemplate[] | { templates: WriteTemplate[] }>("/api/write/templates")
      .then((r) => setTemplates(Array.isArray(r) ? r : r.templates))
      .catch(() => setTemplates([]));
  }, []);

  function pick(id: string) {
    setPicked(id);
    const t = templates?.find((x) => x.id === id);
    if (!t) {
      setTitle("");
      setPrompt("");
      setMinWords(80);
      setMaxWords(150);
      setTimeLimitMin(35);
      setRubric(DEFAULT_RUBRIC);
      setPolicy(DEFAULT_POLICY);
      setNote(null);
      return;
    }
    setTitle(t.title);
    setGradeLabel(t.gradeLabel);
    setPrompt(t.prompt);
    setMinWords(t.minWords);
    setMaxWords(t.maxWords);
    setTimeLimitMin(t.timeLimitMin);
    setRubric(structuredClone(t.rubric));
    setPolicy(structuredClone(t.policy));
    setNote(t.teacherNote ?? null);
  }

  const problems: string[] = [];
  if (!title.trim()) problems.push("제목을 적어 주세요.");
  if (prompt.trim().length < 10) problems.push("쓰기 과제를 10자 이상 적어 주세요.");
  if (!(minWords >= 10 && maxWords > minWords && maxWords <= 600)) problems.push("단어 수 범위를 확인해 주세요 (최소 10, 최대 600, 최소 < 최대).");
  if (!(timeLimitMin >= 5 && timeLimitMin <= 120)) problems.push("제한 시간은 5~120분입니다.");
  if (needsCode && !accessCode.trim()) problems.push("교사 접근 코드를 입력해 주세요.");
  if (rubric.some((c) => !c.name.trim() || c.levels.some((l) => !l.descriptor.trim()))) problems.push("루브릭 기준 이름과 세 단계 설명을 모두 적어 주세요.");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (problems.length) {
      setErr(problems[0]!);
      return;
    }
    setErr(null);
    setBusy(true);
    try {
      const r = await api<{ task: TaskDTO; teacherKey: string }>("/api/write/tasks", {
        body: {
          title: title.trim(),
          prompt: prompt.trim(),
          gradeLabel: gradeLabel.trim(),
          minWords,
          maxWords,
          timeLimitMin,
          rubric,
          policy,
          accessCode: accessCode.trim() || undefined,
        },
      });
      saveTask({
        id: r.task.id,
        title: r.task.title,
        key: r.teacherKey,
        joinCode: r.task.joinCode,
        createdAt: r.task.createdAt,
        isDemo: false,
      });
      router.push(`/write/teacher/${r.task.id}?created=1`);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "과제를 만들지 못했습니다.");
      setBusy(false);
    }
  }

  return (
    <>
      <TeacherBar active="new" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">
        <PageTitle title="새 쓰기 평가 만들기" sub="수업 시간 안에 학교 기기로 쓰는 영어 쓰기 평가입니다. 기본은 AI 없이 쓰기이며, 쓰는 과정이 기록됩니다." />

        <form onSubmit={submit} className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-8">
            <section aria-labelledby="tpl">
              <h2 id="tpl" className="text-[17px] font-bold">
                시작하기
              </h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <TplButton selected={picked === "blank"} onClick={() => pick("blank")} title="빈 과제" sub="직접 씁니다" />
                {templates === null && <p className="self-center text-sm text-ink-3">예시를 불러오는 중…</p>}
                {templates?.map((t) => (
                  <TplButton
                    key={t.id}
                    selected={picked === t.id}
                    onClick={() => pick(t.id)}
                    title={t.title}
                    sub={`${t.gradeLabel} · ${t.minWords}~${t.maxWords}단어 · ${t.timeLimitMin}분`}
                  />
                ))}
              </div>
              {note && (
                <Notice tone="info" className="mt-3">
                  {note}
                </Notice>
              )}
            </section>

            <section aria-labelledby="basic" className="space-y-4">
              <h2 id="basic" className="text-[17px] font-bold">
                과제
              </h2>
              <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
                <Field label="제목" htmlFor="title">
                  <input
                    id="title"
                    className={inputCls}
                    value={title}
                    maxLength={80}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="예: 학교에 바라는 점 이메일"
                  />
                </Field>
                <Field label="학년·과목" htmlFor="grade">
                  <input id="grade" className={inputCls} value={gradeLabel} maxLength={30} onChange={(e) => setGradeLabel(e.target.value)} />
                </Field>
              </div>
              <Field label="쓰기 과제 (학생에게 그대로 보입니다)" htmlFor="prompt" hint="영어 과제문과 한국어 안내를 함께 적어도 됩니다.">
                <textarea
                  id="prompt"
                  className={inputCls + " min-h-[140px] resize-y leading-relaxed"}
                  value={prompt}
                  maxLength={1500}
                  onChange={(e) => setPrompt(e.target.value)}
                />
              </Field>
              <div className="grid grid-cols-3 gap-4 sm:max-w-md">
                <Field label="최소 단어" htmlFor="minw">
                  <input
                    id="minw"
                    type="number"
                    min={10}
                    max={600}
                    className={inputCls}
                    value={minWords}
                    onChange={(e) => setMinWords(Number(e.target.value))}
                  />
                </Field>
                <Field label="최대 단어" htmlFor="maxw">
                  <input
                    id="maxw"
                    type="number"
                    min={10}
                    max={600}
                    className={inputCls}
                    value={maxWords}
                    onChange={(e) => setMaxWords(Number(e.target.value))}
                  />
                </Field>
                <Field label="제한 시간(분)" htmlFor="tl">
                  <input
                    id="tl"
                    type="number"
                    min={5}
                    max={120}
                    className={inputCls}
                    value={timeLimitMin}
                    onChange={(e) => setTimeLimitMin(Number(e.target.value))}
                  />
                </Field>
              </div>
            </section>

            <section aria-labelledby="pol">
              <h2 id="pol" className="text-[17px] font-bold">
                쓰는 동안 AI 사용
              </h2>
              <p className="mt-1 mb-3 text-sm text-ink-2">
                성적에 들어가는 수행평가는 <b>AI 없이</b>를 권장합니다. AI는 제출 뒤 선생님 쪽(피드백 초안·구술 질문)에서만 씁니다. 연습 쓰기라면 2025.12
                &lsquo;수행평가 AI 활용 관리 방안&rsquo;처럼 교사가 단계별 허용 수준을 정할 수 있고, 학생 화면과 서버가 그대로 따릅니다.
              </p>
              <PolicyEditor policy={policy} onChange={setPolicy} />
            </section>

            <section aria-labelledby="rub">
              <h2 id="rub" className="text-[17px] font-bold">
                루브릭
              </h2>
              <p className="mt-1 mb-3 text-sm text-ink-2">채점은 선생님만 합니다. AI는 점수를 매기지 않습니다.</p>
              <RubricEditor rubric={rubric} onChange={setRubric} />
            </section>
          </div>

          <aside className="lg:sticky lg:top-4 lg:self-start">
            <StudentPreview policy={policy} minWords={minWords} maxWords={maxWords} timeLimitMin={timeLimitMin} />
            {aiOn === false && (
              <Notice tone="info" className="mt-4">
                서버에 AI가 연결되어 있지 않아 AI 기능(쓰는 중 도움·피드백 초안)은 꺼집니다. 과정 기록·재생·확인 지점·채점·규칙 기반 구술 질문은 그대로 쓸 수
                있습니다.
              </Notice>
            )}
            <DeviceChecklist className="mt-4" compact />
            {needsCode && (
              <div className="mt-4">
                <Field label="교사 접근 코드" htmlFor="ac" hint="베타 기간에는 운영자가 알려 준 코드가 필요합니다.">
                  <input id="ac" type="password" className={inputCls} value={accessCode} onChange={(e) => setAccessCode(e.target.value)} autoComplete="off" />
                </Field>
              </div>
            )}
            {err && (
              <Notice tone="error" className="mt-4">
                {err}
              </Notice>
            )}
            <Button type="submit" size="lg" className="mt-4 w-full" loading={busy}>
              과제 만들기
            </Button>
            <p className="mt-2 text-[13px] text-ink-3">만든 뒤 참여 코드가 나옵니다. &lsquo;시작&rsquo;을 누르기 전에는 학생이 쓰기를 시작할 수 없습니다.</p>
          </aside>
        </form>
      </main>
    </>
  );
}

function TplButton({ selected, onClick, title, sub }: { selected: boolean; onClick: () => void; title: string; sub: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cx("rounded-sm border p-3 text-left", selected ? "border-teal bg-teal/5 ring-1 ring-teal" : "border-line-2 bg-surface hover:border-ink/40")}
    >
      <span className="block text-sm font-semibold">{title}</span>
      <span className="mt-0.5 block text-xs text-ink-3">{sub}</span>
    </button>
  );
}
