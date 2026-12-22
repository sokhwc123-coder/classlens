import { StrictMode, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import WriteLanding from "@/app/write/page";
import WriteDemo from "@/app/write/demo/page";
import NewWriteTask from "@/app/write/new/page";
import WriteTeacherHome from "@/app/write/teacher/page";
import WriteTaskPage from "@/app/write/teacher/[taskId]/page";
import StudentReportPage from "@/app/write/teacher/[taskId]/students/[studentId]/page";
import WritePresent from "@/app/write/teacher/[taskId]/present/page";
import { Spinner } from "@/components/ui";
import { WriteChrome } from "@/components/write/WriteChrome";
import { StudentApp } from "@/components/write/student/StudentApp";
import { WriteJoinBox } from "@/components/write/student/WriteJoinBox";
import { getSavedTasks } from "@/lib/write/clientTeacher";
// 서비스 코드가 쓰는 것과 같은 저장소 인스턴스를 쓰려고 실제 경로(@/lib/write/repo → memRepo 로 대체됨)로 가져온다
import * as repoModule from "@/lib/write/repo";
import type * as Mem from "./memRepo";
const { flush, peekTasks, resetStore } = repoModule as unknown as typeof Mem;
import { installServer, onServerChange } from "./server";
import { pathname, RouterCtx, search, type Nav } from "../../src/router";

installServer();

type PaneName = "teacher" | "student" | "present";
const PANE_KEY = "writetrail-demo:panes:v1";
const INTRO_KEY = "writetrail-demo:intro-seen:v1";
const MODE_KEY = "writetrail-demo:mode";
const DEFAULT_PATH: Record<PaneName, string> = { teacher: "/write", student: "/write/join", present: "/present-empty" };

function savedPaths(): Partial<Record<PaneName, string>> {
  try {
    return JSON.parse(localStorage.getItem(PANE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

const paneControl: Partial<Record<PaneName, { push: (p: string) => void; scrollTop: () => void }>> = {};

// 실제 화면이 window.scrollTo 로 맨 위로 올리는 곳을 각 화면 영역 기준으로 바꾼다 (build.mjs 의 치환과 연결)
(window as unknown as Record<string, unknown>).__wtScroll = () => {
  paneControl.student?.scrollTop();
};

const paramCache = new Map<string, Promise<unknown>>();
const paramsFor = <T,>(key: string, value: T): Promise<T> => {
  if (!paramCache.has(key)) paramCache.set(key, Promise.resolve(value));
  return paramCache.get(key) as Promise<T>;
};

function JoinView({ path }: { path: string }) {
  const code = (new URLSearchParams(search(path)).get("code") ?? "").replace(/\D/g, "").slice(0, 6);
  return (
    <>
      <WriteChrome minimal />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-8">
        <WriteJoinBox initialCode={code} />
      </main>
    </>
  );
}

function PresentEmpty() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <p className="text-lg font-semibold">프로젝터 화면</p>
      <p className="max-w-md text-sm text-ink-2">
        교사 화면에서 과제를 연 뒤 <b>학생 참여</b> 버튼 → <b>프로젝터 화면</b>을 누르면 이곳에 참여 코드가 크게 표시됩니다.
      </p>
    </main>
  );
}

function RouteView({ path }: { path: string }) {
  const p = pathname(path);
  let m: RegExpMatchArray | null;
  if (p === "/write") return <WriteLanding />;
  if (p === "/write/demo") return <WriteDemo />;
  if (p === "/write/new") return <NewWriteTask />;
  if (p === "/write/teacher") return <WriteTeacherHome />;
  if (p === "/write/join") return <JoinView path={path} />;
  if (p === "/write/s") return <StudentApp />;
  if ((m = p.match(/^\/write\/teacher\/([^/]+)\/present$/))) return <WritePresent params={paramsFor(p, { taskId: m[1]! })} />;
  if ((m = p.match(/^\/write\/teacher\/([^/]+)\/students\/([^/]+)$/))) return <StudentReportPage params={paramsFor(p, { taskId: m[1]!, studentId: m[2]! })} />;
  if ((m = p.match(/^\/write\/teacher\/([^/]+)$/))) return <WriteTaskPage params={paramsFor(p, { taskId: m[1]! })} />;
  if (p === "/present-empty") return <PresentEmpty />;
  return (
    <main className="flex flex-1 items-center justify-center p-8 text-ink-2">
      이 체험판에서는 열 수 없는 화면입니다.
      <button className="ml-2 font-semibold text-brand underline" onClick={() => paneControl.teacher?.push("/write")}>
        처음으로
      </button>
    </main>
  );
}

function Pane({ name, className }: { name: PaneName; className?: string }) {
  const [history, setHistory] = useState<string[]>(() => [savedPaths()[name] ?? DEFAULT_PATH[name]]);
  const path = history[history.length - 1]!;
  const scrollRef = useRef<HTMLDivElement>(null);
  const prev = useRef(path);

  useEffect(() => {
    const all = savedPaths();
    all[name] = path;
    try {
      localStorage.setItem(PANE_KEY, JSON.stringify(all));
    } catch {
      /* 무시 */
    }
    if (prev.current !== path) scrollRef.current?.scrollTo({ top: 0 });
    prev.current = path;
  }, [name, path]);

  const nav: Nav = useMemo(
    () => ({
      pane: name,
      path,
      push: (p) => setHistory((h) => [...h.slice(-30), p]),
      replace: (p) => setHistory((h) => [...h.slice(0, -1), p]),
      back: () => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h)),
    }),
    [name, path],
  );

  useEffect(() => {
    paneControl[name] = { push: nav.push, scrollTop: () => scrollRef.current?.scrollTo({ top: 0 }) };
  }, [name, nav]);

  return (
    <div ref={scrollRef} data-pane={name} className={"relative overflow-y-auto overscroll-contain bg-canvas " + (className ?? "")}>
      <RouterCtx.Provider value={nav}>
        <div className="flex min-h-full flex-col">
          <Suspense
            fallback={
              <main className="flex flex-1 items-center justify-center">
                <Spinner className="size-6 text-brand" />
              </main>
            }
          >
            <RouteView key={path} path={path} />
          </Suspense>
        </div>
      </RouterCtx.Provider>
    </div>
  );
}

type Mode = "teacher" | "student" | "split" | "present";
const MODES: { id: Mode; label: string; short: string }[] = [
  { id: "teacher", label: "교사 화면", short: "교사" },
  { id: "student", label: "학생 화면", short: "학생" },
  { id: "split", label: "나란히 보기", short: "나란히" },
  { id: "present", label: "프로젝터 화면", short: "프로젝터" },
];

function useWide() {
  const [wide, setWide] = useState(() => window.innerWidth >= 1200);
  useEffect(() => {
    const on = () => setWide(window.innerWidth >= 1200);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return wide;
}

/** 교사 화면에서 가장 최근에 연 과제(학생 화면 안내에 참여 코드를 보여 주기 위해) */
function useLatestTask() {
  const get = useCallback(() => {
    const live = peekTasks();
    for (const s of getSavedTasks()) {
      const t = live.find((x) => x.id === s.id && x.status !== "closed");
      if (t) return t;
    }
    return null;
  }, []);
  const [task, setTask] = useState(get);
  useEffect(() => {
    const off = onServerChange(() => setTask(get()));
    const t = window.setInterval(() => setTask(get()), 1000);
    return () => {
      off();
      window.clearInterval(t);
    };
  }, [get]);
  return task;
}

function StudentHelper({ onGo }: { onGo: (code: string) => void }) {
  const task = useLatestTask();
  return (
    <div className="mx-auto mb-3 w-full max-w-[400px] rounded-xl border border-demo/25 bg-demo-soft px-4 py-3 text-[13px] text-ink-2">
      <p className="font-semibold text-demo">학생 화면 (이 브라우저 안의 시뮬레이션)</p>
      {task ? (
        <p className="mt-1">
          참여 코드 <b className="font-mono text-ink">{task.joinCode.replace(/(\d{3})(\d{3})/, "$1 $2")}</b>
          <button className="ml-2 rounded-md bg-demo px-2 py-0.5 text-[12px] font-semibold text-white hover:opacity-90" onClick={() => onGo(task.joinCode)}>
            이 코드로 참여 화면 열기
          </button>
        </p>
      ) : (
        <p className="mt-1">먼저 교사 화면에서 가상 학급을 열거나 과제를 만들고 시작하면 참여 코드가 여기에 표시됩니다.</p>
      )}
    </div>
  );
}

function IntroModal({ open, onClose, onStart }: { open: boolean; onClose: () => void; onStart: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/50 p-4" role="dialog" aria-modal="true" aria-labelledby="intro-title">
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
        <span className="rounded-full bg-demo-soft px-2.5 py-0.5 text-[12px] font-bold text-demo">체험판 · 가상 데이터</span>
        <h2 id="intro-title" className="mt-4 text-xl font-bold">
          쓰기 발자국 — AI를 의심하는 대신, 과정을 보이게
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-2">
          고1 영어 쓰기 수행평가를 수업 시간 안에 학교 기기로 치르는 도구입니다. 학생은 <b>AI 없이</b> 쓰고, 쓰고 고친 과정이 자동으로 남습니다. 교사는 그
          근거를 보고 확인·채점하며, AI는 제출 뒤 교사의 피드백 초안·구술 질문 준비에만 씁니다. 설치·가입·서버 없이 실제 서비스와 같은 화면 코드로 동작합니다.
        </p>
        <ol className="mt-4 space-y-2 text-sm leading-relaxed">
          <li>
            <b className="text-brand">1.</b> <b>가상 학급 열기</b> → 고1 학생 24명이 '교장 선생님께 보내는 제안 이메일'을 쓴 기록이 열립니다.
          </li>
          <li>
            <b className="text-brand">2.</b> <b>확인할 지점</b>이 있는 학생을 눌러 과정 재생, 단어 수 그래프, 구술 확인 질문을 보고, <b>제출 후 피드백</b>{" "}
            초안을 고쳐 학생에게 보내 보세요.
          </li>
          <li>
            <b className="text-brand">3.</b> <b>학급 요약</b> 탭에서 학급 전체의 '다시 볼 곳' 유형과 다음 수업 포인트를 봅니다.
          </li>
          <li>
            <b className="text-brand">4.</b> 위쪽 <b>학생 화면</b>(또는 <b>나란히 보기</b>)에서 직접 학생이 되어 써 보세요. 제출하면 교사 화면에 내 과정이
            리포트로 남고, 교사가 보낸 피드백이 학생 화면에 나타납니다.
          </li>
        </ol>
        <div className="mt-5 rounded-xl bg-canvas p-4 text-[13px] leading-relaxed text-ink-2">
          <p className="font-semibold text-ink">체험판의 한계</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>
              실제 AI를 호출하지 않습니다. 가상 학급의 피드백 초안은 <b>미리 작성된 예시</b>이고, 직접 만든 초안·도움은 <b>규칙 기반 체험용 응답</b>(AI
              아님)입니다.
            </li>
            <li>학생 24명과 기록은 모두 가상입니다. 이 도구는 AI 사용 여부를 판정하지 않습니다.</li>
            <li>데이터는 이 브라우저에만 저장됩니다. 다른 기기·휴대폰으로는 참여할 수 없고, QR은 예시 주소입니다.</li>
            <li>보안 기능(관리 키 해시 저장, 요청 수 제한 일부)은 단순화되어 있습니다.</li>
          </ul>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button className="rounded-lg border border-line-2 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-canvas" onClick={onClose}>
            둘러보기
          </button>
          <button className="rounded-lg bg-demo px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90" onClick={onStart}>
            가상 학급으로 시작
          </button>
        </div>
      </div>
    </div>
  );
}

function PhoneFrame({ framed, children }: { framed: boolean; children: ReactNode }) {
  if (!framed) return <>{children}</>;
  return (
    <div className="mx-auto h-[min(820px,calc(100dvh-170px))] w-full max-w-[430px] shrink-0 overflow-hidden rounded-[36px] border-[9px] border-ink bg-ink shadow-2xl">
      <div className="wt-phone h-full overflow-hidden rounded-[28px] bg-canvas">{children}</div>
    </div>
  );
}

function Shell() {
  const wide = useWide();
  const [mode, setModeState] = useState<Mode>(() => (localStorage.getItem(MODE_KEY) as Mode) || "teacher");
  const [intro, setIntro] = useState(() => !localStorage.getItem(INTRO_KEY));
  const effective: Mode = mode === "split" && !wide ? "teacher" : mode;

  const setMode = useCallback((m: Mode) => {
    document.querySelectorAll("dialog[open]").forEach((d) => (d as HTMLDialogElement).close());
    setModeState(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* 무시 */
    }
  }, []);

  // 실제 화면의 "새 창으로 프로젝터 화면"을 체험판 안의 프로젝터 탭으로 연결
  useEffect(() => {
    const original = window.open.bind(window);
    window.open = ((url?: string | URL, target?: string, features?: string) => {
      const u = String(url ?? "");
      if (u.startsWith("/")) {
        if (u.includes("/present")) {
          paneControl.present?.push(u);
          setMode("present");
        } else {
          paneControl.teacher?.push(u);
          setMode("teacher");
        }
        return null;
      }
      return original(url, target, features);
    }) as typeof window.open;
    return () => {
      window.open = original;
    };
  }, [setMode]);

  // 실제 화면의 '새 탭' 링크(/write/join?code=...)는 체험판 안의 학생 화면으로 연다
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[target=_blank]") as HTMLAnchorElement | null;
      const href = a?.getAttribute("href") ?? "";
      if (!a || !href.startsWith("/")) return;
      e.preventDefault();
      if (href.startsWith("/write/join") || href.startsWith("/write/s")) {
        paneControl.student?.push(href);
        setMode(window.innerWidth >= 1200 ? "split" : "student");
      } else {
        paneControl.teacher?.push(href);
        setMode("teacher");
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [setMode]);

  function closeIntro() {
    setIntro(false);
    try {
      localStorage.setItem(INTRO_KEY, "1");
    } catch {
      /* 무시 */
    }
  }

  function reset() {
    if (!confirm("체험판의 모든 과제·학생 기록을 지우고 처음 상태로 돌아갈까요?")) return;
    resetStore();
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith("writetrail")) localStorage.removeItem(k);
      for (const k of Object.keys(sessionStorage)) if (k.startsWith("writetrail")) sessionStorage.removeItem(k);
    } catch {
      /* 무시 */
    }
    window.removeEventListener("beforeunload", flush);
    location.reload();
  }

  const framed = window.innerWidth >= 500;
  const showTeacher = effective === "teacher" || effective === "split";
  const showStudent = effective === "student" || effective === "split";
  const showPresent = effective === "present";

  return (
    <div className="flex h-dvh flex-col">
      <header className="z-50 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-ink bg-ink px-3 py-2 text-white sm:px-4">
        <div className="flex items-center gap-2">
          <span className="text-[15px] font-bold tracking-tight">쓰기 발자국</span>
          <span className="rounded-full bg-demo px-2 py-0.5 text-[11px] font-bold" title="학생과 기록은 모두 가상이며 실제 AI를 호출하지 않습니다">
            체험판 · 가상 데이터
          </span>
        </div>
        <nav className="order-3 flex w-full rounded-lg bg-white/10 p-0.5 sm:order-none sm:w-auto" aria-label="화면 전환">
          {MODES.filter((m) => m.id !== "split" || wide).map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              aria-pressed={effective === m.id}
              className={
                "flex-1 rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors sm:flex-none " +
                (effective === m.id ? "bg-white text-ink" : "text-white/80 hover:bg-white/10 hover:text-white")
              }
            >
              <span className="hidden sm:inline">{m.label}</span>
              <span className="sm:hidden">{m.short}</span>
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <button className="rounded-md px-2.5 py-1.5 text-[13px] font-semibold text-white/85 hover:bg-white/10" onClick={() => setIntro(true)}>
            안내·한계
          </button>
          <button className="rounded-md px-2.5 py-1.5 text-[13px] font-semibold text-white/85 hover:bg-white/10" onClick={reset}>
            처음부터 다시
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <Pane name="teacher" className={showTeacher ? "min-w-0 flex-1" : "hidden"} />
        <div
          className={
            showStudent
              ? effective === "split"
                ? "flex w-[480px] shrink-0 flex-col justify-center border-l border-line bg-[#e9edf3] px-5 py-4"
                : "flex min-w-0 flex-1 flex-col bg-[#e9edf3] px-3 py-4 sm:px-6"
              : "hidden"
          }
        >
          <StudentHelper onGo={(code) => paneControl.student?.push(`/write/join?code=${code}`)} />
          <PhoneFrame framed={framed}>
            <Pane name="student" className={framed ? "h-full" : "wt-phone min-h-0 flex-1 rounded-xl border border-line"} />
          </PhoneFrame>
        </div>
        <Pane name="present" className={showPresent ? "min-w-0 flex-1 bg-white" : "hidden"} />
      </div>

      <IntroModal
        open={intro}
        onClose={closeIntro}
        onStart={() => {
          closeIntro();
          setMode("teacher");
          paneControl.teacher?.push("/write/demo");
        }}
      />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Shell />
  </StrictMode>,
);
