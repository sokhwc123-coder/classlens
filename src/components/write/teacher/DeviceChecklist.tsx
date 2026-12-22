import { cx } from "@/components/ui";

/**
 * 고1 교실에서 실제로 돌리기 위한 준비 목록 (D-23). 판단은 선생님·학교가 한다.
 * 근거: 학생 1인 1기기 보급(2026 국감 자료), 초·중등교육법 제20조의5 수업 중 스마트기기 제한(2026.3 시행, 교육 목적은 교사 허용 시 예외).
 */
export const DEVICE_CHECKS: { title: string; body: string }[] = [
  {
    title: "학교 기기로 (휴대폰 대신)",
    body: "학교가 지급한 태블릿·노트북이나 컴퓨터실을 씁니다. 태블릿에는 키보드를 권장합니다. 2026.3부터 수업 중 휴대폰은 원칙적으로 금지이고, 교육 목적이면 교사가 허용할 수 있습니다.",
  },
  {
    title: "기기가 모자라면",
    body: "두 반을 나눠 교대로 쓰거나 컴퓨터실을 예약합니다. 같은 과제를 종이로 쓰는 학생은 과정 기록 없이 채점만 같이 합니다.",
  },
  {
    title: "연습 과제 한 번",
    body: "평가 전 10분짜리 연습으로 입력·단계 넘기기·제출을 해 봅니다. 타자가 느린 학생이 불리하지 않도록 제한 시간을 넉넉히 잡습니다.",
  },
  {
    title: "규칙을 미리 알리기",
    body: "다른 탭·앱으로 가면 '화면 이탈'로 기록되고, 붙여넣기는 막힙니다. 맞춤법 자동 고침은 꺼져 있습니다. 기록은 의심이 아니라 '내가 썼다'는 근거라고 설명합니다.",
  },
  {
    title: "네트워크가 끊겨도",
    body: "글은 기기에 남아 있다가 다시 연결되면 저장됩니다. 와이파이가 약한 교실이면 미리 접속을 확인합니다.",
  },
];

export function DeviceChecklist({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <section className={cx("rounded-sm border border-line bg-surface p-4", className)} aria-labelledby="device-check" data-testid="device-checklist">
      <h2 id="device-check" className="text-[15px] font-bold">
        교실 준비 체크리스트
      </h2>
      <ul className={cx("mt-2 space-y-2 text-[13px] leading-relaxed text-ink-2", compact && "space-y-1.5")}>
        {DEVICE_CHECKS.map((c) => (
          <li key={c.title} className="flex gap-2">
            <span aria-hidden className="mt-1 inline-block size-3 shrink-0 rounded-[2px] border border-ink-3" />
            <span>
              <b className="text-ink">{c.title}.</b> {c.body}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
