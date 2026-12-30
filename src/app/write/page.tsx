import Link from "next/link";
import { WriteChrome, WriteFooter } from "@/components/write/WriteChrome";
import { MODE_HELP, MODE_LABEL, NEVER_MODE_LABEL, NOT_A_DETECTOR, L2_NOTE } from "@/lib/write/policy";

export const metadata = {
  title: "쓰기 발자국 (WriteTrail) · AI를 의심하는 대신, 과정을 보이게",
  description:
    "수업 시간 안에 학교 기기로 치르는 영어 쓰기 수행평가. 학생은 AI 없이 쓰고, 쓰고 고친 과정이 기록됩니다. AI는 제출 뒤 교사의 피드백 준비를 돕습니다.",
};

const STEPS = [
  {
    n: "1",
    t: "규칙 정하기",
    d: "교사가 과제와 루브릭을 고릅니다. 기본은 'AI 없이 쓰기', 붙여넣기는 막힘입니다.",
  },
  {
    n: "2",
    t: "수업 중 쓰기",
    d: "학생은 학교 기기에서 코드로 참여해 기록 안내에 동의하고, 구상 → 초안 → 고쳐쓰기 → 점검 순서로 혼자 씁니다.",
  },
  {
    n: "3",
    t: "과정 보기",
    d: "교사는 글이 자라난 과정을 재생하고, '확인할 지점'이 있는 학생부터 근거와 함께 봅니다.",
  },
  {
    n: "4",
    t: "확인 · 채점 · 피드백",
    d: "학생 문장을 인용한 질문으로 1~2분 대화하고, 채점은 교사가 합니다. AI가 만든 피드백 초안은 교사가 고쳐서 보냅니다.",
  },
];

const IDEAS = [
  {
    t: "기본은 AI 없이 쓰기",
    d: `수행평가는 학생 혼자 씁니다. 붙여넣기는 막히고 맞춤법 자동 고침도 꺼져 있습니다. 연습 쓰기라면 교사가 '사전처럼 단어 찾기만'이나 단계별 도움(${MODE_LABEL.ask}·${MODE_LABEL.locate}·${MODE_LABEL.words})을 켤 수 있지만, '${NEVER_MODE_LABEL}'는 어떤 설정에도 없습니다.`,
  },
  {
    t: "과정 기록과 재생",
    d: "몇 초마다 글을 저장하고 붙여넣기 시도·화면 이탈을 사건으로 남깁니다. 교사는 타임랩스와 단어 수 그래프로 글이 자란 과정을 봅니다.",
  },
  {
    t: "판정 대신 '확인할 지점'",
    d: "AI를 썼을 확률을 매기지 않습니다. 대화로 확인할 곳을 근거와 함께 보여 주고, 학생 문장을 인용한 구술 질문 3개를 제안합니다. 표시가 없는 학생은 빨리 넘어갈 수 있습니다.",
  },
  {
    t: "AI는 제출 뒤, 교사 쪽에서",
    d: "제출한 글마다 '다시 볼 곳(원문 인용·유형·한국어 힌트)'과 잘한 점의 초안을 만듭니다. 고친 문장은 주지 않습니다. 교사가 빼고 고쳐서 보낸 것만 학생이 봅니다.",
  },
  {
    t: "학생을 지키는 기록, 다음 수업으로",
    d: "쓰고 고친 기록은 '내가 썼다'는 근거가 됩니다. 학급에서 많이 나온 문제 유형은 다음 수업의 지도 포인트로 돌려줍니다.",
  },
];

const NOTS = [
  {
    t: "판정하지 않습니다",
    d: "'AI 의심도 %' 같은 숫자가 없습니다. 표시는 확인할 지점일 뿐입니다.",
  },
  {
    t: "점수를 매기지 않습니다",
    d: "루브릭 채점은 교사만 합니다. 학생 화면에는 점수가 나타나지 않습니다.",
  },
  {
    t: "세특을 쓰지 않습니다",
    d: "학생부 문장은 만들지 않습니다. 기재요령의 AI 관련 기준을 따릅니다.",
  },
  {
    t: "카메라를 켜지 않습니다",
    d: "카메라·마이크, 다른 앱·사이트, 키 하나하나의 입력은 기록하지 않습니다.",
  },
];

export default function WriteLanding() {
  return (
    <div className="flex flex-1 flex-col bg-white">
      <WriteChrome active="intro" />

      <main className="flex-1">
        <section className="border-b border-line bg-canvas">
          <div className="mx-auto max-w-6xl px-5 pt-10 pb-10 sm:pt-14 sm:pb-14">
            <p className="text-[15px] font-semibold text-teal">고1 영어 쓰기 수행평가를 위한 과정 기록 도구</p>
            <h1 className="mt-2 text-[32px] leading-[1.2] font-extrabold tracking-tight sm:text-[46px]">AI를 의심하는 대신, 과정을 보이게</h1>
            <p className="mt-4 max-w-3xl text-[17px] leading-relaxed text-ink-2">
              다 쓴 글만으로는 누가 썼는지 알 수 없고, 탐지기는 우리 학생의 영어 글을 오판합니다. 쓰기 발자국에서 학생은 수업 시간에 학교 기기로{" "}
              <b className="text-ink">AI 없이 쓰고</b>, <b className="text-ink">어떻게 쓰고 고쳤는지</b>가 기록됩니다. AI는 제출 뒤 선생님 쪽에서 피드백 초안과
              구술 질문을 준비하는 데만 씁니다. 판단과 채점은 교사가 합니다.
            </p>
            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
              <Link
                href="/write/demo"
                className="inline-flex h-12 items-center justify-center gap-2 bg-night px-5 font-semibold text-white hover:brightness-125"
              >
                체험하기 (가상 학급) <span aria-hidden>▸</span>
              </Link>
              <Link href="/write/new" className="inline-flex h-12 items-center justify-center bg-brand px-5 font-semibold text-white hover:bg-brand-ink">
                새 쓰기 평가 만들기
              </Link>
              <Link
                href="/write/join"
                className="inline-flex h-12 items-center justify-center border border-ink/25 bg-white px-5 font-semibold text-ink hover:border-ink/60"
              >
                학생으로 참여
              </Link>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-canvas">
          <div className="mx-auto max-w-6xl px-5 py-12">
            <h2 className="text-[26px] font-bold tracking-tight sm:text-[32px]">어떻게 쓰나요</h2>
            <p className="mt-2 text-[16px] text-ink-2">50분 수업 중 35분 쓰기를 기준으로 만들었습니다.</p>
            <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s) => (
                <li key={s.n} className="border border-line bg-white p-5">
                  <span className="inline-flex size-8 items-center justify-center bg-teal text-sm font-bold text-white">{s.n}</span>
                  <p className="mt-3 text-[17px] font-bold">{s.t}</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-12">
          <h2 className="text-[26px] font-bold tracking-tight sm:text-[32px]">핵심 아이디어 다섯 가지</h2>
          <ol className="mt-6 divide-y divide-line border-y border-line">
            {IDEAS.map((idea, i) => (
              <li key={idea.t} className="grid gap-1 py-5 sm:grid-cols-[3rem_16rem_1fr] sm:gap-4">
                <span className="text-[22px] font-light text-teal tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-[17px] font-bold">{idea.t}</p>
                <p className="text-[15px] leading-relaxed text-ink-2">{idea.d}</p>
              </li>
            ))}
          </ol>

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="border border-line p-5">
              <p className="font-bold">AI가 하는 일과 하지 않는 일</p>
              <ul className="mt-2 space-y-1.5 text-[15px] leading-relaxed text-ink-2">
                <li>
                  <b className="text-ink">제출 후 피드백 초안</b> — 교사가 확인하고 고쳐서 보낸 것만 학생에게 갑니다.
                </li>
                <li>
                  <b className="text-ink">구술 확인 질문</b> — 학생 자신의 문장을 인용합니다. AI가 없으면 규칙으로 만듭니다.
                </li>
                <li>
                  <b className="text-ink">(선택) 연습 쓰기 도움</b> — {MODE_LABEL.ask}·{MODE_LABEL.locate}·{MODE_LABEL.words}. {MODE_HELP.locate}
                </li>
                <li>
                  <b className="text-ink line-through decoration-ink-3">{NEVER_MODE_LABEL} · 점수 매기기 · AI 판정</b> — 어떤 설정에도 없습니다.
                </li>
              </ul>
            </div>
            <div className="space-y-3">
              <p className="border-l-4 border-teal bg-canvas p-4 text-[15px] leading-relaxed text-ink-2">{NOT_A_DETECTOR}</p>
              <p className="border-l-4 border-teal bg-canvas p-4 text-[15px] leading-relaxed text-ink-2">{L2_NOTE}</p>
            </div>
          </div>
        </section>

        <section className="border-t border-line bg-canvas">
          <div className="mx-auto max-w-6xl px-5 py-12">
            <h2 className="text-[26px] font-bold tracking-tight sm:text-[32px]">하지 않는 것</h2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {NOTS.map((n) => (
                <li key={n.t} className="border-l-4 border-ink bg-white p-5">
                  <p className="font-bold">{n.t}</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{n.d}</p>
                </li>
              ))}
            </ul>
            <p className="mt-8 max-w-3xl text-sm leading-relaxed text-ink-3">
              학생은 시작 전에 무엇이 기록되는지 안내받고 동의합니다. 기록은 담당 교사만 보며, AI에는 학생 이름 없이 글과 과제만 보냅니다. AI 키가 없어도 AI
              없이 쓰기·과정 기록·재생·확인 지점·규칙 기반 구술 질문·채점은 모두 동작합니다. 실제 학교에서 쓰기 전에는 학교의 개인정보 처리 절차를 먼저 확인해
              주세요.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Link href="/write/demo" className="inline-flex h-12 items-center justify-center bg-night px-5 font-semibold text-white hover:brightness-125">
                체험하기 (가상 학급)
              </Link>
              <Link
                href="/write/join"
                className="inline-flex h-12 items-center justify-center border border-ink/25 bg-white px-5 font-semibold text-ink hover:border-ink/60"
              >
                학생으로 참여
              </Link>
            </div>
          </div>
        </section>
      </main>
      <WriteFooter />
    </div>
  );
}
