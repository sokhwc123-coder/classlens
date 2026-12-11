"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError, getStudentSession, setStudentSession } from "@/lib/client/api";
import { Button, Card, Field, inputCls, Notice } from "./ui";

/** 학생 참여: 6자리 코드 + 이름(별명) */
export function JoinBox({ initialCode = "", compact = false }: { initialCode?: string; compact?: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [existing, setExisting] = useState<{ nickname: string; code: string } | null>(null);

  useEffect(() => {
    const s = getStudentSession();
    if (s && (!initialCode || s.code === initialCode)) setExisting({ nickname: s.nickname, code: s.code });
  }, [initialCode]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) return setError("참여 코드는 6자리 숫자입니다.");
    if (!nickname.trim()) return setError("이름 또는 별명을 입력해 주세요.");
    setBusy(true);
    try {
      const r = await api<{ token: string; lessonId: string }>("/api/join", { body: { code: digits, nickname: nickname.trim() } });
      setStudentSession({ token: r.token, lessonId: r.lessonId, nickname: nickname.trim(), code: digits });
      router.push("/play");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "참여하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className={compact ? "p-6" : "self-start p-6 shadow-sm sm:p-7"}>
      <h2 className="text-lg font-bold">학생이신가요?</h2>
      <p className="mt-1 text-sm text-ink-2">선생님 화면에 보이는 6자리 코드를 입력하세요.</p>
      {existing && (
        <Notice tone="info" className="mt-4">
          <span className="font-semibold">{existing.nickname}</span>(으)로 참여 중인 수업이 있어요.{" "}
          <button className="font-bold underline underline-offset-2" onClick={() => router.push("/play")}>
            이어서 하기
          </button>
        </Notice>
      )}
      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <Field label="참여 코드" htmlFor="code">
          <input
            id="code"
            inputMode="numeric"
            autoComplete="off"
            maxLength={7}
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
            className={`${inputCls} text-center text-2xl font-bold tracking-[0.3em]`}
          />
        </Field>
        <Field label="이름 또는 별명" htmlFor="nickname" hint="선생님이 알아볼 수 있는 번호나 별명이면 충분해요. 실명이 아니어도 됩니다.">
          <input id="nickname" maxLength={20} autoComplete="off" placeholder="예: 7번, 하늘" value={nickname} onChange={(e) => setNickname(e.target.value)} className={inputCls} />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          수업 참여하기
        </Button>
      </form>
    </Card>
  );
}
