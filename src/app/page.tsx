import Link from "next/link";
import { ButtonLink, Logo } from "@/components/ui";
import { JoinBox } from "@/components/JoinBox";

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

export default function Home() {
  return (
    <main className="flex-1">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-1 text-sm font-semibold">
          <Link href="/teacher" className="rounded-lg px-3 py-2 text-ink-2 hover:bg-white">
            내 수업
          </Link>
          <Link href="/join" className="rounded-lg px-3 py-2 text-ink-2 hover:bg-white">
            학생 참여
          </Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 pt-8 pb-16 lg:grid-cols-[1.25fr_1fr] lg:pt-16">
        <div>
          <p className="text-sm font-semibold tracking-wide text-brand">수업 중 형성평가 · 교사를 위한 AI</p>
          <h1 className="mt-3 text-[34px] leading-[1.2] font-extrabold tracking-tight sm:text-[44px]">
            &ldquo;이해했나요?&rdquo; 대신,
            <br />
            무엇을 이해했는지 확인하세요.
          </h1>
          <p className="mt-2 text-lg font-medium text-ink-3">Don&apos;t assume they understand. See what they understand.</p>
          <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-ink-2">
            ClassLens는 학생 30명의 서술형 답변을 몇 분 안에 정리해, <b className="text-ink">누가 무엇을 오해하고 있는지</b> 원문 근거와 함께 보여줍니다. 그리고
            그 결과를 <b className="text-ink">다음 설명과 재평가</b>로 이어서, 수업을 조정한 뒤 실제로 무엇이 달라졌는지 확인하게 돕습니다.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/demo" size="lg" variant="demo">
              3분 데모 체험하기
            </ButtonLink>
            <ButtonLink href="/teacher/new" size="lg" variant="secondary">
              새 수업 만들기
            </ButtonLink>
          </div>
          <p className="mt-3 text-[13px] text-ink-3">데모는 가상 학생 30명의 응답으로 전체 흐름을 보여줍니다. 회원가입이 필요 없습니다.</p>
        </div>
        <JoinBox />
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <h2 className="text-2xl font-bold tracking-tight">한 차시 안에서 닫히는 형성평가 순환</h2>
          <p className="mt-2 text-ink-2">평가 결과를 보여주는 데서 끝나지 않고, 교사의 다음 결정과 그 결과까지 연결합니다.</p>
          <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {LOOP.map((s) => (
              <li key={s.n} className="rounded-xl border border-line bg-canvas/60 p-5">
                <span className="inline-flex size-7 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{s.n}</span>
                <p className="mt-3 font-bold">{s.t}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14">
        <h2 className="text-2xl font-bold tracking-tight">AI는 교사를 대신하지 않습니다</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {PRINCIPLES.map((p) => (
            <div key={p.t} className="rounded-xl border border-line bg-white p-5">
              <p className="font-bold">{p.t}</p>
              <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{p.d}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-sm leading-relaxed text-ink-3">
          한계: AI의 분류는 짧은 답변에 근거한 &lsquo;이해의 증거&rsquo; 정리이며 성적이나 학생부 기록에 쓰기 위한 평가가 아닙니다. 실제 학교에서 학생 답변을 외부
          AI로 분석하려면 학교의 개인정보 처리 절차를 먼저 확인해야 합니다. 자세한 내용은{" "}
          <Link href="/about" className="font-semibold text-brand underline-offset-2 hover:underline">
            작동 방식과 한계
          </Link>
          를 참고하세요.
        </p>
      </section>

      <footer className="border-t border-line py-8 text-center text-[13px] text-ink-3">ClassLens · 전북대학교 사범대학 AI 에듀테크 경진대회 출품작 (베타)</footer>
    </main>
  );
}
