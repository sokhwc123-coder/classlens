import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { Logo } from "../ui";

export type NavKey = "home" | "library" | "demo" | "teacher" | "about";

const NAV: { key: NavKey; href: string; label: string }[] = [
  { key: "home", href: "/", label: "홈" },
  { key: "library", href: "/library", label: "질문 라이브러리" },
  { key: "teacher", href: "/teacher", label: "내 수업" },
  { key: "demo", href: "/demo", label: "3분 데모" },
  { key: "about", href: "/about", label: "작동 방식" },
];

/**
 * 작업 화면(내 수업·새 수업·데모 선택·참여·대시보드) 공통 상단 막대.
 * 공개 페이지의 배너는 빼고, 같은 메뉴를 짙은 띠에 담아 어느 화면에서든 같은 자리에서 이동할 수 있게 한다.
 */
export function AppBar({ active, minimal }: { active?: NavKey; minimal?: boolean }) {
  return (
    <div className="bg-night text-white">
      <div className="mx-auto flex h-12 max-w-7xl items-center gap-4 px-4 sm:px-6">
        {minimal ? (
          <Logo light />
        ) : (
          <Link href="/" aria-label="ClassLens 홈" className="shrink-0">
            <Logo light />
          </Link>
        )}
        {!minimal && (
          <nav aria-label="주 메뉴" className="-mr-2 ml-auto overflow-x-auto">
            <ul className="flex text-[14px]">
              {NAV.filter((n) => n.key !== "home").map((n) => (
                <li key={n.key}>
                  <Link
                    href={n.href}
                    aria-current={active === n.key ? "page" : undefined}
                    className={cx(
                      "block border-b-[3px] px-2.5 pt-3.5 pb-[11px] whitespace-nowrap",
                      active === n.key ? "border-teal-band font-semibold text-white" : "border-transparent text-white/75 hover:text-white",
                    )}
                  >
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}

/** 작업 화면의 제목 줄: 큰 제목 + 한 줄 설명 + 오른쪽 주 행동 */
export function PageTitle({ title, sub, action }: { title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-4">
      <div>
        <h1 className="text-[26px] leading-tight font-bold tracking-tight sm:text-[30px]">{title}</h1>
        {sub && <p className="mt-1.5 text-[15px] text-ink-2">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/** 공개 페이지 공통 머리글: 상단 띠 → 배너 → 메뉴 줄 (교사 작업 화면에는 쓰지 않는다) */
export function SiteHeader({ active, band }: { active?: NavKey; band?: ReactNode }) {
  return (
    <header>
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="ClassLens 홈">
            <Logo />
          </Link>
          <div className="flex items-center gap-1 text-[13px] font-semibold text-ink-2">
            <Link href="/teacher/new" className="rounded-md px-2.5 py-1.5 hover:bg-canvas">
              새 수업 만들기
            </Link>
            <Link href="/join" className="rounded-md px-2.5 py-1.5 hover:bg-canvas">
              학생 참여
            </Link>
          </div>
        </div>
      </div>

      <div className="relative overflow-hidden bg-[#f3f5f8]">
        <BannerArt />
        <div className="relative mx-auto flex max-w-6xl items-start justify-between px-5 py-7 sm:py-10">
          <div>
            <p className="text-[30px] leading-none font-light tracking-[0.06em] text-ink sm:text-[46px]">CLASSLENS</p>
            <p className="mt-2 text-[12px] font-medium tracking-[0.14em] text-ink-2 sm:text-[15px]">SEE WHAT THEY UNDERSTAND · 수업 중 형성평가</p>
          </div>
          <Link
            href="/demo"
            className="hidden shrink-0 items-center gap-2 bg-night px-4 py-2.5 text-[13px] font-bold tracking-wide text-white hover:brightness-125 sm:inline-flex"
          >
            3분 데모 체험 <span aria-hidden>▸</span>
          </Link>
        </div>
      </div>

      <nav aria-label="주 메뉴" className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-stretch justify-between px-5">
          <ul className="-mx-1 flex overflow-x-auto">
            {NAV.map((n) => (
              <li key={n.key}>
                <Link
                  href={n.href}
                  aria-current={active === n.key ? "page" : undefined}
                  className={cx(
                    "block border-b-[3px] px-3 py-3.5 text-[15px] whitespace-nowrap sm:px-4 sm:text-[17px]",
                    active === n.key ? "border-teal font-semibold text-ink" : "border-transparent text-ink-2 hover:border-teal-band hover:text-ink",
                  )}
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/join" className="hidden items-center gap-2 bg-teal-band px-5 text-[15px] font-semibold text-teal-ink hover:brightness-105 md:flex">
            학생 참여 <span aria-hidden>▾</span>
          </Link>
        </div>
      </nav>
      {band}
    </header>
  );
}

/** 배너 오른쪽의 언덕 그림과 흰 쐐기 (직접 그린 추상 그림) */
function BannerArt() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1200 220" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="cl-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dfe8ef" />
          <stop offset="1" stopColor="#c9dbd5" />
        </linearGradient>
        <linearGradient id="cl-hill1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7fae9a" />
          <stop offset="1" stopColor="#4f7f6c" />
        </linearGradient>
        <linearGradient id="cl-hill2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9cc3a6" />
          <stop offset="1" stopColor="#6e9a7c" />
        </linearGradient>
      </defs>
      <rect x="600" y="0" width="600" height="220" fill="url(#cl-sky)" />
      <path d="M560 150 C700 90 820 120 930 80 C1030 45 1120 70 1200 55 L1200 220 L560 220 Z" fill="url(#cl-hill2)" />
      <path d="M640 220 C760 150 880 175 990 135 C1080 105 1150 120 1200 112 L1200 220 Z" fill="url(#cl-hill1)" />
      <g fill="#3d6b58" opacity="0.55">
        <circle cx="1010" cy="128" r="9" />
        <circle cx="1026" cy="124" r="11" />
        <circle cx="1100" cy="112" r="8" />
        <circle cx="880" cy="160" r="7" />
      </g>
      <path d="M0 40 C60 70 120 120 170 220 L0 220 Z" fill="#8fbdb4" opacity="0.75" />
      <path d="M0 0 L760 0 C820 60 870 120 1000 110 C880 150 800 190 760 220 L0 220 Z" fill="#f3f5f8" />
    </svg>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-night text-white/80">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-[13px] sm:flex-row sm:items-center sm:justify-between">
        <Logo light />
        <p>전북대학교 사범대학 AI·에듀테크 경진대회 출품작 (베타) · AI의 분류는 성적이 아닙니다</p>
      </div>
    </footer>
  );
}

export function SectionTitle({ title, sub, id }: { title: string; sub?: string; id?: string }) {
  return (
    <div id={id} className="scroll-mt-6">
      <h2 className="text-[26px] font-bold tracking-tight text-ink sm:text-[32px]">{title}</h2>
      {sub && <p className="mt-2 text-[16px] text-ink-2 sm:text-[17px]">{sub}</p>}
    </div>
  );
}
