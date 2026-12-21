"use client";
import Link from "next/link";
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { CATEGORY_HELP, CATEGORY_LABEL, type Category } from "@/lib/types";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "danger" | "demo" | "teal";
const variants: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-ink disabled:bg-brand/50",
  secondary: "bg-surface text-ink border border-ink/25 hover:border-ink/60 disabled:text-ink-3",
  ghost: "text-ink-2 hover:bg-canvas disabled:text-ink-3",
  danger: "bg-surface text-misconception-ink border border-misconception/40 hover:bg-misconception-soft",
  demo: "bg-night text-white hover:brightness-125",
  teal: "bg-teal text-white hover:bg-teal-ink disabled:bg-teal/50",
};

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; loading?: boolean }) {
  const sizes = { sm: "h-8 px-3 text-sm", md: "h-10 px-4 text-[15px]", lg: "h-12 px-5 text-base" };
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-sm font-semibold transition-colors disabled:cursor-not-allowed",
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  );
}

export function ButtonLink({ href, variant = "primary", size = "md", className, children }: { href: string; variant?: Variant; size?: "sm" | "md" | "lg"; className?: string; children: ReactNode }) {
  const sizes = { sm: "h-8 px-3 text-sm", md: "h-10 px-4 text-[15px]", lg: "h-12 px-5 text-base" };
  return (
    <Link href={href} className={cx("inline-flex items-center justify-center gap-2 rounded-sm font-semibold transition-colors", variants[variant], sizes[size], className)}>
      {children}
    </Link>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx("animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={cx("rounded-sm border border-line bg-surface", className)}>
      {children}
    </div>
  );
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-2 font-bold tracking-tight", light ? "text-white" : "text-ink", className)}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="3" fill={light ? "#3d7c77" : "#1d3f66"} />
        <circle cx="14" cy="14" r="7" fill="none" stroke="white" strokeWidth="2.6" />
        <path d="M19.2 19.2 25 25" stroke="white" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M10.5 14.5l2.3 2.3 4.2-4.6" fill="none" stroke="#85bbb6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>ClassLens</span>
    </span>
  );
}

// ---------- 이해 상태 범주 ----------

export const CAT_STYLE: Record<Category, { bg: string; soft: string; ink: string; bar: string }> = {
  understood: { bg: "bg-understood", soft: "bg-understood-soft", ink: "text-understood-ink", bar: "#178a68" },
  partial: { bg: "bg-partial", soft: "bg-partial-soft", ink: "text-partial-ink", bar: "#c98a00" },
  misconception: { bg: "bg-misconception", soft: "bg-misconception-soft", ink: "text-misconception-ink", bar: "#d94f6a" },
  insufficient: { bg: "bg-insufficient", soft: "bg-insufficient-soft", ink: "text-insufficient-ink", bar: "#6a7fd0" },
};

export function CategoryIcon({ category, className = "size-3.5" }: { category: Category; className?: string }) {
  const common = { className, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (category) {
    case "understood":
      return (
        <svg {...common}>
          <path d="M3.5 8.5l3 3 6-7" />
        </svg>
      );
    case "partial":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="5.5" />
          <path d="M8 2.5v11" />
          <path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "misconception":
      return (
        <svg {...common}>
          <path d="M8 2.5l6 10.5H2z" />
          <path d="M8 7v2.5M8 11.5v.01" />
        </svg>
      );
    case "insufficient":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="5.5" />
          <path d="M6.3 6.4a1.8 1.8 0 1 1 2.4 1.7c-.5.2-.7.6-.7 1.1M8 11.3v.01" />
        </svg>
      );
  }
}

export function CategoryBadge({ category, size = "md", teacher }: { category: Category; size?: "sm" | "md"; teacher?: boolean }) {
  const s = CAT_STYLE[category];
  return (
    <span
      title={CATEGORY_HELP[category]}
      className={cx(
        "inline-flex shrink-0 items-center gap-1 rounded-sm font-semibold whitespace-nowrap",
        s.soft,
        s.ink,
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-[13px]",
      )}
    >
      <CategoryIcon category={category} />
      {CATEGORY_LABEL[category]}
      {teacher && <span className="ml-0.5 rounded bg-white/70 px-1 text-[10px] font-bold">교사</span>}
    </span>
  );
}

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-semibold", className ?? "bg-canvas text-ink-2")}>{children}</span>;
}

export function Notice({ tone = "info", title, children, className }: { tone?: "info" | "warn" | "error" | "demo" | "success"; title?: ReactNode; children?: ReactNode; className?: string }) {
  const tones = {
    info: "border-brand bg-brand-soft text-brand-ink",
    warn: "border-partial bg-partial-soft text-partial-ink",
    error: "border-misconception bg-misconception-soft text-misconception-ink",
    demo: "border-demo bg-demo-soft text-ink",
    success: "border-understood bg-understood-soft text-understood-ink",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("border-l-4 px-4 py-3 text-sm leading-relaxed", tones[tone], className)}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? "mt-0.5" : ""}>{children}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cx("m-auto w-[calc(100%-2rem)] rounded-2xl bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/40", wide ? "max-w-3xl" : "max-w-lg")}
    >
      {open && (
        <div className="p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 className="text-lg font-bold">{title}</h2>
            <button onClick={onClose} className="rounded-md p-1 text-ink-3 hover:bg-canvas" aria-label="닫기">
              <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[13px] text-ink-3">{hint}</p>}
    </div>
  );
}

export const inputCls =
  "w-full rounded-sm border border-line-2 bg-surface px-3 py-2.5 text-[15px] text-ink placeholder:text-ink-3/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";

/** 근거 인용 부분을 강조 표시 */
export function Highlighted({ text, quotes }: { text: string; quotes: string[] }) {
  const ranges: [number, number][] = [];
  const lower = text.toLowerCase();
  for (const q of quotes) {
    const t = q.trim().toLowerCase();
    if (t.length < 2) continue;
    const i = lower.indexOf(t);
    if (i >= 0) ranges.push([i, i + t.length]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  }
  const parts: ReactNode[] = [];
  let pos = 0;
  merged.forEach(([s, e], i) => {
    if (s > pos) parts.push(text.slice(pos, s));
    parts.push(
      <mark key={i} className="evidence">
        {text.slice(s, e)}
      </mark>,
    );
    pos = e;
  });
  if (pos < text.length) parts.push(text.slice(pos));
  return <span className="whitespace-pre-line-safe">{parts}</span>;
}
