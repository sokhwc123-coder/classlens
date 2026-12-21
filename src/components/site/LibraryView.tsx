"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LEVELS, TEMPLATES, TOPICS, type TemplateLevel, type TemplateTopic } from "@/lib/templates";
import { cx } from "@/lib/cx";
import { LEVEL_GRADIENT, TopicArt } from "./Tiles";

export function LibraryView() {
  const router = useRouter();
  const search = useSearchParams();
  const level = LEVELS.find((l) => l.id === search.get("level"))?.id ?? null;
  const topic = TOPICS.find((t) => t.id === search.get("topic"))?.id ?? null;

  const setQuery = (next: { level?: TemplateLevel | null; topic?: TemplateTopic | null }) => {
    const l = next.level !== undefined ? next.level : level;
    const t = next.topic !== undefined ? next.topic : topic;
    const q = new URLSearchParams();
    if (l) q.set("level", l);
    if (t) q.set("topic", t);
    const s = q.toString();
    router.replace(s ? `/library?${s}` : "/library");
  };

  const list = TEMPLATES.filter((t) => (!level || t.level === level) && (!topic || t.topic === topic));
  const levelLabel = (id: TemplateLevel) => LEVELS.find((l) => l.id === id)!;
  const topicLabel = (id: TemplateTopic) => TOPICS.find((t) => t.id === id)!.label;

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-line pb-5">
        <FilterRow label="난이도" items={LEVELS.map((l) => ({ id: l.id, label: `${l.label} · ${l.sub}` }))} value={level} onChange={(v) => setQuery({ level: v as TemplateLevel | null })} />
        <FilterRow label="주제" items={TOPICS.map((t) => ({ id: t.id, label: t.label }))} value={topic} onChange={(v) => setQuery({ topic: v as TemplateTopic | null })} />
      </div>
      <p className="mt-5 text-[15px] text-ink-2" aria-live="polite">
        질문 {list.length}개{(level || topic) && " · 조건에 맞는 질문만 보고 있습니다"}
      </p>
      {list.length === 0 ? (
        <div className="mt-6 border border-dashed border-line-2 p-8 text-center text-ink-2">
          아직 이 조건의 질문이 없습니다.{" "}
          <button className="font-semibold text-teal hover:underline" onClick={() => setQuery({ level: null, topic: null })}>
            전체 보기
          </button>{" "}
          또는{" "}
          <Link href="/teacher/new" className="font-semibold text-teal hover:underline">
            직접 질문 만들기
          </Link>
        </div>
      ) : (
        <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((t) => {
            const lv = levelLabel(t.level);
            return (
              <li key={t.id} className="flex flex-col border border-line bg-white">
                <div className={cx("relative flex aspect-[16/6] items-end justify-between overflow-hidden p-3 text-white", LEVEL_GRADIENT[t.level])}>
                  <TopicArt topic={t.topic} className="absolute -top-4 right-0 h-[130%] opacity-90" />
                  <span className="relative bg-white/90 px-2 py-0.5 text-[12px] font-bold text-ink">
                    {lv.label} · {t.gradeLabel}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-[13px] font-bold tracking-wide text-teal">{topicLabel(t.topic)}</p>
                  <h3 className="mt-1 text-[18px] leading-snug font-bold">{t.title}</h3>
                  <div className="mt-3 rounded bg-canvas px-3 py-2">
                    <p className="line-clamp-4 text-[14px] leading-relaxed whitespace-pre-line text-ink-2">{t.prompt}</p>
                  </div>
                  <p className="mt-3 text-[13px] text-ink-3">
                    평가 기준 {t.criteria.length}개 · 예상 오개념 {t.expectedMisconceptions.length}개 · 재평가 문항 포함
                  </p>
                  <Link
                    href={`/teacher/new?template=${t.id}`}
                    className="mt-4 inline-flex h-10 items-center justify-center bg-teal px-4 text-[15px] font-semibold text-white hover:brightness-110"
                  >
                    이 질문으로 수업 만들기 →
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function FilterRow({ label, items, value, onChange }: { label: string; items: { id: string; label: string }[]; value: string | null; onChange: (v: string | null) => void }) {
  const chip = (active: boolean) =>
    cx("border px-3.5 py-1.5 text-[14px] font-semibold", active ? "border-teal bg-teal text-white" : "border-line-2 bg-white text-ink-2 hover:border-teal");
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`${label} 고르기`}>
      <span className="w-10 shrink-0 text-[14px] font-bold text-ink">{label}</span>
      <button className={chip(value === null)} aria-pressed={value === null} onClick={() => onChange(null)}>
        전체
      </button>
      {items.map((i) => (
        <button key={i.id} className={chip(value === i.id)} aria-pressed={value === i.id} onClick={() => onChange(value === i.id ? null : i.id)}>
          {i.label}
        </button>
      ))}
    </div>
  );
}
