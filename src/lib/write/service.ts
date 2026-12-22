import "server-only";
import { HttpError, tooMany } from "../http";
import { rateLimit } from "../rateLimit";
import { AnthropicWriteProvider } from "./ai/anthropic";
import { MockWriteProvider } from "./ai/mock";
import { WriteAiError, type CoachContext, type WriteAiProvider } from "./ai/provider";
import { buildDemoClass } from "./demo";
import { guardCoach, guardViva } from "./guards";
import { GUIDED_AI_POLICY, MODE_LABEL, NO_AI_POLICY } from "./policy";
import { aiFollowUps, computeMetrics, findCheckpoints } from "./process";
import * as repo from "./repo";
import { buildSummary } from "./summary";
import { DEFAULT_TEMPLATE_ID, getTemplate, WRITE_TEMPLATES } from "./templates";
import type {
  AiMode,
  ClassSummary,
  CoachReply,
  Review,
  LocateItem,
  Source,
  StudentReport,
  SubmissionFeedback,
  StudentRow,
  StudentState,
  TaskDTO,
  TeacherTaskState,
  VivaQuestion,
} from "./types";
import { ruleViva } from "./vivaRules";

// ---------- 공급자 ----------

/** 실제 과제에서 쓸 공급자. AI_PROVIDER=mock 이면 규칙 기반(테스트용), 키가 있으면 Claude, 없으면 null */
export function writeProvider(): WriteAiProvider | null {
  if (process.env.AI_PROVIDER === "mock") return new MockWriteProvider();
  if (process.env.ANTHROPIC_API_KEY) return new AnthropicWriteProvider();
  return null;
}

/** 과제별 공급자: 데모 과제는 절대 실제 AI 를 부르지 않는다 (체험용 규칙 응답) */
function providerFor(task: TaskDTO): WriteAiProvider | null {
  if (task.isDemo) return new MockWriteProvider();
  return writeProvider();
}

export function writeAiAvailable(): boolean {
  return writeProvider() !== null;
}

// ---------- 시간 ----------

function msSinceOpen(task: TaskDTO, isoTime: string | null): number | null {
  if (!isoTime || !task.openedAt) return null;
  return Math.max(0, new Date(isoTime).getTime() - new Date(task.openedAt).getTime());
}

// ---------- 학생 화면 ----------

export async function studentState(task: TaskDTO, student: repo.StudentRecord): Promise<StudentState> {
  const doc = await repo.getDoc(student.id);
  const events = await repo.getEvents(student.id, task.id);
  // 제출 뒤: 교사가 보낸 피드백과 내 쓰기 과정 요약 (학생은 자기 것만 본다)
  let feedback: StudentState["feedback"] = null;
  let myProcess: StudentState["myProcess"] = null;
  if (doc.submittedAt) {
    const review = await repo.getReview(task.id, student.id);
    const fb = review.feedback;
    if (fb?.releasedAt) feedback = { items: fb.items, strength: fb.strength, source: fb.source, releasedAt: fb.releasedAt };
    const snapshots = await repo.getSnapshots(student.id, task.id);
    const m = computeMetrics({ snapshots, events, draftText: doc.draftText, finalText: doc.finalText, submittedAtMs: msSinceOpen(task, doc.submittedAt) });
    myProcess = {
      writingMs: m.activeMs,
      draftWords: m.draftWords,
      finalWords: m.finalWords,
      revisedSentences: m.changedSentences,
      deletedChars: m.deletedChars,
    };
  }
  const used = { "1": 0, "2": 0, "3": 0 };
  const aiLog: StudentState["aiLog"] = [];
  for (const e of events) {
    if (e.data.kind !== "ai") continue;
    aiLog.push({ stage: e.stage, tMs: e.tMs, exchange: e.data.exchange });
    if (e.stage <= 3) used[String(e.stage) as "1"]++;
  }
  return {
    task: {
      id: task.id,
      title: task.title,
      prompt: task.prompt,
      minWords: task.minWords,
      maxWords: task.maxWords,
      timeLimitMin: task.timeLimitMin,
      policy: task.policy,
      status: task.status,
      currentStage: task.currentStage,
      isDemo: task.isDemo,
      openedAt: task.openedAt,
    },
    me: { id: student.id, nickname: student.nickname, consented: student.consented },
    stage: doc.stage,
    planText: doc.planText,
    draftText: doc.draftText,
    finalText: doc.finalText,
    reflection: doc.reflection,
    submittedAt: doc.submittedAt,
    aiLog,
    aiRemaining: repo.remainingByStage(task.policy, used),
    aiAvailable: task.isDemo || writeAiAvailable(),
    feedback,
    myProcess,
    serverNow: new Date().toISOString(),
  };
}

// ---------- AI 도움 ----------

const inFlight = new Set<string>();

export async function coach(
  task: TaskDTO,
  student: repo.StudentRecord,
  input: { mode: Exclude<AiMode, "off">; question?: string },
): Promise<{ reply: CoachReply; source: Source; aiRemaining: Record<"1" | "2" | "3", number>; removed: number }> {
  if (!student.consented) throw new HttpError(403, "먼저 기록 안내를 읽고 동의해 주세요.", "consent_required");
  if (task.status !== "open")
    throw new HttpError(
      409,
      task.status === "draft" ? "선생님이 아직 쓰기를 시작하지 않았습니다." : "쓰기 평가가 마감되었습니다.",
      task.status === "draft" ? "not_open" : "task_closed",
    );
  const doc = await repo.getDoc(student.id);
  if (doc.submittedAt) throw new HttpError(409, "이미 제출했습니다.", "already_submitted");
  const stage = doc.stage;
  if (stage === 4) throw new HttpError(403, "점검·제출 단계에서는 AI 도움을 쓸 수 없습니다.", "mode_not_allowed");
  const key = String(stage) as "1" | "2" | "3";
  const sp = task.policy.stages[key];
  if (!sp.modes.includes(input.mode)) {
    throw new HttpError(403, `이 단계에서는 '${MODE_LABEL[input.mode]}' 도움이 허용되지 않습니다.`, "mode_not_allowed");
  }
  const question = (input.question ?? "").trim();
  if (input.mode === "words" && !question) throw new HttpError(400, "찾고 싶은 뜻을 한국어로 적어 주세요.", "question_required");
  const studentText = stage === 1 ? doc.planText : stage === 2 ? doc.draftText : doc.finalText;
  if (input.mode === "locate" && !studentText.trim()) throw new HttpError(400, "먼저 글을 조금 쓴 뒤 '문제 위치'를 요청해 주세요.", "empty_text");

  const provider = providerFor(task);
  if (!provider) throw new HttpError(503, "AI 도움이 연결되어 있지 않습니다. 이번 평가는 AI 없이 진행합니다.", "ai_unavailable");

  const perStudent = rateLimit(`wtcoach:${student.id}`, 10, 60_000);
  if (!perStudent.ok) throw tooMany(perStudent.retryAfterSec);
  const perTask = rateLimit(`wtcoach-task:${task.id}`, 120, 60_000);
  if (!perTask.ok) throw tooMany(perTask.retryAfterSec);
  if (inFlight.has(student.id)) throw new HttpError(409, "이전 요청을 처리하는 중입니다. 잠시만 기다려 주세요.", "in_flight");

  inFlight.add(student.id);
  try {
    const used = await repo.countAiByStage(student.id);
    const remainingBefore = repo.remainingByStage(task.policy, used);
    if (remainingBefore[key] <= 0) throw new HttpError(429, `이 단계의 AI 도움 횟수(${sp.maxRequests}회)를 모두 썼습니다.`, "ai_limit_reached");
    if (provider.name === "ai") {
      const perDay = Number(process.env.WRITE_AI_PER_DAY ?? 3000);
      if ((await repo.countRealAiLastDay()) >= perDay)
        throw new HttpError(429, "오늘 서비스 전체의 AI 도움 한도에 도달했습니다. AI 없이 계속 써 주세요.", "quota_day");
    }

    // 학생 이름·ID 는 보내지 않는다: 과제와 글만
    const ctx: CoachContext = {
      mode: input.mode,
      stage,
      gradeLabel: task.gradeLabel,
      taskPrompt: task.prompt,
      minWords: task.minWords,
      maxWords: task.maxWords,
      studentText,
      question,
    };
    let raw: CoachReply;
    try {
      raw = (await provider.coach(ctx)).reply;
    } catch (e) {
      if (e instanceof WriteAiError) {
        console.error("[writetrail] coach failed", e.message);
        throw new HttpError(502, e.userMessage, "ai_error");
      }
      throw e;
    }
    const guarded = guardCoach(raw, { studentText, prompt: task.prompt });
    if (!guarded.reply) {
      // 실패한 시도는 횟수를 쓰지 않는다
      throw new HttpError(422, "이번에는 규칙에 맞는 도움을 만들지 못했어요. 질문을 바꿔 다시 요청해 보세요. (횟수는 줄지 않았습니다)", "no_usable_help");
    }
    const source: Source = provider.name === "ai" ? "ai" : "mock";
    await repo.addAiEvent(task, student.id, stage, { mode: input.mode, request: question, reply: guarded.reply, source });
    const aiRemaining = { ...remainingBefore, [key]: remainingBefore[key] - 1 };
    return { reply: guarded.reply, source, aiRemaining, removed: guarded.removed };
  } finally {
    inFlight.delete(student.id);
  }
}

// ---------- 교사: 리포트 ----------

async function loadReportParts(task: TaskDTO, b: repo.StudentBundle) {
  const [snapshots, events] = await Promise.all([repo.getSnapshots(b.student.id, task.id), repo.getEvents(b.student.id, task.id)]);
  const submittedAtMs = msSinceOpen(task, b.doc.submittedAt);
  const input = { snapshots, events, draftText: b.doc.draftText, finalText: b.doc.finalText, submittedAtMs };
  const metrics = computeMetrics(input);
  const checkpoints = findCheckpoints({ ...input, policy: task.policy });
  return { snapshots, events, metrics, checkpoints };
}

function toRow(b: repo.StudentBundle, counts: { ai: number; away: number; paste: number } | undefined, checkpointCount: number): StudentRow {
  return {
    id: b.student.id,
    nickname: b.student.nickname,
    isSimulated: b.student.isSimulated,
    consented: b.student.consented,
    stage: b.doc.stage,
    words: repo.currentWords(b.doc),
    lastActiveAt: b.doc.updatedAt,
    submitted: Boolean(b.doc.submittedAt),
    aiCount: counts?.ai ?? 0,
    awayCount: counts?.away ?? 0,
    pasteCount: counts?.paste ?? 0,
    checkpointCount,
  };
}

export async function buildReport(task: TaskDTO, b: repo.StudentBundle, review?: Review): Promise<StudentReport> {
  const { snapshots, events, metrics, checkpoints } = await loadReportParts(task, b);
  const counts = {
    ai: events.filter((e) => e.data.kind === "ai").length,
    away: events.filter((e) => e.data.kind === "away").length,
    paste: events.filter((e) => e.data.kind === "paste" || e.data.kind === "paste_blocked").length,
  };
  checkpointCache.set(b.student.id, { key: "", at: Date.now(), count: checkpoints.length });
  return {
    task,
    student: toRow(b, counts, checkpoints.length),
    planText: b.doc.planText,
    draftText: b.doc.draftText,
    finalText: b.doc.finalText,
    reflection: b.doc.reflection,
    submittedAt: b.doc.submittedAt,
    snapshots,
    events,
    metrics,
    checkpoints,
    followUps: aiFollowUps(events, b.doc.finalText, { snapshots, draftText: b.doc.draftText }),
    review: review ?? (await repo.getReview(task.id, b.student.id)),
  };
}

export async function studentReport(task: TaskDTO, studentId: string): Promise<StudentReport> {
  const b = await repo.getStudentInTask(task.id, studentId);
  return buildReport(task, b);
}

/**
 * 진행 화면의 '확인 지점 수'는 학생 기록 전체가 필요해 비싸다.
 * 기록이 바뀐 학생만 다시 계산하고, 바뀌었어도 마지막 계산 후 20초가 안 지났으면 이전 값을 쓴다 (최대 20초 늦을 수 있음).
 */
const checkpointCache = new Map<string, { key: string; at: number; count: number }>();
const CHECKPOINT_STALE_MS = 20_000;

export async function teacherState(task: TaskDTO): Promise<TeacherTaskState> {
  const bundles = await repo.listStudents(task.id);
  const counts = await repo.eventCounts(task.id);
  const now = Date.now();
  const students: StudentRow[] = [];
  for (const b of bundles) {
    const c = counts.get(b.student.id);
    const key = `${c?.maxEventId ?? 0}:${c?.maxSnapId ?? 0}:${b.doc.submittedAt ?? ""}`;
    const cached = checkpointCache.get(b.student.id);
    let count: number;
    if (cached && (cached.key === key || now - cached.at < CHECKPOINT_STALE_MS)) {
      count = cached.count;
      if (cached.key !== key && cached.key === "") cached.key = key;
    } else {
      count = (await loadReportParts(task, b)).checkpoints.length;
      checkpointCache.set(b.student.id, { key, at: now, count });
    }
    students.push(toRow(b, c, count));
  }
  if (checkpointCache.size > 20_000) checkpointCache.clear();
  return { task, students, aiAvailable: writeAiAvailable(), serverNow: new Date().toISOString() };
}

export async function classSummary(task: TaskDTO): Promise<ClassSummary> {
  const bundles = await repo.listStudents(task.id);
  const reviews = await repo.getReviews(task.id);
  const reports: StudentReport[] = [];
  for (const b of bundles) reports.push(await buildReport(task, b, reviews.get(b.student.id)));
  return buildSummary(task, reports);
}

// ---------- 구술 확인 질문 ----------

export async function generateViva(task: TaskDTO, studentId: string): Promise<Review> {
  const b = await repo.getStudentInTask(task.id, studentId);
  const finalText = b.doc.finalText.trim() ? b.doc.finalText : b.doc.draftText;
  if (!finalText.trim()) throw new HttpError(400, "아직 글이 없어 구술 질문을 만들 수 없습니다.", "empty_text");

  let questions: { quote: string; question: string; lookFor: string }[] = [];
  let source: Source = "rule";
  // 데모 과제는 실제 AI 를 부르지 않는다 (규칙 기반)
  const provider = task.isDemo ? null : writeProvider();
  if (provider) {
    const rl = rateLimit(`wtviva:${task.id}`, 60, 60 * 60_000);
    if (!rl.ok) throw tooMany(rl.retryAfterSec);
    try {
      const out = await provider.viva({ taskPrompt: task.prompt, gradeLabel: task.gradeLabel, finalText, draftText: b.doc.draftText });
      questions = guardViva(out.questions, finalText);
      source = provider.name === "ai" ? "ai" : "mock";
    } catch (e) {
      if (!(e instanceof WriteAiError)) throw e;
      console.error("[writetrail] viva failed, using rules", e.message);
      questions = [];
    }
  }
  if (questions.length === 0) {
    questions = guardViva(ruleViva(finalText, b.doc.draftText), finalText);
    source = "rule";
  }
  const viva: VivaQuestion[] = questions.map((q) => ({ ...q, result: null, note: "" }));
  return repo.saveReview(task.id, studentId, { viva, vivaSource: source });
}

export async function saveReview(
  task: TaskDTO,
  studentId: string,
  input: {
    viva?: VivaQuestion[] | null;
    rubricScores?: Record<string, 1 | 2 | 3>;
    teacherNote?: string;
    feedback?: { items: LocateItem[]; strength: string } | null;
    feedbackRelease?: boolean;
  },
): Promise<Review> {
  const b = await repo.getStudentInTask(task.id, studentId);
  if (input.rubricScores) {
    const ids = new Set(task.rubric.map((c) => c.id));
    for (const k of Object.keys(input.rubricScores)) {
      if (!ids.has(k)) throw new HttpError(400, "루브릭에 없는 평가 기준입니다.", "bad_criterion");
    }
  }
  let feedback: SubmissionFeedback | null | undefined = undefined;
  if (input.feedback !== undefined || input.feedbackRelease !== undefined) {
    const cur = (await repo.getReview(task.id, studentId)).feedback;
    if (input.feedback === null) {
      feedback = null;
    } else {
      const base = cur;
      if (!base) throw new HttpError(409, "먼저 피드백 초안을 만들어 주세요.", "no_feedback");
      feedback = { ...base };
      if (input.feedback) {
        // 교사는 항목을 지우거나 힌트·잘한 점을 고칠 수 있다. 인용은 최종 글에 그대로 있어야 한다 (화면 표시 위치)
        const finalText = b.doc.finalText.trim() ? b.doc.finalText : b.doc.draftText;
        for (const it of input.feedback.items) {
          if (!it.quote || !finalText.includes(it.quote)) throw new HttpError(400, "피드백 인용이 학생 글에 없습니다.", "bad_quote");
        }
        feedback.items = input.feedback.items;
        feedback.strength = input.feedback.strength;
        feedback.editedByTeacher = true;
      }
      if (input.feedbackRelease === true) feedback.releasedAt = new Date().toISOString();
      if (input.feedbackRelease === false) feedback.releasedAt = null;
    }
  }
  return repo.saveReview(task.id, studentId, { viva: input.viva, rubricScores: input.rubricScores, teacherNote: input.teacherNote, feedback });
}

// ---------- 제출 후 피드백 (AI 초안 → 교사 확인 → 학생에게) ----------

/**
 * 제출한 최종 글에 대해 '다시 볼 곳' 초안을 만든다. 쓰는 동안의 AI 와 같은 '문제 위치만' 규칙과 코드 가드를 쓴다 (고친 문장 없음).
 * 학생에게는 교사가 보내야 보인다. 데모 과제는 실제 AI 대신 체험용 규칙 응답.
 */
export async function generateFeedback(task: TaskDTO, studentId: string): Promise<Review> {
  const b = await repo.getStudentInTask(task.id, studentId);
  if (!b.doc.submittedAt) throw new HttpError(409, "제출한 글에만 피드백 초안을 만들 수 있습니다.", "not_submitted");
  const finalText = b.doc.finalText.trim() ? b.doc.finalText : b.doc.draftText;
  const cur = (await repo.getReview(task.id, studentId)).feedback;
  if (cur?.releasedAt) throw new HttpError(409, "이미 학생에게 보낸 피드백입니다. 다시 만들려면 먼저 보내기를 취소해 주세요.", "already_released");
  const provider = providerFor(task);
  if (!provider) throw new HttpError(503, "AI가 연결되어 있지 않아 피드백 초안을 만들 수 없습니다. 교사 메모로 직접 남겨 주세요.", "ai_unavailable");
  const perTask = rateLimit(`wtfb:${task.id}`, 120, 60 * 60_000);
  if (!perTask.ok) throw tooMany(perTask.retryAfterSec);
  if (provider.name === "ai") {
    const perDay = rateLimit("wtfb-day", Number(process.env.WRITE_AI_PER_DAY ?? 3000), 24 * 60 * 60_000);
    if (!perDay.ok) throw new HttpError(429, "오늘 서비스 전체의 AI 사용 한도에 도달했습니다.", "quota_day");
  }
  let raw: CoachReply;
  try {
    raw = (
      await provider.coach({
        mode: "locate",
        stage: 3,
        gradeLabel: task.gradeLabel,
        taskPrompt: task.prompt,
        minWords: task.minWords,
        maxWords: task.maxWords,
        studentText: finalText,
        question: "",
      })
    ).reply;
  } catch (e) {
    if (e instanceof WriteAiError) {
      console.error("[writetrail] feedback failed", e.message);
      throw new HttpError(502, e.userMessage, "ai_error");
    }
    throw e;
  }
  const guarded = guardCoach(raw, { studentText: finalText, prompt: task.prompt });
  const reply = guarded.reply?.mode === "locate" ? guarded.reply : null;
  if (!reply) throw new HttpError(422, "이번에는 규칙에 맞는 피드백을 만들지 못했어요. 다시 시도하거나 직접 메모를 남겨 주세요.", "no_usable_help");
  const source: Source = provider.name === "ai" ? "ai" : "mock";
  return repo.saveReview(task.id, studentId, { feedback: { items: reply.items, strength: reply.strength, source, releasedAt: null, editedByTeacher: false } });
}

// ---------- 데모 ----------

const DEMO_ELAPSED_MS = 35 * 60_000;

export type DemoVariant = "no_ai" | "guided";

export async function createDemoTask(templateId?: string, variant: DemoVariant = "no_ai"): Promise<{ task: TaskDTO; teacherKey: string }> {
  // 가상 학급 글은 '교장 선생님께 보내는 이메일' 과제에만 준비되어 있다. 다른 id 는 무시한다.
  void templateId;
  const guided = variant === "guided";
  const tpl = getTemplate(DEFAULT_TEMPLATE_ID) ?? WRITE_TEMPLATES[0];
  if (!tpl) throw new HttpError(500, "데모 과제 틀이 없습니다.", "no_template");
  const sims = buildDemoClass(tpl.id, { aiDuringWriting: guided });
  const openedAt = new Date(Date.now() - DEMO_ELAPSED_MS);
  const { task, teacherKey } = await repo.createTask(
    {
      title: guided ? `[가상 학급 · AI 도움 일부 허용] ${tpl.title}` : `[가상 학급] ${tpl.title}`,
      prompt: tpl.prompt,
      gradeLabel: tpl.gradeLabel,
      minWords: tpl.minWords,
      maxWords: tpl.maxWords,
      // 가상 학급은 35분 전에 열렸다. 체험하러 들어온 사람이 '시간 지남'을 보지 않도록 여유를 둔다.
      timeLimitMin: tpl.timeLimitMin + 15,
      rubric: tpl.rubric,
      policy: guided ? GUIDED_AI_POLICY : NO_AI_POLICY,
    },
    // 방문자가 학생으로 직접 참여해 써 볼 수 있도록 열린 상태, 모든 단계 열림
    { isDemo: true, status: "open", currentStage: 4, openedAt },
  );
  await repo.insertSimulatedStudents(
    task,
    sims.map((s) => ({
      nickname: s.nickname,
      planText: s.planText,
      draftText: s.draftText,
      finalText: s.finalText,
      reflection: s.reflection,
      snapshots: s.snapshots,
      events: s.events,
      submitted: s.submitted,
      submittedAtMs: s.submittedAtMs,
      review: s.review ?? null,
    })),
    DEMO_ELAPSED_MS,
  );
  return { task, teacherKey };
}
