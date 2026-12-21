"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Card, Field, inputCls, Notice } from "@/components/ui";
import { ApiError } from "@/lib/client/api";
import { getWriteSession, joinTask, setWriteSession } from "@/lib/write/clientStudent";

/** 학생 참여: 6자리 코드 + 번호·별명 */
export function WriteJoinBox({ initialCode = "" }: { initialCode?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [classLensCode, setClassLensCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [existing, setExisting] = useState<{ nickname: string; code: string } | null>(null);

  useEffect(() => {
    const s = getWriteSession();
    if (s && (!initialCode || s.code === initialCode)) setExisting({ nickname: s.nickname, code: s.code });
  }, [initialCode]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setClassLensCode(null);
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) return setError("참여 코드는 6자리 숫자예요.");
    const name = nickname.trim();
    if (!name) return setError("번호나 별명을 입력해 주세요.");
    setBusy(true);
    try {
      const r = await joinTask(digits, name);
      setWriteSession({ token: r.token, studentId: r.studentId, taskId: r.taskId, nickname: name, code: digits });
      router.push("/write/s");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "참여하지 못했어요. 다시 시도해 주세요.");
      if (err instanceof ApiError && err.code === "classlens_code") setClassLensCode(digits);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-6">
      <h1 className="text-xl font-bold">쓰기 평가 참여</h1>
      <p className="mt-1 text-sm text-ink-2">선생님 화면에 보이는 6자리 코드를 입력하세요.</p>
      {existing && (
        <Notice tone="info" className="mt-4">
          <span className="font-semibold">{existing.nickname}</span>(으)로 쓰고 있던 평가가 있어요.{" "}
          <button type="button" className="font-bold underline underline-offset-2" onClick={() => router.push("/write/s")}>
            이어서 쓰기
          </button>
        </Notice>
      )}
      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <Field label="참여 코드" htmlFor="wt-code">
          <input
            id="wt-code"
            inputMode="numeric"
            autoComplete="off"
            maxLength={7}
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
            className={`${inputCls} h-14 text-center text-2xl font-bold tracking-[0.3em]`}
          />
        </Field>
        <Field label="번호 또는 별명" htmlFor="wt-nick" hint="실명 대신 번호(예: 7번)를 쓰세요. 선생님이 알아볼 수 있으면 충분해요.">
          <input id="wt-nick" maxLength={20} autoComplete="off" placeholder="예: 7번" value={nickname} onChange={(e) => setNickname(e.target.value)} className={`${inputCls} h-12`} />
        </Field>
        {error && (
          <Notice tone="error">
            {error}
            {classLensCode && (
              <>
                {" "}
                <a href={`/j/${classLensCode}`} className="font-bold underline underline-offset-2">
                  ClassLens 수업으로 참여하기
                </a>
              </>
            )}
          </Notice>
        )}
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          참여하기
        </Button>
      </form>
    </Card>
  );
}
