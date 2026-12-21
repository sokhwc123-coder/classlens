import Link from "next/link";
import { JoinBand } from "@/components/site/JoinBand";
import { SectionTitle, SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { LevelTiles, TopicTiles } from "@/components/site/Tiles";
import { TEMPLATES, type TemplateTopic } from "@/lib/templates";

const LOOP = [
  { n: "1", t: "질문하기", d: "학습 목표와 평가 기준을 정하고 '자신의 말로 설명하기' 질문을 보냅니다." },
  { n: "2", t: "증거 모으기", d: "학생은 QR이나 6자리 코드로 접속해 한국어·영어 어느 쪽으로든 답합니다." },
  { n: "3", t: "진단하기", d: "AI가 평가 기준에 따라 답변을 분류하고, 원문 근거와 반복되는 오개념을 정리합니다." },
  { n: "4", t: "수업 조정", d: "패턴별로 바로 쓸 수 있는 교수 활동(타임라인, 대비 예문, 개념 확인 질문)을 고릅니다." },
  { n: "5", t: "재평가", d: "같은 목표를 새로운 맥락에서 다시 묻습니다." },
  { n: "6", t: "변화 확인", d: "같은 학생의 1차 → 재평가 변화와 아직 남은 오개념을 확인합니다." },
];

const PRINCIPLES = [
  { t: "판단은 교사가", d: "AI 분류마다 근거와 원문이 함께 보이고, 교사가 한 번의 클릭으로 수정할 수 있습니다." },
  { t: "증거 없이 단정하지 않기", d: "원문에서 인용할 수 없는 오개념 판단은 자동으로 '판단 보류'로 낮춥니다." },
  { t: "점수·서열 없음", d: "학생 화면에는 점수, 순위, 다른 학생의 답변이 나타나지 않습니다." },
  { t: "개인정보 최소화", d: "학생은 회원가입 없이 별명으로 참여합니다. AI에는 이름 없이 답변만 전달됩니다." },
];

const FEATURES = [
  {
    href: "/demo",
    tag: "가상 데이터",
    title: "3분 데모: 고1 영어 수업, 가상 학생 30명",
    body: "질문 보내기부터 오개념 진단, 수업 조정, 재평가, 변화 확인까지 직접 눌러 보세요. 회원가입이 필요 없습니다.",
    art: "bg-[linear-gradient(120deg,#8a7fd0,#c06f7b)]",
    cta: "데모 시작",
  },
  {
    href: "/about#blind",
    tag: "새 기능",
    title: "블라인드 검토: 내가 먼저, AI는 나중에",
    body: "AI 결과를 가린 채 교사가 먼저 판단하고, 그다음 AI와 다른 답변만 비교합니다. AI 판단에 끌려가는 '앵커링'을 막습니다.",
    art: "bg-[linear-gradient(120deg,#3d7c77,#7fb3c7)]",
    cta: "어떻게 작동하나요",
  },
  {
    href: "/about#personal",
    tag: "새 기능",
    title: "학생별 재평가: 1차 결과에 맞춘 한 줄",
    body: "같은 재평가 질문에, 오해가 보였던 학생에게는 생각할 거리를, 이미 이해한 학생에게는 도전 과제를 덧붙입니다. 평가 기준은 같아서 변화 비교는 그대로입니다.",
    art: "bg-[linear-gradient(120deg,#c9a447,#c4727a)]",
    cta: "어떻게 나뉘나요",
  },
];

export default function Home() {
  const counts: Partial<Record<TemplateTopic, number>> = {};
  for (const t of TEMPLATES) counts[t.topic] = (counts[t.topic] ?? 0) + 1;

  return (
    <div className="flex flex-1 flex-col bg-white">
      <SiteHeader active="home" band={<JoinBand />} />

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-5 pt-10 pb-4 sm:pt-14">
          <p className="text-[15px] font-semibold text-teal">AI가 과제를 대신 써 주는 시대, 수업 안에서 &lsquo;자기 말&rsquo;로 확인하세요</p>
          <h1 className="mt-2 text-[30px] leading-[1.25] font-extrabold tracking-tight sm:text-[40px]">
            &ldquo;이해했나요?&rdquo; 대신, 무엇을 이해했는지 확인하세요.
          </h1>
          <p className="mt-3 max-w-3xl text-[17px] leading-relaxed text-ink-2">
            학생 30명의 서술형 답변을 몇 분 안에 정리해 <b className="text-ink">누가 무엇을 오해하고 있는지</b> 원문 근거와 함께 보여 주고, 그 결과를{" "}
            <b className="text-ink">다음 설명과 재평가</b>로 이어 줍니다. 판단은 언제나 교사가 합니다.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-10">
          <SectionTitle title="여기서 시작: 난이도를 고르세요" sub={`고1 영어 수업에서 바로 쓸 수 있는 '설명하기' 질문 ${TEMPLATES.length}개를 난이도별로 모았어요.`} />
          <div className="mt-6">
            <LevelTiles />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-10">
          <SectionTitle title="이번에 새로 나온 것" sub="ClassLens를 처음 쓴다면 데모부터 눌러 보세요." />
          <ul className="mt-6 grid gap-5 md:grid-cols-3">
            {FEATURES.map((f) => (
              <li key={f.title}>
                <Link href={f.href} className="group flex h-full flex-col border border-line bg-white transition hover:shadow-md">
                  <div className={`flex aspect-[16/7] items-end p-4 ${f.art}`}>
                    <span className="bg-white/90 px-2 py-0.5 text-[12px] font-bold tracking-wide text-ink">{f.tag}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[18px] leading-snug font-bold group-hover:underline">{f.title}</p>
                    <p className="mt-2 flex-1 text-[15px] leading-relaxed text-ink-2">{f.body}</p>
                    <p className="mt-4 text-[15px] font-semibold text-teal">{f.cta} →</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-10">
          <SectionTitle title="주제별로 찾아보기" sub="의미 차이를 '자기 말로 설명하기'로 확인하는 영어 문법 질문들입니다." />
          <div className="mt-6">
            <TopicTiles counts={counts} />
          </div>
        </section>

        <section className="mt-6 border-y border-line bg-canvas">
          <div className="mx-auto max-w-6xl px-5 py-14">
            <SectionTitle title="한 차시 안에서 닫히는 형성평가 순환" sub="평가 결과를 보여 주는 데서 끝나지 않고, 교사의 다음 결정과 그 결과까지 연결합니다." />
            <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {LOOP.map((s) => (
                <li key={s.n} className="border border-line bg-white p-5">
                  <span className="inline-flex size-8 items-center justify-center bg-teal text-sm font-bold text-white">{s.n}</span>
                  <p className="mt-3 text-[17px] font-bold">{s.t}</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-14">
          <SectionTitle title="AI는 교사를 대신하지 않습니다" />
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {PRINCIPLES.map((p) => (
              <div key={p.t} className="border-l-4 border-teal bg-canvas p-5">
                <p className="font-bold">{p.t}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{p.d}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 text-sm leading-relaxed text-ink-3">
            한계: AI의 분류는 짧은 답변에 근거한 &lsquo;이해의 증거&rsquo; 정리이며 성적이나 학생부 기록에 쓰기 위한 평가가 아닙니다. 실제 학교에서 학생 답변을 외부
            AI로 분석하려면 학교의 개인정보 처리 절차를 먼저 확인해야 합니다. 자세한 내용은{" "}
            <Link href="/about" className="font-semibold text-teal underline-offset-2 hover:underline">
              작동 방식과 한계
            </Link>
            를 참고하세요.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
