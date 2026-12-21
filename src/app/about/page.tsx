import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

export const metadata = { title: "작동 방식과 한계" };

export default function About() {
  return (
    <div className="flex flex-1 flex-col bg-white">
      <SiteHeader active="about" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10">
        <article className="space-y-8 text-[15px] leading-relaxed text-ink-2">
          <section>
            <h1 className="text-2xl font-bold text-ink">작동 방식과 한계</h1>
            <p className="mt-2">ClassLens가 무엇을 하고 무엇을 하지 않는지, 교사가 판단할 수 있도록 투명하게 공개합니다.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">AI 분석은 이렇게 진행됩니다</h2>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5">
              <li>학생 이름을 제외한 답변 원문과 교사의 학습 목표·평가 기준만 AI(Anthropic Claude)에 보냅니다.</li>
              <li>AI는 답변마다 평가 기준별 충족 여부, 원문 인용 근거, 분류(개념 이해·부분 이해·오개념 의심·판단 보류), 판단 이유를 작성합니다.</li>
              <li>
                서버가 결과를 다시 검증합니다. 원문에 없는 인용은 버리고, 인용할 수 있는 근거가 없는 &lsquo;오개념 의심&rsquo;은 자동으로 &lsquo;판단
                보류&rsquo;로 낮춥니다.
              </li>
              <li>여러 학생에게 반복된 패턴(2명 이상)과, 그 패턴에 맞춘 교수 활동·재평가 질문 초안을 만듭니다.</li>
              <li>교사는 모든 분류의 근거를 보고 수정할 수 있으며, 화면의 숫자는 교사가 수정한 결과를 반영합니다.</li>
            </ol>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">분류의 의미</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <b className="text-ink">개념 이해</b>: 평가 기준의 핵심을 자신의 말로 설명함 (맞춤법·영어 정확성과 무관)
              </li>
              <li>
                <b className="text-ink">부분 이해</b>: 틀린 생각은 없지만 핵심이 빠짐 (예: 형태만 설명)
              </li>
              <li>
                <b className="text-ink">오개념 의심</b>: 기준과 어긋나는 생각이 원문에 드러남. 확정이 아니라 교사가 확인할 &lsquo;의심&rsquo;입니다.
              </li>
              <li>
                <b className="text-ink">판단 보류</b>: 증거가 부족해 판단하지 않음
              </li>
            </ul>
          </section>
          <section id="blind" className="scroll-mt-6">
            <h2 className="text-lg font-bold text-ink">블라인드 검토: 내가 먼저, AI는 나중에</h2>
            <p className="mt-2">
              AI의 판단을 먼저 보면 교사의 판단이 그쪽으로 끌려가기 쉽습니다(앵커링). 분석을 시작할 때{" "}
              <b className="text-ink">&lsquo;AI 결과를 보기 전에 내가 먼저 판단하기&rsquo;</b>를 고르면:
            </p>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5">
              <li>AI의 분류·근거·패턴이 가려진 채 학생 답변만 보입니다. 교사가 답변마다 네 범주 중 하나를 고릅니다.</li>
              <li>
                &lsquo;AI 판단과 비교하기&rsquo;를 누르면 일치한 답변 수와, <b className="text-ink">AI와 판단이 다른 답변만</b> 근거와 함께 보여 줍니다.
              </li>
              <li>
                다른 답변마다 &lsquo;내 판단으로 확정&rsquo; 또는 &lsquo;AI 판단 채택&rsquo;을 고릅니다. 같은 패턴으로 묶인 답변에 서로 다른 판단을 했다면
                기준을 다시 보도록 알려 줍니다.
              </li>
            </ol>
            <p className="mt-2">블라인드 단계의 판단은 이 브라우저에만 임시로 저장되고, 확정한 판단만 서버의 &lsquo;교사 판단&rsquo;으로 기록됩니다.</p>
          </section>
          <section id="personal" className="scroll-mt-6">
            <h2 className="text-lg font-bold text-ink">학생별 재평가: 1차 결과에 맞춘 한 줄</h2>
            <p className="mt-2">
              재평가를 만들 때 &lsquo;1차 결과에 따라 학생별로 다르게 주기&rsquo;를 켜면, 모든 학생이 <b className="text-ink">같은 재평가 질문</b>을 받되
              1차 판단(교사가 고친 판단 우선)에 따라 한 줄이 덧붙습니다.
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>1차에서 오개념 의심·판단 보류 → <b className="text-ink">생각할 거리</b>: 답을 알려 주지 않고 따져 볼 점을 묻는 한 줄</li>
              <li>1차에서 부분 이해, 또는 1차에 답하지 않음 → 기본 질문 그대로</li>
              <li>1차에서 개념 이해 → <b className="text-ink">도전 과제(선택)</b>: 새 예문 만들기, 어색한 문장 고치기 등</li>
            </ul>
            <p className="mt-2">
              평가 기준은 모두 같으므로 1차↔재평가 비교가 유지됩니다. 학생 화면에는 자기 질문만 보이고, 어느 그룹인지나 1차 판단 결과는 나타나지 않습니다. 덧붙일 문장은 교사가
              보내기 전에 고칠 수 있습니다.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">하지 않는 것</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>점수·성적을 매기거나 학생을 순위로 비교하지 않습니다. 학생 화면에는 분석 결과가 나타나지 않습니다.</li>
              <li>학교생활기록부 문장을 만들지 않습니다.</li>
              <li>
                짧은 답변 하나로 학생의 이해를 확정하지 않습니다. 설명할 수 있다는 것이 실제로 쓸 수 있다는 뜻은 아니므로, 재평가에서 적용 과제를 함께 쓰길
                권장합니다.
              </li>
            </ul>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">알려진 한계</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>AI 분류 정확도는 아직 교사 채점과의 비교로 충분히 검증되지 않았습니다. 검증 계획과 결과는 프로젝트 문서(AI_EVALUATION)에 공개합니다.</li>
              <li>학생의 확신도는 참고 정보이며 AI 분류에는 사용하지 않습니다.</li>
              <li>재평가 비교는 질문의 맥락이 달라 단순 비교에 한계가 있으며, 변화가 곧 학습 효과를 의미하지는 않습니다.</li>
              <li>데모의 학생과 답변, 분석, 변화는 모두 가상 데이터입니다.</li>
            </ul>
          </section>
          <section>
            <h2 className="text-lg font-bold text-ink">개인정보</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>학생은 회원가입·이메일 없이 별명으로 참여합니다. 실명을 쓰지 않도록 안내합니다.</li>
              <li>교사는 언제든 수업과 모든 응답을 영구 삭제할 수 있습니다. 데모 수업은 24시간, 일반 수업은 마지막 활동 후 30일이 지나면 자동 삭제됩니다.</li>
              <li>실제 학교에서 학생 답변을 외부 AI로 분석하기 전에는 학교의 개인정보 처리 절차(학교운영위원회 심의 등 해당 시)를 확인해야 합니다.</li>
            </ul>
          </section>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
