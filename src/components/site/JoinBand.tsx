"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** 메뉴 아래 청록 띠: 학생은 여기서 참여 코드를 바로 입력 */
export function JoinBand() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  function go(e: React.FormEvent) {
    e.preventDefault();
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) return setErr("참여 코드는 6자리 숫자입니다.");
    router.push(`/j/${digits}`);
  }
  return (
    <div className="bg-teal-band">
      <form onSubmit={go} className="mx-auto max-w-6xl px-5 py-6 sm:py-8" noValidate>
        <label htmlFor="band-code" className="mb-2 block text-[14px] font-semibold text-teal-ink">
          학생이라면 — 선생님 화면의 6자리 참여 코드를 입력하세요 (회원가입 없음)
        </label>
        <div className="flex bg-white">
          <input
            id="band-code"
            inputMode="numeric"
            autoComplete="off"
            maxLength={7}
            value={code}
            onChange={(e) => {
              setErr(null);
              setCode(e.target.value.replace(/[^\d ]/g, ""));
            }}
            placeholder="참여 코드 6자리"
            className="h-14 min-w-0 flex-1 px-5 text-[19px] font-semibold tracking-[0.2em] outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-ink-3"
          />
          <button type="submit" className="flex shrink-0 items-center gap-2 px-5 text-[16px] font-bold text-ink hover:bg-canvas" aria-label="수업 참여하기">
            참여
            <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
              <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        {err && (
          <p role="alert" className="mt-2 text-[14px] font-semibold text-misconception-ink">
            {err}
          </p>
        )}
      </form>
    </div>
  );
}
