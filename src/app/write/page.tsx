import Link from "next/link";
import { WriteChrome, WriteFooter } from "@/components/write/WriteChrome";
import { MODE_HELP, MODE_LABEL, NEVER_MODE_LABEL, NOT_A_DETECTOR, L2_NOTE } from "@/lib/write/policy";

export const metadata = {
  title: "쓰기 발자국 (WriteTrail) · AI를 막는 대신, 과정을 보이게",
  description: "수업 시간 안에 치르는 영어 쓰기 수행평가에서 학생의 작성 과정과 AI 사용 내역을 교사가 정한 규칙 안에서 기록합니다.",
};

const PROBLEMS = [
  {
    t: "규정은 교사에게 일을 넘겼습니다",
    d: "수행평가는 수업 시간 안에, 교사 관찰 아래 치러야 합니다. 교사는 과목별 AI 사용 수준을 미리 정하고, 학생은 출처와 사용 과정을 밝혀야 합니다. AI 사용 정황이 있는 결과물은 평가·기록에 반영하지 않습니다.",
    s: "2025.2학기 수행평가 운영 · 2025.12 수행평가 AI 활용 관리 방안 · 2026 학생부 기재요령",
  },
  {
    t: "탐지기는 우리 학생 글을 오판합니다",
    d: "AI 탐지기는 비원어민이 쓴 영어 글을 AI가 쓴 것으로 잘못 판정하는 경우가 많습니다. 한 연구에서는 TOEFL 에세이의 61%가 AI 글로 판정되었습니다. 고1 학생의 영어 글이 바로 이런 글입니다.",
    s: "Liang 외, 2023",
  },
  {
    t: "30명을 동시에 볼 수는 없습니다",
    d: "교사 10명 중 7명이 'AI 시대에 수행평가는 사실상 불가능하다'고 답했습니다. 학생에게 AI 사용 과정을 손으로 적게 하면 빠지기 쉽고, 맞는지 확인할 방법도 없습니다.",
    s: "2026.4 언론 보도",
  },
];

const STEPS = [
  { n: "1", t: "규칙 정하기", d: "교사가 과제와 루브릭, 단계별 AI 도움 수준, 붙여넣기 허용 여부를 정합니다." },
  { n: "2", t: "수업 중 쓰기", d: "학생은 코드로 참여해 기록 안내에 동의하고, 구상 → 초안 → 고쳐쓰기 → 점검 순서로 씁니다." },
  { n: "3", t: "과정 보기", d: "교사는 글이 자라난 과정을 다시 재생하고, AI 활용 내역과 '확인할 지점'을 근거와 함께 봅니다." },
  { n: "4", t: "대화로 확인, 교사가 채점", d: "학생 자신의 문장을 인용한 질문으로 1~2분 대화하고, 루브릭 채점은 교사가 합니다." },
];

const IDEAS = [
  {
    t: "단계별 AI 허용 설정",
    d: `구상·초안·고쳐쓰기마다 '${MODE_LABEL.off} / ${MODE_LABEL.ask} / ${MODE_LABEL.locate} / ${MODE_LABEL.words}' 중에서 고릅니다. '${NEVER_MODE_LABEL}'는 아예 없고, 학생 글에 없는 영어 문장이 AI 응답에 섞이면 코드가 그 응답을 버립니다.`,
  },
  { t: "과정 기록과 재생", d: "몇 초마다 글을 저장하고 붙여넣기·화면 이탈·AI 요청을 사건으로 남깁니다. 교사는 타임랩스와 단어 수 그래프로 글이 자란 과정을 봅니다." },
  { t: "AI 활용 내역서 자동 작성", d: "무엇을 묻고 무엇을 받았는지, 그 뒤 해당 문장을 어떻게 고쳤는지가 자동으로 정리됩니다. 학생은 한 줄 성찰만 덧붙입니다." },
  { t: "판정 대신 '확인할 지점'", d: "AI를 썼을 확률을 매기지 않습니다. 대화로 확인할 곳을 근거와 함께 보여 주고, 학생 문장을 인용한 구술 질문 3개를 제안합니다." },
  { t: "채점은 교사, 결과는 다음 수업으로", d: "학급에서 많이 나온 피드백 유형과 단계별 AI 사용량을 모아 다음 수업의 지도 포인트로 돌려줍니다." },
];

const NOTS = [
  { t: "판정하지 않습니다", d: "'AI 의심도 %' 같은 숫자가 없습니다. 표시는 확인할 지점일 뿐입니다." },
  { t: "점수를 매기지 않습니다", d: "루브릭 채점은 교사만 합니다. 학생 화면에는 점수가 나타나지 않습니다." },
  { t: "세특을 쓰지 않습니다", d: "학생부 문장은 만들지 않습니다. 기재요령의 AI 관련 기준을 따릅니다." },
  { t: "카메라를 켜지 않습니다", d: "카메라·마이크, 다른 앱·사이트, 키 하나하나의 입력은 기록하지 않습니다." },
];

export default function WriteLanding() {
  return (
    <div className="flex flex-1 flex-col bg-white">
      <WriteChrome active="intro" />

      <main className="flex-1">
        <section className="border-b border-line bg-canvas">
          <div className="mx-auto max-w-6xl px-5 pt-10 pb-10 sm:pt-14 sm:pb-14">
            <p className="text-[15px] font-semibold text-teal">고1 영어 쓰기 수행평가를 위한 과정 기록 도구</p>
            <h1 className="mt-2 text-[32px] leading-[1.2] font-extrabold tracking-tight sm:text-[46px]">AI를 막는 대신, 과정을 보이게</h1>
            <p className="mt-4 max-w-3xl text-[17px] leading-relaxed text-ink-2">
              다 쓴 글만으로는 누가 썼는지 알 수 없습니다. 쓰기 발자국은 수업 시간 안에 학생이 <b className="text-ink">어떻게 쓰고 고쳤는지</b>,{" "}
              <b className="text-ink">AI에게 무엇을 묻고 받았는지</b>를 교사가 정한 규칙 안에서 기록합니다. 판단과 채점은 교사가 합니다.
            </p>
            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
              <Link href="/write/demo" className="inline-flex h-12 items-center justify-center gap-2 bg-night px-5 font-semibold text-white hover:brightness-125">
                체험하기 (가상 학급) <span aria-hidden>▸</span>
              </Link>
              <Link href="/write/new" className="inline-flex h-12 items-center justify-center bg-brand px-5 font-semibold text-white hover:bg-brand-ink">
                새 쓰기 평가 만들기
              </Link>
              <Link href="/write/join" className="inline-flex h-12 items-center justify-center border border-ink/25 bg-white px-5 font-semibold text-ink hover:border-ink/60">
                학생으로 참여
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-12">
          <h2 className="text-[26px] font-bold tracking-tight sm:text-[32px]">왜 필요한가요</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {PROBLEMS.map((p) => (
              <li key={p.t} className="flex flex-col border border-line p-5">
                <p className="text-[18px] leading-snug font-bold">{p.t}</p>
                <p className="mt-2 flex-1 text-[15px] leading-relaxed text-ink-2">{p.d}</p>
                <p className="mt-4 text-[12px] text-ink-3">출처: {p.s}</p>
              </li>
            ))}
          </ul>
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
              <p className="font-bold">학생이 받을 수 있는 AI 도움</p>
              <ul className="mt-2 space-y-1.5 text-[15px] leading-relaxed text-ink-2">
                {(["ask", "locate", "words"] as const).map((m) => (
                  <li key={m}>
                    <b className="text-ink">{MODE_LABEL[m]}</b> — {MODE_HELP[m]}
                  </li>
                ))}
                <li>
                  <b className="text-ink line-through decoration-ink-3">{NEVER_MODE_LABEL}</b> — 어느 단계에서도 고를 수 없습니다.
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
              학생은 시작 전에 무엇이 기록되는지 안내받고 동의합니다. 기록은 담당 교사만 보며, AI에는 학생 이름 없이 글과 과제만 보냅니다. AI 키가 없어도 과정 기록·재생·확인
              지점·채점은 모두 동작합니다. 실제 학교에서 쓰기 전에는 학교의 개인정보 처리 절차를 먼저 확인해 주세요.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Link href="/write/demo" className="inline-flex h-12 items-center justify-center bg-night px-5 font-semibold text-white hover:brightness-125">
                체험하기 (가상 학급)
              </Link>
              <Link href="/write/join" className="inline-flex h-12 items-center justify-center border border-ink/25 bg-white px-5 font-semibold text-ink hover:border-ink/60">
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
