import { JoinBox } from "@/components/JoinBox";
import { Logo } from "@/components/ui";
import Link from "next/link";

export const metadata = { title: "수업 참여" };

export default function JoinPage() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-8">
      <Link href="/" className="mb-6 inline-block">
        <Logo />
      </Link>
      <JoinBox compact />
    </main>
  );
}
