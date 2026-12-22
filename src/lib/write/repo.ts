import "server-only";
import { getDb, type Db } from "../db";
import { HttpError } from "../http";
import { hashSecret, isUuid, newId, newJoinCode, newSecret, nicknameKey, secretMatches } from "../security";
import { MAX_SNAPSHOTS_PER_STUDENT } from "./policy";
import { countWords } from "./text";
import type {
  AiExchange,
  AiPolicy,
  EventData,
  Review,
  RubricCriterion,
  Snapshot,
  Source,
  SubmissionFeedback,
  Stage,
  SyncInput,
  TaskDTO,
  TaskStatus,
  TrailEvent,
  VivaQuestion,
} from "./types";

// 쓰기 발자국 데이터 접근. 모든 조회는 task_id 로 범위를 제한한다.

type Row = Record<string, unknown>;
type Q = Db["query"];
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
const parseJson = <T>(v: unknown, fallback: T): T => {
  if (v === null || v === undefined) return fallback;
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return fallback;
    }
  }
  return v as T;
};

/** 클라이언트가 보낸 경과 ms 를 서버 기준값의 ±10초 안에서만 받아들인다 */
export const CLIENT_T_TOLERANCE_MS = 10_000;
/** 버퍼에 쌓였다 늦게 온 사건(화면 이탈 등)은 최대 60초 전까지 받아들인다 */
export const EVENT_T_BACKLOG_MS = 60_000;
/** 학생 한 명의 사건 기록 상한 (남용 방지) */
export const MAX_EVENTS_PER_STUDENT = 3_000;
export const MAX_STUDENTS_PER_TASK = 80;

export function toTask(r: Row): TaskDTO {
  return {
    id: r.id as string,
    joinCode: r.join_code as string,
    title: r.title as string,
    prompt: r.prompt as string,
    gradeLabel: r.grade_label as string,
    minWords: Number(r.min_words),
    maxWords: Number(r.max_words),
    timeLimitMin: Number(r.time_limit_min),
    rubric: parseJson<RubricCriterion[]>(r.rubric, []),
    policy: parseJson<AiPolicy>(r.policy, {
      stages: { "1": { modes: [], maxRequests: 0 }, "2": { modes: [], maxRequests: 0 }, "3": { modes: [], maxRequests: 0 } },
      paste: "block",
    }),
    status: r.status as TaskStatus,
    currentStage: Number(r.current_stage) as Stage,
    isDemo: Boolean(r.is_demo),
    createdAt: iso(r.created_at)!,
    openedAt: iso(r.opened_at),
    closedAt: iso(r.closed_at),
  };
}

export interface StudentRecord {
  id: string;
  taskId: string;
  nickname: string;
  consented: boolean;
  isSimulated: boolean;
  createdAt: string;
}
function toStudent(r: Row): StudentRecord {
  return {
    id: r.id as string,
    taskId: r.task_id as string,
    nickname: r.nickname as string,
    consented: Boolean(r.consented_at),
    isSimulated: Boolean(r.is_simulated),
    createdAt: iso(r.created_at)!,
  };
}

export interface DocRecord {
  stage: Stage;
  planText: string;
  draftText: string;
  finalText: string;
  reflection: string;
  submittedAt: string | null;
  updatedAt: string | null;
}
function toDoc(r: Row | undefined): DocRecord {
  if (!r) return { stage: 1, planText: "", draftText: "", finalText: "", reflection: "", submittedAt: null, updatedAt: null };
  return {
    stage: Number(r.stage) as Stage,
    planText: (r.plan_text as string) ?? "",
    draftText: (r.draft_text as string) ?? "",
    finalText: (r.final_text as string) ?? "",
    reflection: (r.reflection as string) ?? "",
    submittedAt: iso(r.submitted_at),
    updatedAt: iso(r.updated_at),
  };
}

function toEvent(r: Row): TrailEvent {
  const data = parseJson<Record<string, unknown>>(r.data, {});
  return { tMs: Number(r.t_ms), stage: Number(r.stage) as Stage, data: { ...data, kind: r.kind } as unknown as EventData };
}
function toSnapshot(r: Row): Snapshot {
  return { tMs: Number(r.t_ms), stage: Number(r.stage) as Stage, text: r.text as string };
}
function toReview(r: Row | undefined): Review {
  if (!r) return { viva: null, vivaSource: null, rubricScores: {}, teacherNote: "", feedback: null, updatedAt: null };
  return {
    viva: parseJson<VivaQuestion[] | null>(r.viva, null),
    vivaSource: (r.viva_source as Source) ?? null,
    rubricScores: parseJson<Record<string, 1 | 2 | 3>>(r.rubric_scores, {}),
    teacherNote: (r.teacher_note as string) ?? "",
    feedback: parseJson<SubmissionFeedback | null>(r.feedback, null),
    updatedAt: iso(r.updated_at),
  };
}

function isUniqueViolation(e: unknown, hint: string): boolean {
  const err = e as { code?: string; message?: string; constraint?: string; detail?: string };
  if (err?.code !== "23505") return false;
  return [err.constraint, err.message, err.detail].some((s) => s?.includes(hint));
}

// ---------- 인증 ----------

const FORBIDDEN = "이 쓰기 평가를 관리할 권한이 없습니다. 관리 링크로 다시 접속해 주세요.";

/** 교사 관리 키 검증. 없는 과제와 권한 없음을 같은 응답으로 돌려준다. */
export async function requireWriteTeacher(taskId: string, teacherKey: string | null): Promise<TaskDTO> {
  if (!isUuid(taskId) || !teacherKey || teacherKey.length > 200) throw new HttpError(403, FORBIDDEN, "forbidden");
  const db = await getDb();
  const row = (await db.query("SELECT * FROM wt_tasks WHERE id=$1", [taskId]))[0];
  if (!row || !secretMatches(teacherKey, row.teacher_key_hash as string)) throw new HttpError(403, FORBIDDEN, "forbidden");
  return toTask(row);
}

export async function requireWriteStudent(token: string | null): Promise<{ student: StudentRecord; task: TaskDTO }> {
  if (!token || token.length > 200) throw new HttpError(401, "참여 정보가 없습니다. 참여 코드를 다시 입력해 주세요.", "no_participant");
  const db = await getDb();
  const row = (await db.query("SELECT * FROM wt_students WHERE token_hash=$1", [hashSecret(token)]))[0];
  if (!row) throw new HttpError(401, "참여 정보가 만료되었습니다. 참여 코드를 다시 입력해 주세요.", "no_participant");
  const task = (await db.query("SELECT * FROM wt_tasks WHERE id=$1", [row.task_id]))[0];
  if (!task) throw new HttpError(401, "쓰기 평가가 삭제되었습니다.", "no_participant");
  return { student: toStudent(row), task: toTask(task) };
}

// ---------- 과제 ----------

export interface NewTask {
  title: string;
  prompt: string;
  gradeLabel: string;
  minWords: number;
  maxWords: number;
  timeLimitMin: number;
  rubric: RubricCriterion[];
  policy: AiPolicy;
}

/** ClassLens 수업(lessons)과 쓰기 과제(wt_tasks) 모두에서 쓰이지 않는 참여 코드 */
async function freeJoinCode(q: Q): Promise<string | null> {
  for (let i = 0; i < 8; i++) {
    const code = newJoinCode();
    const clash = await q("SELECT 1 FROM lessons WHERE join_code=$1 UNION ALL SELECT 1 FROM wt_tasks WHERE join_code=$1", [code]);
    if (!clash.length) return code;
  }
  return null;
}

export async function createTask(
  input: NewTask,
  opts: { isDemo?: boolean; status?: TaskStatus; currentStage?: Stage; openedAt?: Date | null } = {},
): Promise<{ task: TaskDTO; teacherKey: string }> {
  const db = await getDb();
  const teacherKey = newSecret();
  const id = newId();
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = await freeJoinCode(db.query);
    if (!code) break;
    try {
      await db.query(
        `INSERT INTO wt_tasks (id, join_code, teacher_key_hash, title, prompt, grade_label, min_words, max_words, time_limit_min, rubric, policy, status, current_stage, is_demo, opened_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [
          id,
          code,
          hashSecret(teacherKey),
          input.title,
          input.prompt,
          input.gradeLabel,
          input.minWords,
          input.maxWords,
          input.timeLimitMin,
          JSON.stringify(input.rubric),
          JSON.stringify(input.policy),
          opts.status ?? "draft",
          opts.currentStage ?? 1,
          Boolean(opts.isDemo),
          opts.openedAt ? opts.openedAt.toISOString() : null,
        ],
      );
      return { task: await getTask(id), teacherKey };
    } catch (e) {
      if (isUniqueViolation(e, "join_code")) continue;
      throw e;
    }
  }
  throw new HttpError(503, "참여 코드를 만들지 못했습니다. 다시 시도해 주세요.", "code_exhausted");
}

export async function getTask(taskId: string): Promise<TaskDTO> {
  const db = await getDb();
  const row = (await db.query("SELECT * FROM wt_tasks WHERE id=$1", [taskId]))[0];
  if (!row) throw new HttpError(404, "쓰기 평가를 찾을 수 없습니다.", "not_found");
  return toTask(row);
}

async function touchTask(q: Q, taskId: string) {
  await q("UPDATE wt_tasks SET last_activity_at=now() WHERE id=$1", [taskId]);
}

/** 시작·마감·단계 열기. draft → open → closed (closed → open 다시 열기 허용) */
export async function updateTask(task: TaskDTO, patch: { status?: "open" | "closed"; currentStage?: Stage }): Promise<TaskDTO> {
  const db = await getDb();
  await db.tx(async (q) => {
    if (patch.status === "open") {
      await q("UPDATE wt_tasks SET status='open', opened_at=COALESCE(opened_at, now()), closed_at=NULL WHERE id=$1", [task.id]);
    } else if (patch.status === "closed") {
      if (task.status === "draft") throw new HttpError(409, "아직 시작하지 않은 쓰기 평가는 마감할 수 없습니다.", "not_started");
      await q("UPDATE wt_tasks SET status='closed', closed_at=COALESCE(closed_at, now()) WHERE id=$1", [task.id]);
    }
    if (patch.currentStage !== undefined) {
      await q("UPDATE wt_tasks SET current_stage=$2 WHERE id=$1", [task.id, patch.currentStage]);
    }
    await touchTask(q, task.id);
  });
  return getTask(task.id);
}

export async function deleteTask(taskId: string): Promise<void> {
  const db = await getDb();
  await db.query("DELETE FROM wt_tasks WHERE id=$1", [taskId]);
}

/** 이 서버 기준 과제 경과 ms (openedAt 없으면 0) */
export function serverElapsedMs(task: Pick<TaskDTO, "openedAt">, now = Date.now()): number {
  if (!task.openedAt) return 0;
  return Math.max(0, now - new Date(task.openedAt).getTime());
}

/** 클라이언트 tMs 를 서버 기준 [server - backlog, server + 10s] 범위로 보정 */
export function clampClientT(clientT: number | undefined, serverT: number, backlogMs = CLIENT_T_TOLERANCE_MS): number {
  if (clientT === undefined || !Number.isFinite(clientT)) return serverT;
  const lo = Math.max(0, serverT - backlogMs);
  const hi = serverT + CLIENT_T_TOLERANCE_MS;
  return Math.round(Math.min(hi, Math.max(lo, clientT)));
}

// ---------- 학생 참여 ----------

export async function joinTask(code: string, nickname: string) {
  const db = await getDb();
  const task = (await db.query("SELECT id, status FROM wt_tasks WHERE join_code=$1", [code]))[0];
  if (!task) {
    const lesson = await db.query("SELECT 1 FROM lessons WHERE join_code=$1", [code]);
    if (lesson.length)
      throw new HttpError(404, "이 코드는 쓰기 평가가 아니라 ClassLens 수업 코드입니다. ClassLens 참여 화면에서 입력해 주세요.", "classlens_code");
    throw new HttpError(404, "참여 코드를 찾을 수 없습니다. 선생님 화면의 6자리 숫자를 다시 확인해 주세요.", "bad_code");
  }
  if (task.status === "closed") throw new HttpError(403, "이 쓰기 평가는 마감되었습니다.", "task_closed");
  const n = (await db.query<{ n: number }>("SELECT COUNT(*)::int AS n FROM wt_students WHERE task_id=$1", [task.id]))[0]!.n;
  if (Number(n) >= MAX_STUDENTS_PER_TASK) throw new HttpError(403, `참여 인원(최대 ${MAX_STUDENTS_PER_TASK}명)이 가득 찼습니다.`, "full");
  const token = newSecret();
  const id = newId();
  try {
    await db.tx(async (q) => {
      await q("INSERT INTO wt_students (id, task_id, nickname, nickname_key, token_hash) VALUES ($1,$2,$3,$4,$5)", [
        id,
        task.id,
        nickname,
        nicknameKey(nickname),
        hashSecret(token),
      ]);
      await q("INSERT INTO wt_docs (student_id, task_id) VALUES ($1,$2)", [id, task.id]);
      await touchTask(q, task.id as string);
    });
  } catch (e) {
    if (isUniqueViolation(e, "nickname"))
      throw new HttpError(409, "같은 이름(별명)이 이미 참여 중입니다. 번호를 붙이는 등 다른 이름을 입력해 주세요.", "nickname_taken");
    throw e;
  }
  return { token, studentId: id, taskId: task.id as string };
}

export async function consent(studentId: string): Promise<void> {
  const db = await getDb();
  await db.query("UPDATE wt_students SET consented_at=COALESCE(consented_at, now()) WHERE id=$1", [studentId]);
}

export async function getDoc(studentId: string): Promise<DocRecord> {
  const db = await getDb();
  return toDoc((await db.query("SELECT * FROM wt_docs WHERE student_id=$1", [studentId]))[0]);
}

export async function getEvents(studentId: string, taskId: string): Promise<TrailEvent[]> {
  const db = await getDb();
  return (await db.query("SELECT * FROM wt_events WHERE student_id=$1 AND task_id=$2 ORDER BY t_ms, id", [studentId, taskId])).map(toEvent);
}
export async function getSnapshots(studentId: string, taskId: string): Promise<Snapshot[]> {
  const db = await getDb();
  return (await db.query("SELECT stage, t_ms, text FROM wt_snapshots WHERE student_id=$1 AND task_id=$2 ORDER BY t_ms, id", [studentId, taskId])).map(
    toSnapshot,
  );
}
export async function countAiByStage(studentId: string): Promise<Record<"1" | "2" | "3", number>> {
  const db = await getDb();
  const rows = await db.query<{ stage: number; n: number }>(
    "SELECT stage, COUNT(*)::int AS n FROM wt_events WHERE student_id=$1 AND kind='ai' GROUP BY stage",
    [studentId],
  );
  const out = { "1": 0, "2": 0, "3": 0 };
  for (const r of rows) if (["1", "2", "3"].includes(String(r.stage))) out[String(r.stage) as "1"] = Number(r.n);
  return out;
}

export function remainingByStage(policy: AiPolicy, used: Record<"1" | "2" | "3", number>): Record<"1" | "2" | "3", number> {
  const out = { "1": 0, "2": 0, "3": 0 };
  for (const k of ["1", "2", "3"] as const) {
    const sp = policy.stages[k];
    out[k] = sp.modes.length ? Math.max(0, sp.maxRequests - used[k]) : 0;
  }
  return out;
}

// ---------- 동기화 ----------

function requireWritable(task: TaskDTO, student: StudentRecord, doc: DocRecord) {
  if (!student.consented) throw new HttpError(403, "먼저 기록 안내를 읽고 동의해 주세요.", "consent_required");
  if (task.status === "draft") throw new HttpError(409, "선생님이 아직 쓰기를 시작하지 않았습니다.", "not_open");
  if (task.status === "closed") throw new HttpError(409, "쓰기 평가가 마감되었습니다. 더 이상 고칠 수 없습니다.", "task_closed");
  if (doc.submittedAt) throw new HttpError(409, "이미 제출했습니다. 제출한 글은 고칠 수 없습니다.", "already_submitted");
}

/**
 * 단계 이동 규칙:
 * - 교사가 연 단계(currentStage)까지만 갈 수 있다 (이미 그보다 앞에 있으면 그 단계 유지는 허용).
 * - 앞으로는 한 번에 한 단계씩. 뒤로는 4(점검) → 3(고쳐쓰기)만 허용 (초안·구상으로 되돌아가 초안을 바꾸면 비교가 무의미해진다).
 */
export function checkStageMove(from: Stage, to: Stage, currentStage: Stage): string | null {
  if (to === from) return null;
  if (to > from) {
    if (to - from > 1) return "단계를 건너뛸 수 없습니다.";
    if (to > currentStage) return "선생님이 아직 이 단계를 열지 않았습니다.";
    return null;
  }
  if (from === 4 && to === 3) return null;
  return "이전 단계로 돌아갈 수 없습니다.";
}

export async function sync(task: TaskDTO, student: StudentRecord, input: SyncInput): Promise<{ stage: Stage; snapshotStored: boolean; eventsStored: number }> {
  const db = await getDb();
  return db.tx(async (q) => {
    const docRow = (await q("SELECT * FROM wt_docs WHERE student_id=$1 AND task_id=$2 FOR UPDATE", [student.id, task.id]))[0];
    const doc = toDoc(docRow);
    requireWritable(task, student, doc);
    const serverT = serverElapsedMs(task);
    const to = input.stage;
    const err = checkStageMove(doc.stage, to, task.currentStage);
    if (err) throw new HttpError(403, err, "stage_locked");

    // 텍스트: 이동 후 단계에서 고칠 수 있는 글만 반영 (나머지는 무시)
    let plan = doc.planText;
    let draft = doc.draftText;
    let final = doc.finalText;
    if (to <= 2 && input.planText !== undefined) plan = input.planText;
    if (to === 2 && input.draftText !== undefined) draft = input.draftText;
    if (to >= 3) {
      if (input.finalText !== undefined) final = input.finalText;
      else if (!final && doc.stage === 2) final = draft; // 고쳐쓰기는 초안을 이어서 고친다
    }

    if (to !== doc.stage) {
      await q("INSERT INTO wt_events (student_id, task_id, stage, t_ms, kind, data) VALUES ($1,$2,$3,$4,'stage',$5)", [
        student.id,
        task.id,
        to,
        serverT,
        JSON.stringify({ from: doc.stage, to }),
      ]);
    }
    await q("UPDATE wt_docs SET stage=$2, plan_text=$3, draft_text=$4, final_text=$5, updated_at=now() WHERE student_id=$1", [
      student.id,
      to,
      plan,
      draft,
      final,
    ]);

    // 사건: 클라이언트가 보낸 단계 이동 기록은 서버가 직접 남기므로 무시한다
    const evCount = Number((await q("SELECT COUNT(*)::int AS n FROM wt_events WHERE student_id=$1", [student.id]))[0]!.n);
    let eventsStored = 0;
    for (const ev of input.events ?? []) {
      if (ev.data.kind === "stage") continue;
      if (evCount + eventsStored >= MAX_EVENTS_PER_STUDENT) break;
      const { kind, ...data } = ev.data;
      await q("INSERT INTO wt_events (student_id, task_id, stage, t_ms, kind, data) VALUES ($1,$2,$3,$4,$5,$6)", [
        student.id,
        task.id,
        to,
        clampClientT(ev.tMs, serverT, EVENT_T_BACKLOG_MS),
        kind,
        JSON.stringify(data),
      ]);
      eventsStored++;
    }

    // 스냅숏: 직전 것과 같으면 저장하지 않는다. 상한에 닿으면 오래된 것을 하나 걸러 하나씩 지워 절반으로 줄인다
    let snapshotStored = false;
    if (input.snapshot) {
      const last = (await q("SELECT stage, text FROM wt_snapshots WHERE student_id=$1 ORDER BY id DESC LIMIT 1", [student.id]))[0];
      if (!last || last.text !== input.snapshot.text || Number(last.stage) !== to) {
        const n = Number((await q("SELECT COUNT(*)::int AS n FROM wt_snapshots WHERE student_id=$1", [student.id]))[0]!.n);
        if (n >= MAX_SNAPSHOTS_PER_STUDENT) await thinSnapshots(q, student.id);
        await q("INSERT INTO wt_snapshots (student_id, task_id, stage, t_ms, text) VALUES ($1,$2,$3,$4,$5)", [
          student.id,
          task.id,
          to,
          clampClientT(input.snapshot.tMs, serverT),
          input.snapshot.text,
        ]);
        snapshotStored = true;
      }
    }
    await touchTask(q, task.id);
    return { stage: to, snapshotStored, eventsStored };
  });
}

/**
 * 스냅숏 상한 처리: 가장 최근 100개는 그대로 두고, 그보다 오래된 것은 하나 걸러 하나씩 지운다.
 * 단계가 바뀌는 지점(각 단계의 첫 스냅숏)은 남긴다. 재생은 거칠어지지만 전체 흐름과 큰 증가는 남는다.
 */
async function thinSnapshots(q: Q, studentId: string) {
  await q(
    `DELETE FROM wt_snapshots WHERE id IN (
       SELECT id FROM (
         SELECT id, stage,
                ROW_NUMBER() OVER (ORDER BY id DESC) AS from_end,
                ROW_NUMBER() OVER (ORDER BY id) AS rn,
                LAG(stage) OVER (ORDER BY id) AS prev_stage
         FROM wt_snapshots WHERE student_id=$1
       ) s
       WHERE s.from_end > 100 AND s.rn % 2 = 0 AND s.prev_stage = s.stage
     )`,
    [studentId],
  );
}

export async function submit(task: TaskDTO, student: StudentRecord, reflection: string): Promise<void> {
  const db = await getDb();
  await db.tx(async (q) => {
    const doc = toDoc((await q("SELECT * FROM wt_docs WHERE student_id=$1 AND task_id=$2 FOR UPDATE", [student.id, task.id]))[0]);
    requireWritable(task, student, doc);
    if (task.currentStage < 4) throw new HttpError(403, "선생님이 아직 제출 단계를 열지 않았습니다.", "stage_locked");
    if (doc.stage < 3) throw new HttpError(403, "고쳐쓰기 단계를 거친 뒤 제출할 수 있습니다.", "stage_locked");
    const final = doc.finalText.trim() ? doc.finalText : doc.draftText;
    if (!final.trim()) throw new HttpError(400, "제출할 글이 없습니다.", "empty_text");
    const t = serverElapsedMs(task);
    if (doc.stage !== 4) {
      await q("INSERT INTO wt_events (student_id, task_id, stage, t_ms, kind, data) VALUES ($1,$2,4,$3,'stage',$4)", [
        student.id,
        task.id,
        t,
        JSON.stringify({ from: doc.stage, to: 4 }),
      ]);
    }
    await q("INSERT INTO wt_events (student_id, task_id, stage, t_ms, kind, data) VALUES ($1,$2,4,$3,'submit','{}'::jsonb)", [student.id, task.id, t]);
    await q("UPDATE wt_docs SET stage=4, final_text=$2, reflection=$3, submitted_at=now(), updated_at=now() WHERE student_id=$1", [
      student.id,
      final,
      reflection,
    ]);
    await touchTask(q, task.id);
  });
}

export async function addAiEvent(task: TaskDTO, studentId: string, stage: Stage, exchange: AiExchange): Promise<number> {
  const db = await getDb();
  const t = serverElapsedMs(task);
  await db.query("INSERT INTO wt_events (student_id, task_id, stage, t_ms, kind, data) VALUES ($1,$2,$3,$4,'ai',$5)", [
    studentId,
    task.id,
    stage,
    t,
    JSON.stringify({ exchange }),
  ]);
  await db.query("UPDATE wt_tasks SET last_activity_at=now() WHERE id=$1", [task.id]);
  return t;
}

/** 서비스 전체에서 최근 24시간 실제 AI 사용 횟수 (비용 보호) */
export async function countRealAiLastDay(): Promise<number> {
  const db = await getDb();
  return Number(
    (
      await db.query<{ n: number }>(
        "SELECT COUNT(*)::int AS n FROM wt_events WHERE kind='ai' AND created_at > now() - interval '24 hours' AND data->'exchange'->>'source' = 'ai'",
      )
    )[0]!.n,
  );
}

// ---------- 교사 조회 ----------

export interface StudentBundle {
  student: StudentRecord;
  doc: DocRecord;
}

export async function listStudents(taskId: string): Promise<StudentBundle[]> {
  const db = await getDb();
  const rows = await db.query(
    `SELECT s.*, d.stage, d.plan_text, d.draft_text, d.final_text, d.reflection, d.submitted_at, d.updated_at
     FROM wt_students s LEFT JOIN wt_docs d ON d.student_id=s.id
     WHERE s.task_id=$1 ORDER BY s.created_at, s.nickname`,
    [taskId],
  );
  return rows.map((r) => ({ student: toStudent(r), doc: toDoc(r.stage === null || r.stage === undefined ? undefined : r) }));
}

/** 학생별 사건 개수 (교사 진행 화면용, 가벼운 집계) */
export async function eventCounts(taskId: string): Promise<Map<string, { ai: number; away: number; paste: number; maxEventId: number; maxSnapId: number }>> {
  const db = await getDb();
  const rows = await db.query<{ student_id: string; ai: number; away: number; paste: number; max_id: number }>(
    `SELECT student_id,
            COUNT(*) FILTER (WHERE kind='ai')::int AS ai,
            COUNT(*) FILTER (WHERE kind='away')::int AS away,
            COUNT(*) FILTER (WHERE kind IN ('paste','paste_blocked'))::int AS paste,
            COALESCE(MAX(id),0)::bigint AS max_id
     FROM wt_events WHERE task_id=$1 GROUP BY student_id`,
    [taskId],
  );
  const snaps = await db.query<{ student_id: string; max_id: number }>(
    "SELECT student_id, COALESCE(MAX(id),0)::bigint AS max_id FROM wt_snapshots WHERE task_id=$1 GROUP BY student_id",
    [taskId],
  );
  const out = new Map<string, { ai: number; away: number; paste: number; maxEventId: number; maxSnapId: number }>();
  for (const r of rows) out.set(r.student_id, { ai: Number(r.ai), away: Number(r.away), paste: Number(r.paste), maxEventId: Number(r.max_id), maxSnapId: 0 });
  for (const s of snaps) {
    const cur = out.get(s.student_id) ?? { ai: 0, away: 0, paste: 0, maxEventId: 0, maxSnapId: 0 };
    cur.maxSnapId = Number(s.max_id);
    out.set(s.student_id, cur);
  }
  return out;
}

export async function getStudentInTask(taskId: string, studentId: string): Promise<StudentBundle> {
  if (!isUuid(studentId)) throw new HttpError(404, "학생을 찾을 수 없습니다.", "not_found");
  const db = await getDb();
  const r = (
    await db.query(
      `SELECT s.*, d.stage, d.plan_text, d.draft_text, d.final_text, d.reflection, d.submitted_at, d.updated_at
       FROM wt_students s LEFT JOIN wt_docs d ON d.student_id=s.id WHERE s.id=$1 AND s.task_id=$2`,
      [studentId, taskId],
    )
  )[0];
  if (!r) throw new HttpError(404, "학생을 찾을 수 없습니다.", "not_found");
  return { student: toStudent(r), doc: toDoc(r.stage === null || r.stage === undefined ? undefined : r) };
}

export async function getReview(taskId: string, studentId: string): Promise<Review> {
  const db = await getDb();
  return toReview((await db.query("SELECT * FROM wt_reviews WHERE student_id=$1 AND task_id=$2", [studentId, taskId]))[0]);
}
export async function getReviews(taskId: string): Promise<Map<string, Review>> {
  const db = await getDb();
  const rows = await db.query("SELECT * FROM wt_reviews WHERE task_id=$1", [taskId]);
  return new Map(rows.map((r) => [r.student_id as string, toReview(r)]));
}

export async function saveReview(
  taskId: string,
  studentId: string,
  patch: {
    viva?: VivaQuestion[] | null;
    vivaSource?: Source | null;
    rubricScores?: Record<string, 1 | 2 | 3>;
    teacherNote?: string;
    feedback?: SubmissionFeedback | null;
  },
): Promise<Review> {
  const db = await getDb();
  const cur = await getReview(taskId, studentId);
  const next = {
    viva: patch.viva !== undefined ? patch.viva : cur.viva,
    vivaSource: patch.vivaSource !== undefined ? patch.vivaSource : patch.viva === null ? null : cur.vivaSource,
    rubricScores: patch.rubricScores ?? cur.rubricScores,
    teacherNote: patch.teacherNote ?? cur.teacherNote,
    feedback: patch.feedback !== undefined ? patch.feedback : cur.feedback,
  };
  await db.query(
    `INSERT INTO wt_reviews (student_id, task_id, viva, viva_source, rubric_scores, teacher_note, feedback, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,now())
     ON CONFLICT (student_id) DO UPDATE SET viva=EXCLUDED.viva, viva_source=EXCLUDED.viva_source, rubric_scores=EXCLUDED.rubric_scores, teacher_note=EXCLUDED.teacher_note, feedback=EXCLUDED.feedback, updated_at=now()`,
    [
      studentId,
      taskId,
      next.viva === null ? null : JSON.stringify(next.viva),
      next.vivaSource,
      JSON.stringify(next.rubricScores),
      next.teacherNote,
      next.feedback === null ? null : JSON.stringify(next.feedback),
    ],
  );
  await db.query("UPDATE wt_tasks SET last_activity_at=now() WHERE id=$1", [taskId]);
  return getReview(taskId, studentId);
}

/** 현재 단계 글의 단어 수 */
export function currentWords(doc: DocRecord): number {
  return countWords(doc.stage >= 3 ? doc.finalText || doc.draftText : doc.stage === 2 ? doc.draftText : doc.planText);
}

// ---------- 데모 일괄 입력 ----------

export interface SimStudent {
  nickname: string;
  planText: string;
  draftText: string;
  finalText: string;
  reflection: string;
  snapshots: Snapshot[];
  events: TrailEvent[];
  submitted: boolean;
  /** 제출 시각 (과제 시작 후 경과 ms). 없으면 마지막 기록 시각 */
  submittedAtMs?: number | null;
  review?: Partial<Review> | null;
}

/** 가상 학생을 한 번에 넣는다 (데모 전용). 모든 AI 사건의 source 는 precomputed 로 강제한다. */
export async function insertSimulatedStudents(task: TaskDTO, sims: SimStudent[], maxT: number): Promise<void> {
  const db = await getDb();
  const openedAt = task.openedAt ? new Date(task.openedAt).getTime() : Date.now();
  const clampT = (t: number) => Math.max(0, Math.min(maxT, Math.round(t)));
  await db.tx(async (q) => {
    for (const s of sims) {
      const id = newId();
      const lastT = Math.max(0, ...s.snapshots.map((x) => clampT(x.tMs)), ...s.events.map((e) => clampT(e.tMs)));
      const submittedAt = s.submitted ? new Date(openedAt + clampT(s.submittedAtMs ?? lastT)).toISOString() : null;
      await q(
        "INSERT INTO wt_students (id, task_id, nickname, nickname_key, token_hash, consented_at, is_simulated, created_at) VALUES ($1,$2,$3,$4,$5,$6,TRUE,$6)",
        [id, task.id, s.nickname, nicknameKey(s.nickname), hashSecret(newSecret()), new Date(openedAt).toISOString()],
      );
      const stage = s.submitted ? 4 : Math.max(1, ...s.snapshots.map((x) => x.stage));
      await q(
        "INSERT INTO wt_docs (student_id, task_id, stage, plan_text, draft_text, final_text, reflection, submitted_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        [id, task.id, stage, s.planText, s.draftText, s.finalText, s.reflection, submittedAt, new Date(openedAt + lastT).toISOString()],
      );
      await bulkInsert(
        q,
        "wt_snapshots",
        ["student_id", "task_id", "stage", "t_ms", "text"],
        s.snapshots.slice(-MAX_SNAPSHOTS_PER_STUDENT).map((x) => [id, task.id, x.stage, clampT(x.tMs), x.text]),
      );
      await bulkInsert(
        q,
        "wt_events",
        ["student_id", "task_id", "stage", "t_ms", "kind", "data"],
        s.events.map((e) => {
          const { kind, ...rest } = e.data as EventData & Record<string, unknown>;
          let data: Record<string, unknown> = rest;
          if (kind === "ai") {
            const ex = (e.data as { exchange: AiExchange }).exchange;
            data = { exchange: { ...ex, source: "precomputed" } };
          }
          return [id, task.id, e.stage, clampT(e.tMs), kind, JSON.stringify(data)];
        }),
      );
      if (s.review) {
        const r = s.review;
        await q(
          "INSERT INTO wt_reviews (student_id, task_id, viva, viva_source, rubric_scores, teacher_note, feedback, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,now())",
          [
            id,
            task.id,
            r.viva ? JSON.stringify(r.viva) : null,
            r.viva ? "precomputed" : null,
            JSON.stringify(r.rubricScores ?? {}),
            r.teacherNote ?? "",
            // 가상 학급의 제출 후 피드백은 미리 써 둔 것 (source 강제)
            r.feedback ? JSON.stringify({ ...r.feedback, source: "precomputed" }) : null,
          ],
        );
      }
    }
  });
}

async function bulkInsert(q: Q, table: string, cols: string[], rows: unknown[][]) {
  const CHUNK = 200;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const params: unknown[] = [];
    const values = chunk.map((r) => `(${r.map((v) => (params.push(v), `$${params.length}`)).join(",")})`).join(",");
    await q(`INSERT INTO ${table} (${cols.join(",")}) VALUES ${values}`, params);
  }
}
