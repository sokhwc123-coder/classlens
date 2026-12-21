import Link from "next/link";
import { LEVELS, TOPICS, type TemplateLevel, type TemplateTopic } from "@/lib/templates";
import { cx } from "@/lib/cx";

export const LEVEL_GRADIENT: Record<TemplateLevel, string> = {
  basic: "bg-[linear-gradient(120deg,#6f8eea,#7fb3c7)]",
  intermediate: "bg-[linear-gradient(120deg,#c06f7b,#8a7fd0)]",
  advanced: "bg-[linear-gradient(120deg,#c9a447,#c4727a)]",
};

/** '여기서 시작: 난이도를 고르세요' 큰 색 타일 (모두 고1 수준) */
export function LevelTiles({ hrefFor = (l) => `/library?level=${l}` }: { hrefFor?: (l: TemplateLevel) => string }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
      {LEVELS.map((l) => (
        <li key={l.id}>
          <Link
            href={hrefFor(l.id)}
            className={cx(
              "flex aspect-[2.2/1] flex-col items-center justify-center text-white transition hover:brightness-110 focus-visible:brightness-110 sm:aspect-square",
              LEVEL_GRADIENT[l.id],
            )}
          >
            <span className="text-[40px] leading-none font-black tracking-tight [text-shadow:0_1px_8px_rgb(0_0_0/0.18)] sm:text-[52px]">{l.label}</span>
            <span className="mt-2 text-[15px] font-semibold opacity-95 sm:text-[17px]">{l.sub}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** '주제별로 찾아보기' 그림 타일 */
export function TopicTiles({ counts }: { counts?: Partial<Record<TemplateTopic, number>> }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
      {TOPICS.map((t) => (
        <li key={t.id}>
          <Link href={`/library?topic=${t.id}`} className="group relative block aspect-square overflow-hidden bg-teal text-white">
            <TopicArt topic={t.id} className="absolute inset-x-[12%] top-[2%] h-[56%] w-[76%] sm:inset-x-[8%] sm:top-[3%] sm:h-[70%] sm:w-[84%] transition-transform duration-300 group-hover:scale-[1.04]" />
            <span className="absolute inset-x-0 bottom-0 px-2 pb-3 text-center sm:pb-5">
              <span className="block text-[11px] font-bold tracking-[0.18em] opacity-80 sm:text-[13px]">{t.en}</span>
              <span className="block text-[24px] leading-tight font-black tracking-tight sm:text-[34px]">{t.label}</span>
              {counts?.[t.id] != null && <span className="mt-0.5 block text-[12px] font-semibold opacity-85">질문 {counts[t.id]}개</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const P = { blue: "#7d93ee", lav: "#c4a6f2", pink: "#f0bcd3", sky: "#a7d0de", gold: "#efc552", ink: "#2b3bd6", paper: "#ffffff" };

/** 주제 그림: 단순한 도형 콜라주 (ClassLens 자체 그림) */
export function TopicArt({ topic, className }: { topic: TemplateTopic; className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden>
      {topic === "tense" && (
        <g>
          <rect x="22" y="40" width="70" height="56" fill={P.pink} />
          <rect x="120" y="24" width="34" height="34" fill={P.lav} />
          <circle cx="100" cy="78" r="44" fill={P.paper} />
          <circle cx="100" cy="78" r="44" fill="none" stroke={P.blue} strokeWidth="7" />
          <path d="M100 78 V50 M100 78 L120 90" stroke={P.ink} strokeWidth="6" strokeLinecap="round" />
          <path d="M28 138 H172" stroke={P.gold} strokeWidth="6" strokeLinecap="round" />
          <path d="M160 128 L174 138 L160 148" fill="none" stroke={P.gold} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="62" cy="138" r="7" fill={P.sky} />
          <circle cx="112" cy="138" r="7" fill={P.paper} />
        </g>
      )}
      {topic === "modal" && (
        <g>
          <rect x="112" y="30" width="62" height="70" fill={P.sky} />
          <rect x="30" y="22" width="30" height="30" fill={P.gold} />
          <circle cx="82" cy="78" r="44" fill="#e8576f" />
          <rect x="56" y="70" width="52" height="16" rx="3" fill={P.paper} />
          <path d="M118 104 h50 a8 8 0 0 1 8 8 v22 a8 8 0 0 1 -8 8 h-30 l-12 12 v-12 h-8 a8 8 0 0 1 -8 -8 v-22 a8 8 0 0 1 8 -8z" fill={P.lav} />
          <path d="M132 124 l8 8 16 -16" fill="none" stroke={P.ink} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {topic === "voice" && (
        <g>
          <rect x="26" y="34" width="60" height="60" fill={P.pink} />
          <rect x="114" y="34" width="60" height="60" fill={P.blue} />
          <rect x="44" y="52" width="24" height="24" fill={P.paper} />
          <circle cx="144" cy="64" r="13" fill={P.paper} />
          <path d="M60 112 C90 96 112 96 140 112" fill="none" stroke={P.gold} strokeWidth="6" strokeLinecap="round" />
          <path d="M132 104 L142 113 L130 120" fill="none" stroke={P.gold} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M140 136 C110 152 88 152 60 136" fill="none" stroke={P.sky} strokeWidth="6" strokeLinecap="round" />
          <path d="M68 128 L58 137 L70 144" fill="none" stroke={P.sky} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {topic === "relative" && (
        <g>
          <rect x="128" y="20" width="44" height="44" fill={P.gold} />
          <rect x="24" y="46" width="70" height="44" rx="10" fill={P.paper} />
          <rect x="106" y="80" width="70" height="44" rx="10" fill={P.lav} />
          <path d="M80 68 C100 68 100 102 120 102" fill="none" stroke={P.ink} strokeWidth="6" strokeLinecap="round" />
          <circle cx="80" cy="68" r="6" fill={P.ink} />
          <circle cx="120" cy="102" r="6" fill={P.ink} />
          <path d="M38 62 h40 M38 74 h28" stroke={P.blue} strokeWidth="5" strokeLinecap="round" />
          <path d="M120 96 h40 M120 108 h26" stroke={P.paper} strokeWidth="5" strokeLinecap="round" />
          <rect x="30" y="112" width="34" height="34" fill={P.pink} />
        </g>
      )}
      {topic === "verbal" && (
        <g>
          <rect x="20" y="26" width="58" height="58" fill={P.sky} />
          <rect x="30" y="90" width="66" height="46" fill={P.paper} transform="rotate(-6 63 113)" />
          <rect x="108" y="56" width="66" height="46" fill={P.pink} transform="rotate(5 141 79)" />
          <text x="63" y="121" textAnchor="middle" fontSize="24" fontWeight="900" fill={P.ink} fontFamily="sans-serif" transform="rotate(-6 63 113)">
            to
          </text>
          <text x="141" y="87" textAnchor="middle" fontSize="22" fontWeight="900" fill={P.ink} fontFamily="sans-serif" transform="rotate(5 141 79)">
            -ing
          </text>
          <rect x="140" y="18" width="26" height="26" fill={P.lav} />
        </g>
      )}
      {topic === "conditional" && (
        <g>
          <rect x="24" y="24" width="46" height="46" fill={P.lav} />
          <path d="M100 150 V104 M100 104 C100 80 70 76 56 60 M100 104 C100 80 130 76 144 60" fill="none" stroke={P.paper} strokeWidth="8" strokeLinecap="round" />
          <circle cx="54" cy="56" r="16" fill={P.gold} />
          <circle cx="146" cy="56" r="16" fill={P.sky} />
          <rect x="126" y="100" width="46" height="40" rx="8" fill={P.pink} />
          <text x="149" y="129" textAnchor="middle" fontSize="26" fontWeight="900" fill={P.ink} fontFamily="sans-serif">
            ?
          </text>
          <text x="54" y="64" textAnchor="middle" fontSize="20" fontWeight="900" fill={P.ink} fontFamily="sans-serif">
            if
          </text>
        </g>
      )}
    </svg>
  );
}
