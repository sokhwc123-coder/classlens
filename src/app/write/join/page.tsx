import { WriteChrome } from "@/components/write/WriteChrome";
import { WriteJoinBox } from "@/components/write/student/WriteJoinBox";

export const metadata = { title: "쓰기 평가 참여 · 쓰기 발자국" };

/** 학생 참여. QR 주소 /write/join?code=123456 이면 코드가 미리 채워진다. */
export default async function WriteJoinPage({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.code) ? sp.code[0] : sp.code;
  const code = (raw ?? "").replace(/\D/g, "").slice(0, 6);
  return (
    <>
      <WriteChrome minimal />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-8">
        <WriteJoinBox initialCode={code} />
      </main>
    </>
  );
}
