"use client";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { manageUrl } from "@/lib/client/api";
import type { LessonDTO } from "@/lib/types";
import { Button, Modal, Notice } from "../ui";

export function ShareModal({ open, onClose, lesson, teacherKey, participants }: { open: boolean; onClose: () => void; lesson: LessonDTO; teacherKey: string; participants: number }) {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const joinUrl = typeof window !== "undefined" ? `${window.location.origin}/j/${lesson.joinCode}` : "";

  useEffect(() => {
    if (!open || !joinUrl) return;
    QRCode.toDataURL(joinUrl, { width: 480, margin: 1, color: { dark: "#16202e", light: "#ffffff" } }).then(setQr).catch(() => setQr(null));
  }, [open, joinUrl]);

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      prompt("복사해서 사용하세요", text);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="학생 참여 안내" wide>
      <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="mx-auto size-56 rounded-xl border border-line bg-white p-2">{qr && <img src={qr} alt={`참여 QR 코드: ${joinUrl}`} className="size-full" />}</div>
        <div>
          <p className="text-sm font-semibold text-ink-3">휴대폰 카메라로 QR을 찍거나, 아래 주소에서 코드를 입력하세요</p>
          <p className="mt-2 font-mono text-5xl font-extrabold tracking-[0.15em]">{lesson.joinCode.replace(/(\d{3})(\d{3})/, "$1 $2")}</p>
          <p className="mt-2 text-[15px] text-ink-2 break-all">{joinUrl.replace(/^https?:\/\//, "").replace(/\/j\/\d+$/, "/join")}</p>
          <p className="mt-3 text-sm text-ink-3">현재 참여 {participants}명 {lesson.joinOpen ? "" : "· 새 참여 마감됨"}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => window.open(`/teacher/lessons/${lesson.id}/present`, "_blank", "noopener")}>
              전체 화면 (프로젝터용)
            </Button>
            <Button size="sm" variant="secondary" onClick={() => copy(joinUrl, "join")}>
              {copied === "join" ? "복사됨 ✓" : "참여 링크 복사"}
            </Button>
          </div>
        </div>
      </div>
      <div className="mt-6 border-t border-line pt-5">
        <p className="text-sm font-semibold">다른 기기에서 이 수업 관리하기</p>
        <Notice tone="warn" className="mt-2">
          관리 링크를 가진 사람은 학생 답변을 보고 수업을 삭제할 수 있습니다. 비밀번호처럼 보관하고 학생에게 공유하지 마세요.
        </Notice>
        <Button size="sm" variant="secondary" className="mt-3" onClick={() => copy(manageUrl(lesson.id, teacherKey), "manage")}>
          {copied === "manage" ? "복사됨 ✓" : "관리 링크 복사"}
        </Button>
      </div>
    </Modal>
  );
}
