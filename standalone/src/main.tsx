import { StrictMode, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import Home from "@/app/page";
import DemoStart from "@/app/demo/page";
import About from "@/app/about/page";
import Library from "@/app/library/page";
import JoinPage from "@/app/join/page";
import PlayPage from "@/app/play/page";
import TeacherHome from "@/app/teacher/page";
import NewLesson from "@/app/teacher/new/page";
import LessonPage from "@/app/teacher/lessons/[lessonId]/page";
import Present from "@/app/teacher/lessons/[lessonId]/present/page";
import { JoinBox } from "@/components/JoinBox";
import { Logo, Spinner } from "@/components/ui";
import { DB_KEY, installMockServer, onDbChange, peekLessons, resetDb } from "./mockServer";
import { pathname, RouterCtx, type Nav } from "./router";

installMockServer();

// ---------------- 화면(pane)과 주소 ----------------
type PaneName = "teacher" | "student" | "present";
const PANE_KEY = "classlens-demo:panes:v1";
const INTRO_KEY = "classlens-demo:intro-seen:v1";
const DEFAULT_PATH: Record<PaneName, string> = { teacher: "/", student: "/join", present: "/present-empty" };

function savedPaths(): Partial<Record<PaneName, string>> {
  try {
    return JSON.parse(localStorage.getItem(PANE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

const paneControl: Partial<Record<PaneName, { push: (p: string) => void; scrollTop: () => void; el: () => HTMLElement | null }>> = {};
// 실제 화면 코드가 window.scrollTo / document.getElementById 를 쓰는 곳을 화면 영역 기준으로 바꾸기 위한 연결점 (build.mjs 참고)
(window as unknown as Record<string, unknown>).__clTeacherScroll = () => paneControl.teacher?.scrollTop();

const paramCache = new Map<string, Promise<unknown>>();
const paramsFor = <T,>(key: string, value: T): Promise<T> => {
  if (!paramCache.has(key)) paramCache.set(key, Promise.resolve(value));
  return paramCache.get(key) as Promise<T>;
};

function JoinWithCode({ code }: { code: string }) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-8">
      <div className="mb-6">
        <Logo />
      </div>
      <JoinBox initialCode={code.replace(/\D/g, "").slice(0, 6)} compact />
    </main>
  );
}

function PresentEmpty() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <Logo />
      <p className="text-lg font-semibold">프로젝터 화면</p>
      <p className="max-w-md text-sm text-ink-2">교사 화면에서 수업을 연 뒤 위쪽 참여 코드 버튼 → <b>전체 화면 (프로젝터용)</b>을 누르면 이곳에 학생 참여용 QR과 코드가 표시됩니다.</p>
    </main>
  );
}

function RouteView({ path }: { path: string }) {
  const p = pathname(path);
  let m: RegExpMatchArray | null;
  if (p === "/") return <Home />;
  if (p === "/demo") return <DemoStart />;
  if (p === "/about") return <About />;
  if (p === "/library") return <Library />;
  if (p === "/join") return <JoinPage />;
  if ((m = p.match(/^\/j\/([^/]+)$/))) return <JoinWithCode code={m[1]!} />;
  if (p === "/play") return <PlayPage />;
  if (p === "/teacher") return <TeacherHome />;
  if (p === "/teacher/new") return <NewLesson />;
  if ((m = p.match(/^\/teacher\/lessons\/([^/]+)\/present$/))) return <Present params={paramsFor(p, { lessonId: m[1]! })} />;
  if ((m = p.match(/^\/teacher\/lessons\/([^/]+)$/))) return <LessonPage params={paramsFor(p, { lessonId: m[1]! })} />;
  if (p === "/present-empty") return <PresentEmpty />;
  return (
    <main className="flex flex-1 items-center justify-center p-8 text-ink-2">
      이 데모에서는 열 수 없는 화면입니다. <button className="ml-2 font-semibold text-brand underline" onClick={() => paneControl.teacher?.push("/")}>처음으로</button>
    </main>
  );
}

function Pane({ name, className, children }: { name: PaneName; className?: string; children?: ReactNode }) {
  const [history, setHistory] = useState<string[]>(() => [savedPaths()[name] ?? DEFAULT_PATH[name]]);
  const path = history[history.length - 1]!;
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevPathname = useRef(pathname(path));

  useEffect(() => {
    const all = savedPaths();
    all[name] = path;
    try {
      localStorage.setItem(PANE_KEY, JSON.stringify(all));
    } catch {
      /* 무시 */
    }
    if (prevPathname.current !== pathname(path)) scrollRef.current?.scrollTo({ top: 0 });
    prevPathname.current = pathname(path);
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
    paneControl[name] = {
      push: nav.push,
      scrollTop: () => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" }),
      el: () => scrollRef.current,
    };
  }, [name, nav]);

  return (
    <div ref={scrollRef} className={"relative overflow-y-auto overscroll-contain bg-canvas " + (className ?? "")}>
      {children}
      <RouterCtx.Provider value={nav}>
        <div className="flex min-h-full flex-col">
          <Suspense
            fallback={
              <main className="flex flex-1 items-center justify-center">
                <Spinner className="size-6 text-brand" />
              </main>
            }
          >
            <RouteView key={pathname(path)} path={path} />
          </Suspense>
        </div>
      </RouterCtx.Provider>
    </div>
  );
}

// ---------------- 데모 셸 ----------------
type Mode = "teacher" | "student" | "split" | "present";
const MODES: { id: Mode; label: string; short: string }[] = [
  { id: "teacher", label: "교사 화면", short: "교사" },
  { id: "student", label: "학생 화면", short: "학생" },
  { id: "split", label: "나란히 보기", short: "나란히" },
  { id: "present", label: "프로젝터 화면", short: "프로젝터" },
];

function useWide() {
  const [wide, setWide] = useState(() => window.innerWidth >= 1100);
  useEffect(() => {
    const on = () => setWide(window.innerWidth >= 1100);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return wide;
}

function useLatestLesson() {
  const get = useCallback(() => {
    let saved: { id: string }[] = [];
    try {
      saved = JSON.parse(localStorage.getItem("classlens:lessons:v1") ?? "[]");
    } catch {
      /* 무시 */
    }
    const lessons = peekLessons();
    for (const s of saved) {
      const l = lessons.find((x) => x.id === s.id);
      if (l) return l;
    }
    return null;
  }, []);
  const [lesson, setLesson] = useState(get);
  useEffect(() => {
    // 수업 목록(localStorage)은 가상 서버 응답 뒤에 저장되므로, 변경 알림과 함께 1초마다도 다시 확인한다
    const off = onDbChange(() => setLesson(get()));
    const t = window.setInterval(() => setLesson(get()), 1000);
    return () => {
      off();
      window.clearInterval(t);
    };
  }, [get]);
  return lesson;
}

function StudentHelper({ onGo }: { onGo: (code: string) => void }) {
  const lesson = useLatestLesson();
  return (
    <div className="mx-auto mb-3 w-full max-w-[400px] rounded-xl border border-demo/25 bg-demo-soft px-4 py-3 text-[13px] text-ink-2">
      <p className="font-semibold text-demo">학생 휴대폰 화면 (시뮬레이션)</p>
      {lesson ? (
        <p className="mt-1">
          교사 화면의 참여 코드 <b className="font-mono text-ink">{lesson.joinCode.replace(/(\d{3})(\d{3})/, "$1 $2")}</b>
          <button className="ml-2 rounded-md bg-demo px-2 py-0.5 text-[12px] font-semibold text-white hover:opacity-90" onClick={() => onGo(lesson.joinCode)}>
            이 코드로 참여 화면 열기
          </button>
        </p>
      ) : (
        <p className="mt-1">먼저 교사 화면에서 데모를 시작하거나 수업을 만들면 참여 코드가 여기에 표시됩니다.</p>
      )}
      <p className="mt-1 text-ink-3">실제 휴대폰이 아니라 이 브라우저 안에서만 동작합니다.</p>
    </div>
  );
}

function PhoneFrame({ framed, children }: { framed: boolean; children: ReactNode }) {
  if (!framed) return <>{children}</>;
  return (
    <div className="mx-auto h-[min(780px,calc(100dvh-190px))] w-[390px] shrink-0 overflow-hidden rounded-[42px] border-[10px] border-ink bg-ink shadow-2xl">
      <div className="h-full overflow-hidden rounded-[32px] bg-canvas">{children}</div>
    </div>
  );
}

function IntroModal({ open, onClose, onStartDemo }: { open: boolean; onClose: () => void; onStartDemo: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/50 p-4" role="dialog" aria-modal="true" aria-labelledby="intro-title">
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-center gap-2">
          <Logo />
          <span className="rounded-full bg-demo-soft px-2.5 py-0.5 text-[12px] font-bold text-demo">인터랙티브 데모 · 가상 데이터</span>
        </div>
        <h2 id="intro-title" className="mt-4 text-xl font-bold">설치·가입·서버 없이 ClassLens 전체 흐름을 체험하는 데모입니다</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-2">실제 웹서비스와 같은 화면 코드를 그대로 사용했고, 서버 대신 브라우저 안의 가상 서버가 동작합니다. 학생 30명과 분석 결과는 모두 <b>가상 데이터</b>입니다.</p>
        <ol className="mt-4 space-y-2 text-sm leading-relaxed">
          <li><b className="text-brand">1.</b> <b>데모 시작</b> → 화면 위 보라색 안내 카드를 따라 버튼을 누르면 됩니다.</li>
          <li><b className="text-brand">2.</b> 질문 보내기 → 가상 학생 30명 응답 → <b>분석 결과</b>(분포·반복 패턴·추천 교수 활동·학생별 근거)</li>
          <li><b className="text-brand">3.</b> 학생별 답변에서 분류를 직접 <b>수정</b>해 보세요. 추천 활동을 선택·제외할 수 있습니다.</li>
          <li><b className="text-brand">4.</b> <b>재평가 만들기</b> → 가상 재평가 응답 → <b>1차 진단 → 재평가 변화 비교</b></li>
          <li><b className="text-brand">5.</b> 위쪽 <b>학생 화면</b> 탭에서 직접 학생으로 참여해 답을 제출할 수도 있습니다. <b>나란히 보기</b>로 교사·학생 화면을 함께 볼 수 있습니다.</li>
        </ol>
        <div className="mt-5 rounded-xl bg-canvas p-4 text-[13px] leading-relaxed text-ink-2">
          <p className="font-semibold text-ink">이 데모의 한계</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>실제 AI를 호출하지 않습니다. 데모 수업의 분석은 <b>미리 작성된 예시</b>이고, 직접 만든 수업의 분석은 <b>키워드 규칙 시뮬레이션</b>(AI 아님, 정확도 낮음)입니다.</li>
            <li>데이터는 이 브라우저에만 저장됩니다. 다른 기기·실제 휴대폰으로 참여할 수 없고, QR 코드는 예시 주소라 스캔해도 연결되지 않습니다.</li>
            <li>직접 조작하는 학생은 1명이며 나머지는 가상 학생입니다. 보안 기능(관리 키 해시 저장·속도 제한 등)은 단순화되어 있습니다.</li>
            <li>가상 데이터의 1차→재평가 변화는 시연용 시나리오이며 실제 학습 효과를 뜻하지 않습니다.</li>
          </ul>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button className="rounded-lg border border-line-2 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-canvas" onClick={onClose}>
            둘러보기
          </button>
          <button className="rounded-lg bg-demo px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90" onClick={onStartDemo}>
            데모 시작 (가상 수업)
          </button>
        </div>
      </div>
    </div>
  );
}

function Shell() {
  const wide = useWide();
  const [mode, setModeState] = useState<Mode>(() => (localStorage.getItem("classlens-demo:mode") as Mode) || "teacher");
  const [intro, setIntro] = useState(() => !localStorage.getItem(INTRO_KEY));
  const effective: Mode = mode === "split" && !wide ? "teacher" : mode;

  const setMode = useCallback((m: Mode) => {
    // 숨겨지는 화면에 열려 있는 창(공유·재평가 등)이 남아 다른 화면 조작을 막지 않도록 닫는다
    document.querySelectorAll("dialog[open]").forEach((d) => (d as HTMLDialogElement).close());
    setModeState(m);
    try {
      localStorage.setItem("classlens-demo:mode", m);
    } catch {
      /* 무시 */
    }
  }, []);

  // 실제 화면의 "새 창으로 프로젝터 화면 열기"를 데모 안의 프로젝터 탭으로 연결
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

  function closeIntro() {
    setIntro(false);
    try {
      localStorage.setItem(INTRO_KEY, "1");
    } catch {
      /* 무시 */
    }
  }

  function reset() {
    if (!confirm("데모의 모든 수업·응답·분석 기록을 지우고 처음 상태로 돌아갈까요?")) return;
    resetDb();
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith("classlens")) localStorage.removeItem(k);
      localStorage.removeItem(DB_KEY);
    } catch {
      /* 무시 */
    }
    location.reload();
  }

  const framed = wide || window.innerWidth >= 500;
  const showTeacher = effective === "teacher" || effective === "split";
  const showStudent = effective === "student" || effective === "split";
  const showPresent = effective === "present";

  return (
    <div className="flex h-dvh flex-col">
      <header className="z-50 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-ink bg-ink px-3 py-2 text-white sm:px-4">
        <div className="flex items-center gap-2">
          <span className="text-[15px] font-bold tracking-tight">ClassLens</span>
          <span className="rounded-full bg-demo px-2 py-0.5 text-[11px] font-bold" title="이 데모의 학생·분석 데이터는 모두 가상입니다">
            가상 데이터 · 시뮬레이션 데모
          </span>
        </div>
        <nav className="order-3 flex w-full rounded-lg bg-white/10 p-0.5 sm:order-none sm:w-auto" aria-label="화면 전환">
          {MODES.filter((m) => m.id !== "split" || wide).map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              aria-pressed={effective === m.id}
              className={"flex-1 rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors sm:flex-none " + (effective === m.id ? "bg-white text-ink" : "text-white/80 hover:bg-white/10 hover:text-white")}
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
        <div className={showStudent ? (effective === "split" ? "flex w-[460px] shrink-0 flex-col justify-center border-l border-line bg-[#e9edf3] px-6 py-4" : "flex min-w-0 flex-1 flex-col bg-[#e9edf3] px-3 py-4 sm:px-6") : "hidden"}>
          <StudentHelper
            onGo={(code) => {
              paneControl.student?.push(`/j/${code}`);
            }}
          />
          <PhoneFrame framed={framed}>
            <Pane name="student" className={framed ? "h-full" : "min-h-0 flex-1 rounded-xl border border-line"} />
          </PhoneFrame>
        </div>
        <Pane name="present" className={showPresent ? "min-w-0 flex-1 bg-white" : "hidden"} />
      </div>

      <IntroModal
        open={intro}
        onClose={closeIntro}
        onStartDemo={() => {
          closeIntro();
          setMode("teacher");
          paneControl.teacher?.push("/demo");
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
