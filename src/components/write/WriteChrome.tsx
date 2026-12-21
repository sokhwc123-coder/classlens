import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export type WriteNavKey = "intro" | "new" | "teacher" | "demo";

const NAV: { key: WriteNavKey; href: string; label: string }[] = [
  { key: "intro", href: "/write", label: "소개" },
  { key: "new", href: "/write/new", label: "새 쓰기 평가" },
  { key: "teacher", href: "/write/teacher", label: "내 평가" },
  { key: "demo", href: "/write/demo", label: "체험" },
];

/** 쓰기 발자국 표시: 짧은 밑줄(글줄) 위로 이어지는 발자국 두 개 */
export function WriteLogo({ light, className }: { light?: boolean; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2", light ? "text-white" : "text-ink", className)}>
      <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="3" fill={light ? "#3d7c77" : "#1d3f66"} />
        <path d="M6 25h20" stroke="white" strokeWidth="2.2" strokeLinecap="round" opacity=".55" />
        <ellipse cx="11" cy="17.5" rx="2.6" ry="3.6" fill="white" transform="rotate(-14 11 17.5)" />
        <ellipse cx="20.5" cy="10.5" rx="2.6" ry="3.6" fill="#85bbb6" transform="rotate(-14 20.5 10.5)" />
      </svg>
      <span className="flex items-baseline gap-1.5 leading-none">
        <span className="text-[16px] font-bold tracking-tight">쓰기 발자국</span>
        <span className={cx("text-[11px] font-semibold tracking-[0.08em]", light ? "text-white/60" : "text-ink-3")}>WriteTrail</span>
      </span>
    </span>
  );
}

/**
 * 쓰기 발자국 화면 공통 상단 막대.
 * minimal: 학생 화면처럼 메뉴 없이 로고와 오른쪽 내용(right)만 보인다.
 */
export function WriteChrome({ active, minimal, right }: { active?: WriteNavKey; minimal?: boolean; right?: ReactNode }) {
  return (
    <div className="bg-night text-white">
      <div className="mx-auto flex h-12 max-w-7xl items-center gap-3 px-4 sm:px-6">
        {minimal ? (
          <WriteLogo light />
        ) : (
          <Link href="/write" aria-label="쓰기 발자국 소개" className="shrink-0">
            <WriteLogo light />
          </Link>
        )}
        {!minimal && (
          <nav aria-label="쓰기 발자국 메뉴" className="-mr-2 ml-auto min-w-0 overflow-x-auto">
            <ul className="flex text-[14px]">
              {NAV.map((n) => (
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
        {right && <div className="ml-auto flex min-w-0 items-center gap-3 text-[13px]">{right}</div>}
      </div>
    </div>
  );
}

export function WriteFooter() {
  return (
    <footer className="mt-auto bg-night text-white/80">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-[13px] sm:flex-row sm:items-center sm:justify-between">
        <WriteLogo light />
        <p>전북대학교 사범대학 AI·에듀테크 경진대회 출품작 (베타) · 판정·점수 없이 과정만 보여 줍니다</p>
      </div>
    </footer>
  );
}
