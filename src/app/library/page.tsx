import { Suspense } from "react";
import { LibraryView } from "@/components/site/LibraryView";
import { SectionTitle, SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

export const metadata = { title: "질문 라이브러리" };

export default function Library() {
  return (
    <div className="flex flex-1 flex-col bg-white">
      <SiteHeader active="library" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10">
        <SectionTitle title="질문 라이브러리" sub="고1 영어 수업용, 형태가 아니라 의미를 묻는 '자기 말로 설명하기' 질문입니다. 고른 뒤 우리 반에 맞게 고쳐 쓰세요." />
        <div className="mt-6">
          <Suspense>
            <LibraryView />
          </Suspense>
        </div>
        <p className="mt-10 text-[13px] leading-relaxed text-ink-3">
          질문과 평가 기준은 예시입니다. 성취기준과 우리 반 학생의 수준에 맞는지 교사가 확인한 뒤 사용하세요. 평가 기준은 AI가 답변을 분류할 때 쓰는 유일한 근거입니다.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
