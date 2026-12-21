import { JoinBox } from "@/components/JoinBox";
import { AppBar } from "@/components/site/SiteChrome";

export const metadata = { title: "수업 참여" };

export default function JoinPage() {
  return (
    <>
      <AppBar minimal />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-8">
        <JoinBox compact />
      </main>
    </>
  );
}
