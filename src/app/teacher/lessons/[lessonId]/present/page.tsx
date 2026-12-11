"use client";
import QRCode from "qrcode";
import { use, useCallback, useEffect, useState } from "react";
import { Logo } from "@/components/ui";
import { api, getTeacherKey } from "@/lib/client/api";
import { usePolling } from "@/lib/client/usePolling";
import type { TeacherLessonState } from "@/lib/types";

/** 프로젝터용 화면: 참여 코드·QR·응답 수만 보여준다 (학생 이름·답변은 표시하지 않음) */
export default function Present({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = use(params);
  const [key, setKey] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => setKey(getTeacherKey(lessonId)), [lessonId]);
  const fetcher = useCallback((signal: AbortSignal) => api<TeacherLessonState>(`/api/lessons/${lessonId}`, { teacherKey: key ?? "", signal }), [lessonId, key]);
  const { data } = usePolling(fetcher, 3000, Boolean(key));

  const code = data?.lesson.joinCode;
  useEffect(() => {
    if (!code) return;
    QRCode.toDataURL(`${location.origin}/j/${code}`, { width: 800, margin: 1 }).then(setQr).catch(() => undefined);
  }, [code]);

  if (!key) return <main className="flex flex-1 items-center justify-center text-ink-3">이 기기에 저장된 수업이 아닙니다.</main>;
  if (!data) return <main className="flex-1" />;
  const open = data.checks.find((c) => c.status === "open");
  const answered = open ? data.responses.filter((r) => r.checkId === open.id).length : 0;

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-white p-8 text-center">
      <Logo className="text-2xl" />
      <div className="flex flex-col items-center gap-10 lg:flex-row">
        {qr && <img src={qr} alt="참여 QR 코드" className="size-[min(60vh,420px)] rounded-2xl border border-line p-3" />}
        <div>
          <p className="text-2xl font-semibold text-ink-3">{typeof window !== "undefined" ? `${location.host}/join` : ""}</p>
          <p className="mt-2 font-mono text-[clamp(64px,12vw,160px)] leading-none font-extrabold tracking-[0.12em]">{code?.replace(/(\d{3})(\d{3})/, "$1 $2")}</p>
          <p className="mt-6 text-3xl font-bold">
            참여 {data.participants.length}명{open && <span className="text-brand"> · 답변 {answered}명</span>}
          </p>
          {open && <p className="mt-2 text-xl text-ink-2">질문이 휴대폰에 도착했어요. 자신의 말로 답해 보세요.</p>}
        </div>
      </div>
    </main>
  );
}
