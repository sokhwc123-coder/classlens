"use client";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Button, Modal, Notice } from "@/components/ui";
import { fmtCode, joinUrl, manageTaskUrl } from "@/lib/write/clientTeacher";
import type { TaskDTO } from "@/lib/write/types";

export function WriteShareModal({ open, onClose, task, teacherKey, students }: { open: boolean; onClose: () => void; task: TaskDTO; teacherKey: string; students: number }) {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const url = typeof window !== "undefined" ? joinUrl(task.joinCode) : "";

  useEffect(() => {
    if (!open || !url) return;
    QRCode.toDataURL(url, { width: 480, margin: 1, color: { dark: "#16202e", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [open, url]);

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      prompt("복사해서 쓰세요", text);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="학생 참여 안내" wide>
      <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="mx-auto size-56 rounded-sm border border-line bg-white p-2">{qr && <img src={qr} alt={`참여 QR 코드: ${url}`} className="size-full" />}</div>
        <div>
          <p className="text-sm font-semibold text-ink-3">휴대폰 카메라로 QR을 찍거나, 아래 주소에서 코드를 입력합니다</p>
          <p className="mt-2 font-mono text-5xl font-extrabold tracking-[0.15em]" data-testid="share-code">
            {fmtCode(task.joinCode)}
          </p>
          <p className="mt-2 text-[15px] break-all text-ink-2">{url.replace(/^https?:\/\//, "").replace(/\?code=.*$/, "")}</p>
          <p className="mt-3 text-sm text-ink-3">
            참여 {students}명 · {task.status === "draft" ? "아직 시작 전 (참여만 가능)" : task.status === "open" ? "쓰는 중" : "마감됨"}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => window.open(`/write/teacher/${task.id}/present`, "_blank", "noopener")}>
              프로젝터 화면
            </Button>
            <Button size="sm" variant="secondary" onClick={() => copy(url, "join")}>
              {copied === "join" ? "복사됨" : "참여 링크 복사"}
            </Button>
          </div>
        </div>
      </div>
      <div className="mt-6 border-t border-line pt-5">
        <p className="text-sm font-semibold">다른 기기에서 이 과제 관리하기</p>
        <Notice tone="warn" className="mt-2">
          관리 링크를 가진 사람은 학생의 글과 과정 기록을 보고 과제를 삭제할 수 있습니다. 비밀번호처럼 보관하고 학생에게 공유하지 마세요.
        </Notice>
        <Button size="sm" variant="secondary" className="mt-3" onClick={() => copy(manageTaskUrl(task.id, teacherKey), "manage")}>
          {copied === "manage" ? "복사됨" : "관리 링크 복사"}
        </Button>
      </div>
    </Modal>
  );
}
