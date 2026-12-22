// 쓰기 발자국: 학급 요약과 규칙 기반 '다음 수업 지도 포인트'. 순수 함수.
import { allowsAiDuringWriting, CHECKPOINT_LABEL, FEEDBACK_TYPE_LABEL, STAGE_LABEL } from "./policy";
import type { CheckpointKind, ClassSummary, FollowUp, LocateItem, StudentReport, TaskDTO } from "./types";

const STAGE_KEYS = ["1", "2", "3"] as const;
const CHECKPOINT_KINDS: CheckpointKind[] = ["burst_after_away", "large_paste", "paste_blocked_repeated", "final_unlike_draft"];
const FEEDBACK_TYPES: LocateItem["type"][] = ["grammar", "vocabulary", "organization", "content", "mechanics"];

/** 피드백 유형별 짧은 수업 활동 제안 */
const MINI_LESSON: Record<LocateItem["type"], string> = {
  grammar: "다음 시간 처음 5분에 학생 글에서 고른 문장(이름을 가리고)으로 시제·수 일치·관사를 함께 고쳐 보는 활동을 권합니다.",
  vocabulary: "비슷한 뜻의 단어를 나란히 놓고 어느 상황에 쓰는지 고르는 짧은 활동을 권합니다.",
  organization: "연결어(because, for example, however)를 빈칸으로 비운 짧은 글로 흐름 잇기 연습을 권합니다.",
  content: "이유 뒤에 구체적인 예를 한 문장 더 붙이는 '이유 + 예' 연습을 권합니다.",
  mechanics: "제출 전 대문자·마침표·철자를 짝과 서로 점검하는 1분 체크를 권합니다.",
};

const STAGE_TIP: Record<"1" | "2" | "3", string> = {
  "1": "구상 단계에서 무엇을 쓸지 정하기 어려워한 것으로 보입니다. 다음엔 짝과 아이디어를 2분 나누고 시작해 보세요.",
  "2": "초안을 쓰는 중 단어를 찾는 일이 많았습니다. 주제와 관련된 핵심 표현을 미리 함께 모아 두면 좋습니다.",
  "3": "고쳐쓰기 단계에서 피드백을 많이 찾았습니다. 스스로 점검할 체크리스트(시제, 복수형, 연결어)를 먼저 주면 좋습니다.",
};

/** 학생 한 명의 구술 확인 1회 예상 시간(분) — 지도 포인트 문장에만 쓴다 */
const VIVA_MINUTES_PER_STUDENT = 2;

export function buildSummary(task: TaskDTO, reports: StudentReport[]): ClassSummary {
  const studentCount = reports.length;
  const submittedCount = reports.filter((r) => r.submittedAt !== null || r.student.submitted).length;

  const aiUse = STAGE_KEYS.map((stage) => {
    let requests = 0;
    let students = 0;
    for (const r of reports) {
      const n = r.events.filter((e) => e.data.kind === "ai" && String(e.stage) === stage).length;
      requests += n;
      if (n > 0) students++;
    }
    return { stage, requests, students };
  });

  const feedbackTypes = FEEDBACK_TYPES.map((type) => {
    let items = 0;
    let students = 0;
    for (const r of reports) {
      let mine = 0;
      // 쓰는 중 '문제 위치만' 도움 + 제출 후 피드백(초안 포함). 같은 인용은 한 번만 센다
      const seen = new Set<string>();
      const count = (items: LocateItem[]) => {
        for (const it of items) {
          if (it.type !== type || seen.has(it.quote)) continue;
          seen.add(it.quote);
          mine++;
        }
      };
      for (const e of r.events) {
        if (e.data.kind !== "ai" || e.data.exchange.reply.mode !== "locate") continue;
        count(e.data.exchange.reply.items);
      }
      if (r.review?.feedback) count(r.review.feedback.items);
      items += mine;
      if (mine > 0) students++;
    }
    return { type, students, items };
  })
    .filter((f) => f.items > 0)
    .sort((a, b) => b.items - a.items || b.students - a.students || FEEDBACK_TYPES.indexOf(a.type) - FEEDBACK_TYPES.indexOf(b.type));

  const followUps: Record<FollowUp, number> = { applied: 0, changed_own_way: 0, unchanged: 0, removed: 0 };
  for (const r of reports) for (const f of r.followUps) followUps[f.followUp]++;

  const checkpoints = CHECKPOINT_KINDS.map((kind) => ({
    kind,
    students: reports.filter((r) => r.checkpoints.some((c) => c.kind === kind)).length,
  }));

  const rubric = task.rubric.map((c) => {
    const counts: Record<"1" | "2" | "3", number> = { "1": 0, "2": 0, "3": 0 };
    for (const r of reports) {
      const lv = r.review?.rubricScores?.[c.id];
      if (lv === 1 || lv === 2 || lv === 3) counts[String(lv) as "1" | "2" | "3"]++;
    }
    return { criterionId: c.id, name: c.name, counts };
  });

  const vivaDone = reports.filter((r) => (r.review?.viva ?? []).some((q) => q.result !== null)).length;
  const feedback = {
    drafted: reports.filter((r) => r.review?.feedback).length,
    released: reports.filter((r) => r.review?.feedback?.releasedAt).length,
  };
  const aiDuringWriting = allowsAiDuringWriting(task.policy);

  // ---------- 다음 수업 지도 포인트 (규칙) ----------
  const nextSteps: string[] = [];
  const top = feedbackTypes[0];
  if (top && top.items >= 2) {
    nextSteps.push(`'${FEEDBACK_TYPE_LABEL[top.type]}' 쪽에서 다시 볼 곳이 가장 많았습니다(학생 ${top.students}명, ${top.items}건). ${MINI_LESSON[top.type]}`);
  } else if (submittedCount > 0 && feedback.drafted === 0) {
    nextSteps.push("제출한 글에 대해 '제출 후 피드백' 초안을 만들면 학급 전체에서 자주 나온 문제 유형과 다음 수업 활동을 볼 수 있습니다.");
  }
  const totalFollow = followUps.applied + followUps.changed_own_way + followUps.unchanged + followUps.removed;
  if (totalFollow >= 3 && followUps.unchanged / totalFollow >= 0.4) {
    nextSteps.push(
      `피드백을 받고 그대로 둔 곳이 ${totalFollow}건 중 ${followUps.unchanged}건입니다. 힌트를 읽고 문장을 고치는 과정을 한 번 시범으로 보여 주세요.`,
    );
  } else if (totalFollow >= 3 && followUps.changed_own_way > 0) {
    nextSteps.push(
      `피드백을 받고 스스로 다르게 고친 곳이 ${followUps.changed_own_way}건 있습니다. 어떻게 고쳤는지 학생에게 직접 설명하게 하면 좋은 공유 거리가 됩니다.`,
    );
  }
  const busiest = [...aiUse].sort((a, b) => b.requests - a.requests || Number(a.stage) - Number(b.stage))[0];
  if (busiest && busiest.requests > 0) {
    nextSteps.push(
      `AI 도움 요청은 ${STAGE_LABEL[Number(busiest.stage) as 1 | 2 | 3]} 단계에서 가장 많았습니다(${busiest.requests}회, 학생 ${busiest.students}명). ${STAGE_TIP[busiest.stage]}`,
    );
  }
  const withCheckpoint = reports.filter((r) => r.checkpoints.length > 0);
  if (withCheckpoint.length > 0) {
    const kinds = checkpoints.filter((c) => c.students > 0).map((c) => `${CHECKPOINT_LABEL[c.kind]} ${c.students}명`);
    nextSteps.push(
      `확인할 지점이 있는 학생이 ${withCheckpoint.length}명입니다(${kinds.join(", ")}). 한 명에 ${VIVA_MINUTES_PER_STUDENT}분 정도, 모두 약 ${withCheckpoint.length * VIVA_MINUTES_PER_STUDENT}분의 구술 확인 시간을 다음 시간에 잡아 두세요.`,
    );
  }
  if (nextSteps.length < 2 && submittedCount < studentCount) {
    nextSteps.push(`아직 제출하지 않은 학생이 ${studentCount - submittedCount}명입니다. 마감 전 남은 시간을 알려 주세요.`);
  }
  if (nextSteps.length < 2) {
    nextSteps.push("채점을 마치면 기준별 분포에서 '노력 필요'가 많은 기준을 다음 수업의 첫 활동으로 다뤄 보세요.");
  }
  if (nextSteps.length < 2) {
    nextSteps.push("학생들의 한 줄 성찰을 함께 읽고, 다음 쓰기에서 스스로 정한 목표를 하나씩 적게 해 보세요.");
  }

  return {
    task,
    studentCount,
    submittedCount,
    aiUse,
    feedbackTypes,
    followUps,
    checkpoints,
    rubric,
    vivaDone,
    feedback,
    aiDuringWriting,
    nextSteps: nextSteps.slice(0, 4),
  };
}
