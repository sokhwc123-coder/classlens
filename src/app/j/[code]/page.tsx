import { JoinBox } from "@/components/JoinBox";
import { AppBar } from "@/components/site/SiteChrome";

export const metadata = { title: "수업 참여" };

/** QR 코드로 접속하는 주소: 참여 코드가 미리 채워진다 */
export default async function JoinWithCode({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <>
      <AppBar minimal />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-8">
        <JoinBox initialCode={code.replace(/\D/g, "").slice(0, 6)} compact />
      </main>
    </>
  );
}
