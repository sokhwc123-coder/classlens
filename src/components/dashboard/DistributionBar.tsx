"use client";
import { CATEGORIES, CATEGORY_HELP, CATEGORY_LABEL, type Category } from "@/lib/types";
import { CAT_STYLE, CategoryIcon, cx } from "../ui";

/**
 * 이해 상태 분포 (가로 누적 막대). 색만으로 구분하지 않도록 아래에 아이콘·라벨·숫자를 직접 표기한다.
 * 막대 사이에는 2px 간격, 마우스를 올리면 설명이 나온다.
 */
export function DistributionBar({
  counts,
  total,
  onSelect,
  selected,
  compact,
  label,
}: {
  counts: Record<Category, number>;
  total: number;
  onSelect?: (c: Category) => void;
  selected?: Category | null;
  compact?: boolean;
  label?: string;
}) {
  const sum = CATEGORIES.reduce((a, c) => a + counts[c], 0) || 1;
  return (
    <div>
      {label && <p className="mb-1.5 text-[13px] font-semibold text-ink-3">{label}</p>}
      <div className={cx("flex w-full gap-[2px] overflow-hidden rounded-md", compact ? "h-3" : "h-5")} role="img" aria-label={CATEGORIES.map((c) => `${CATEGORY_LABEL[c]} ${counts[c]}명`).join(", ")}>
        {CATEGORIES.filter((c) => counts[c] > 0).map((c) => (
          <div key={c} title={`${CATEGORY_LABEL[c]} ${counts[c]}명 (${Math.round((counts[c] / sum) * 100)}%) — ${CATEGORY_HELP[c]}`} style={{ width: `${(counts[c] / sum) * 100}%`, background: CAT_STYLE[c].bar }} className="first:rounded-l-md last:rounded-r-md" />
        ))}
      </div>
      {!compact && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CATEGORIES.map((c) => {
            const Comp = onSelect ? "button" : "div";
            return (
              <Comp
                key={c}
                {...(onSelect ? { onClick: () => onSelect(c), "aria-pressed": selected === c } : {})}
                className={cx(
                  "rounded-lg border p-3 text-left transition-colors",
                  selected === c ? "border-ink/40 bg-canvas" : "border-line",
                  onSelect && "hover:bg-canvas",
                )}
              >
                <span className={cx("flex items-center gap-1.5 text-[13px] font-semibold", CAT_STYLE[c].ink)}>
                  <span className={cx("inline-flex size-5 items-center justify-center rounded-full text-white", CAT_STYLE[c].bg)}>
                    <CategoryIcon category={c} className="size-3" />
                  </span>
                  {CATEGORY_LABEL[c]}
                </span>
                <span className="mt-1 block text-2xl font-extrabold tabular-nums text-ink">
                  {counts[c]}
                  <span className="ml-1 text-sm font-semibold text-ink-3">명 · {Math.round((counts[c] / sum) * 100)}%</span>
                </span>
              </Comp>
            );
          })}
        </div>
      )}
      {total > sum && !compact && <p className="mt-2 text-[12px] text-ink-3">분석되지 않은 답변 {total - sum}개</p>}
    </div>
  );
}
