/**
 * 쓰기 발자국 체험판용 저장소: 실제 서비스의 src/lib/write/repo.ts 와 같은 함수·규칙을 브라우저 localStorage 위에서 구현한다.
 * 빌드할 때 실제 repo.ts 대신 이 파일이 들어간다 (build.mjs). 서비스 로직(service.ts)과 API 라우트는 실제 코드를 그대로 쓴다.
 * 단순화: 관리 키·참여 토큰은 해시 대신 이 브라우저 안에 그대로 저장한다 (서버가 없으므로).
 */
import { HttpError } from "@/lib/http";
import { MAX_SNAPSHOTS_PER_STUDENT } from "@/lib/write/policy";
import { countWords } from "@/lib/write/text";
import type {
  AiExchange,
  AiPolicy,
  EventData,
  Review,
  RubricCriterion,
  Snapshot,
  Source,
  Stage,
  SubmissionFeedback,
  SyncInput,
  TaskDTO,
  TaskStatus,
  TrailEvent,
  VivaQuestion,
} from "@/lib/write/types";
import { isUuid, newId, newJoinCode, newSecret, nicknameKey } from "./security";

export const CLIENT_T_TOLERANCE_MS = 10_000;
export const EVENT_T_BACKLOG_MS = 60_000;
export const MAX_EVENTS_PER_STUDENT = 3_000;
export const MAX_STUDENTS_PER_TASK = 80;

// ---------- 저장 ----------
interface TaskRow extends TaskDTO {
  teacherKey: string;
}
interface StudentRow {
  id: string;
  taskId: string;
  nickname: string;
  nicknameKey: string;
  token: string;
  consentedAt: string | null;
  isSimulated: boolean;
  createdAt: string;
}
interface DocRow {
  studentId: string;
  taskId: string;
  stage: Stage;
  planText: string;
  draftText: string;
  finalText: string;
  reflection: string;
  submittedAt: string | null;
  updatedAt: string | null;
}
interface EventRow {
  id: number;
  studentId: string;
  taskId: string;
  stage: Stage;
  tMs: number;
  kind: EventData["kind"];
  data: Record<string, unknown>;
}
interface SnapRow {
  id: number;
  studentId: string;
  taskId: string;
  stage: Stage;
  tMs: number;
  text: string;
}
interface ReviewRow extends Review {
  studentId: string;
  taskId: string;
}
interface Store {
  seq: number;
  tasks: TaskRow[];
  students: StudentRow[];
  docs: DocRow[];
  events: EventRow[];
  snaps: SnapRow[];
  reviews: ReviewRow[];
}

export const STORE_KEY = "writetrail-demo:db:v1";
const empty = (): Store => ({ seq: 1, tasks: [], students: [], docs: [], events: [], snaps: [], reviews: [] });
function load(): Store {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? { ...empty(), ...(JSON.parse(raw) as Store) } : empty();
  } catch {
    return empty();
  }
}
let db: Store = load();
let saveTimer: number | null = null;
function save() {
  // 5초마다 오는 저장 요청이 많으므로 묶어서 쓴다
  if (saveTimer !== null) return;
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    flush();
  }, 300);
}
export function flush() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
  } catch {
    // 저장 공간이 가득 차면 오래된 가상 학급부터 지운다
    const demos = db.tasks.filter((t) => t.isDemo);
    if (demos.length > 1) {
      dropTask(demos[0]!.id);
      flush();
    }
  }
}
window.addEventListener("beforeunload", flush);
export function resetStore() {
  db = empty();
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {
    /* 무시 */
  }
}
export function peekTasks(): TaskDTO[] {
  return db.tasks.map(publicTask);
}
const nextId = () => db.seq++;
const nowIso = () => new Date().toISOString();
const publicTask = (t: TaskRow): TaskDTO => {
  const { teacherKey: _k, ...rest } = t;
  void _k;
  return structuredClone(rest);
};

function dropTask(taskId: string) {
  db.tasks = db.tasks.filter((t) => t.id !== taskId);
  db.students = db.students.filter((s) => s.taskId !== taskId);
  db.docs = db.docs.filter((s) => s.taskId !== taskId);
  db.events = db.events.filter((s) => s.taskId !== taskId);
  db.snaps = db.snaps.filter((s) => s.taskId !== taskId);
  db.reviews = db.reviews.filter((s) => s.taskId !== taskId);
}

// ---------- 변환 ----------
export interface StudentRecord {
  id: string;
  taskId: string;
  nickname: string;
  consented: boolean;
  isSimulated: boolean;
  createdAt: string;
}
const toStudent = (r: StudentRow): StudentRecord => ({
  id: r.id,
  taskId: r.taskId,
  nickname: r.nickname,
  consented: Boolean(r.consentedAt),
  isSimulated: r.isSimulated,
  createdAt: r.createdAt,
});

export interface DocRecord {
  stage: Stage;
  planText: string;
  draftText: string;
  finalText: string;
  reflection: string;
  submittedAt: string | null;
  updatedAt: string | null;
}
function toDoc(r: DocRow | undefined): DocRecord {
  if (!r) return { stage: 1, planText: "", draftText: "", finalText: "", reflection: "", submittedAt: null, updatedAt: null };
  return {
    stage: r.stage,
    planText: r.planText,
    draftText: r.draftText,
    finalText: r.finalText,
    reflection: r.reflection,
    submittedAt: r.submittedAt,
    updatedAt: r.updatedAt,
  };
}
const toEvent = (r: EventRow): TrailEvent => ({ tMs: r.tMs, stage: r.stage, data: structuredClone({ ...r.data, kind: r.kind }) as unknown as EventData });
const toSnapshot = (r: SnapRow): Snapshot => ({ tMs: r.tMs, stage: r.stage, text: r.text });
function toReview(r: ReviewRow | undefined): Review {
  if (!r) return { viva: null, vivaSource: null, rubricScores: {}, teacherNote: "", feedback: null, updatedAt: null };
  return structuredClone({
    viva: r.viva,
    vivaSource: r.vivaSource,
    rubricScores: r.rubricScores,
    teacherNote: r.teacherNote,
    feedback: r.feedback ?? null,
    updatedAt: r.updatedAt,
  });
}
const byT = <T extends { tMs: number; id: number }>(a: T, b: T) => a.tMs - b.tMs || a.id - b.id;

// ---------- 인증 ----------
const FORBIDDEN = "이 쓰기 평가를 관리할 권한이 없습니다. 관리 링크로 다시 접속해 주세요.";

export async function requireWriteTeacher(taskId: string, teacherKey: string | null): Promise<TaskDTO> {
  if (!isUuid(taskId) || !teacherKey || teacherKey.length > 200) throw new HttpError(403, FORBIDDEN, "forbidden");
  const row = db.tasks.find((t) => t.id === taskId);
  if (!row || row.teacherKey !== teacherKey) throw new HttpError(403, FORBIDDEN, "forbidden");
  return publicTask(row);
}

export async function requireWriteStudent(token: string | null): Promise<{ student: StudentRecord; task: TaskDTO }> {
  if (!token || token.length > 200) throw new HttpError(401, "참여 정보가 없습니다. 참여 코드를 다시 입력해 주세요.", "no_participant");
  const row = db.students.find((s) => s.token === token);
  if (!row) throw new HttpError(401, "참여 정보가 만료되었습니다. 참여 코드를 다시 입력해 주세요.", "no_participant");
  const task = db.tasks.find((t) => t.id === row.taskId);
  if (!task) throw new HttpError(401, "쓰기 평가가 삭제되었습니다.", "no_participant");
  return { student: toStudent(row), task: publicTask(task) };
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

export async function createTask(
  input: NewTask,
  opts: { isDemo?: boolean; status?: TaskStatus; currentStage?: Stage; openedAt?: Date | null } = {},
): Promise<{ task: TaskDTO; teacherKey: string }> {
  let code = "";
  for (let i = 0; i < 20 && !code; i++) {
    const c = newJoinCode();
    if (!db.tasks.some((t) => t.joinCode === c)) code = c;
  }
  if (!code) throw new HttpError(503, "참여 코드를 만들지 못했습니다. 다시 시도해 주세요.", "code_exhausted");
  // 체험판은 브라우저 저장 공간이 작다: 가상 학급은 가장 최근 2개만 남긴다
  if (opts.isDemo) {
    const demos = db.tasks.filter((t) => t.isDemo);
    for (const d of demos.slice(0, Math.max(0, demos.length - 1))) dropTask(d.id);
  }
  const teacherKey = newSecret();
  const row: TaskRow = {
    id: newId(),
    joinCode: code,
    title: input.title,
    prompt: input.prompt,
    gradeLabel: input.gradeLabel,
    minWords: input.minWords,
    maxWords: input.maxWords,
    timeLimitMin: input.timeLimitMin,
    rubric: structuredClone(input.rubric),
    policy: structuredClone(input.policy),
    status: opts.status ?? "draft",
    currentStage: opts.currentStage ?? 1,
    isDemo: Boolean(opts.isDemo),
    createdAt: nowIso(),
    openedAt: opts.openedAt ? opts.openedAt.toISOString() : null,
    closedAt: null,
    teacherKey,
  };
  db.tasks.push(row);
  save();
  return { task: publicTask(row), teacherKey };
}

export async function getTask(taskId: string): Promise<TaskDTO> {
  const row = db.tasks.find((t) => t.id === taskId);
  if (!row) throw new HttpError(404, "쓰기 평가를 찾을 수 없습니다.", "not_found");
  return publicTask(row);
}

export async function updateTask(task: TaskDTO, patch: { status?: "open" | "closed"; currentStage?: Stage }): Promise<TaskDTO> {
  const row = db.tasks.find((t) => t.id === task.id);
  if (!row) throw new HttpError(404, "쓰기 평가를 찾을 수 없습니다.", "not_found");
  if (patch.status === "open") {
    row.status = "open";
    row.openedAt = row.openedAt ?? nowIso();
    row.closedAt = null;
  } else if (patch.status === "closed") {
    if (task.status === "draft") throw new HttpError(409, "아직 시작하지 않은 쓰기 평가는 마감할 수 없습니다.", "not_started");
    row.status = "closed";
    row.closedAt = row.closedAt ?? nowIso();
  }
  if (patch.currentStage !== undefined) row.currentStage = patch.currentStage;
  save();
  return publicTask(row);
}

export async function deleteTask(taskId: string): Promise<void> {
  dropTask(taskId);
  save();
}

export function serverElapsedMs(task: Pick<TaskDTO, "openedAt">, now = Date.now()): number {
  if (!task.openedAt) return 0;
  return Math.max(0, now - new Date(task.openedAt).getTime());
}

export function clampClientT(clientT: number | undefined, serverT: number, backlogMs = CLIENT_T_TOLERANCE_MS): number {
  if (clientT === undefined || !Number.isFinite(clientT)) return serverT;
  const lo = Math.max(0, serverT - backlogMs);
  const hi = serverT + CLIENT_T_TOLERANCE_MS;
  return Math.round(Math.min(hi, Math.max(lo, clientT)));
}

// ---------- 학생 참여 ----------
export async function joinTask(code: string, nickname: string) {
  const task = db.tasks.find((t) => t.joinCode === code);
  if (!task) throw new HttpError(404, "참여 코드를 찾을 수 없습니다. 선생님 화면의 6자리 숫자를 다시 확인해 주세요.", "bad_code");
  if (task.status === "closed") throw new HttpError(403, "이 쓰기 평가는 마감되었습니다.", "task_closed");
  const mine = db.students.filter((s) => s.taskId === task.id);
  if (mine.length >= MAX_STUDENTS_PER_TASK) throw new HttpError(403, `참여 인원(최대 ${MAX_STUDENTS_PER_TASK}명)이 가득 찼습니다.`, "full");
  const key = nicknameKey(nickname);
  if (mine.some((s) => s.nicknameKey === key))
    throw new HttpError(409, "같은 이름(별명)이 이미 참여 중입니다. 번호를 붙이는 등 다른 이름을 입력해 주세요.", "nickname_taken");
  const token = newSecret();
  const id = newId();
  db.students.push({ id, taskId: task.id, nickname, nicknameKey: key, token, consentedAt: null, isSimulated: false, createdAt: nowIso() });
  db.docs.push({ studentId: id, taskId: task.id, stage: 1, planText: "", draftText: "", finalText: "", reflection: "", submittedAt: null, updatedAt: null });
  save();
  return { token, studentId: id, taskId: task.id };
}

export async function consent(studentId: string): Promise<void> {
  const s = db.students.find((x) => x.id === studentId);
  if (s && !s.consentedAt) s.consentedAt = nowIso();
  save();
}

export async function getDoc(studentId: string): Promise<DocRecord> {
  return toDoc(db.docs.find((d) => d.studentId === studentId));
}

export async function getEvents(studentId: string, taskId: string): Promise<TrailEvent[]> {
  return db.events
    .filter((e) => e.studentId === studentId && e.taskId === taskId)
    .sort(byT)
    .map(toEvent);
}
export async function getSnapshots(studentId: string, taskId: string): Promise<Snapshot[]> {
  return db.snaps
    .filter((e) => e.studentId === studentId && e.taskId === taskId)
    .sort(byT)
    .map(toSnapshot);
}
export async function countAiByStage(studentId: string): Promise<Record<"1" | "2" | "3", number>> {
  const out = { "1": 0, "2": 0, "3": 0 };
  for (const e of db.events) if (e.studentId === studentId && e.kind === "ai" && e.stage <= 3) out[String(e.stage) as "1"]++;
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

function pushEvent(studentId: string, taskId: string, stage: Stage, tMs: number, kind: EventData["kind"], data: Record<string, unknown>) {
  db.events.push({ id: nextId(), studentId, taskId, stage, tMs, kind, data });
}

export async function sync(task: TaskDTO, student: StudentRecord, input: SyncInput): Promise<{ stage: Stage; snapshotStored: boolean; eventsStored: number }> {
  const row = db.docs.find((d) => d.studentId === student.id && d.taskId === task.id);
  const doc = toDoc(row);
  requireWritable(task, student, doc);
  if (!row) throw new HttpError(404, "학생을 찾을 수 없습니다.", "not_found");
  const serverT = serverElapsedMs(task);
  const to = input.stage;
  const err = checkStageMove(doc.stage, to, task.currentStage);
  if (err) throw new HttpError(403, err, "stage_locked");

  let plan = doc.planText;
  let draft = doc.draftText;
  let final = doc.finalText;
  if (to <= 2 && input.planText !== undefined) plan = input.planText;
  if (to === 2 && input.draftText !== undefined) draft = input.draftText;
  if (to >= 3) {
    if (input.finalText !== undefined) final = input.finalText;
    else if (!final && doc.stage === 2) final = draft;
  }
  if (to !== doc.stage) pushEvent(student.id, task.id, to, serverT, "stage", { from: doc.stage, to });
  Object.assign(row, { stage: to, planText: plan, draftText: draft, finalText: final, updatedAt: nowIso() });

  const evCount = db.events.filter((e) => e.studentId === student.id).length;
  let eventsStored = 0;
  for (const ev of input.events ?? []) {
    if (ev.data.kind === "stage") continue;
    if (evCount + eventsStored >= MAX_EVENTS_PER_STUDENT) break;
    const { kind, ...data } = ev.data;
    pushEvent(student.id, task.id, to, clampClientT(ev.tMs, serverT, EVENT_T_BACKLOG_MS), kind, data);
    eventsStored++;
  }

  let snapshotStored = false;
  if (input.snapshot) {
    const mine = db.snaps.filter((s) => s.studentId === student.id);
    const last = mine[mine.length - 1];
    if (!last || last.text !== input.snapshot.text || last.stage !== to) {
      if (mine.length >= MAX_SNAPSHOTS_PER_STUDENT) thinSnapshots(student.id);
      db.snaps.push({
        id: nextId(),
        studentId: student.id,
        taskId: task.id,
        stage: to,
        tMs: clampClientT(input.snapshot.tMs, serverT),
        text: input.snapshot.text,
      });
      snapshotStored = true;
    }
  }
  save();
  return { stage: to, snapshotStored, eventsStored };
}

/** 실제 서비스와 같은 규칙: 최근 100개는 두고, 오래된 것은 같은 단계 안에서 하나 걸러 하나씩 지운다 */
function thinSnapshots(studentId: string) {
  const mine = db.snaps.filter((s) => s.studentId === studentId).sort((a, b) => a.id - b.id);
  const drop = new Set<number>();
  mine.forEach((s, i) => {
    const fromEnd = mine.length - i;
    const rn = i + 1;
    const prev = mine[i - 1];
    if (fromEnd > 100 && rn % 2 === 0 && prev && prev.stage === s.stage) drop.add(s.id);
  });
  db.snaps = db.snaps.filter((s) => !drop.has(s.id));
}

export async function submit(task: TaskDTO, student: StudentRecord, reflection: string): Promise<void> {
  const row = db.docs.find((d) => d.studentId === student.id && d.taskId === task.id);
  const doc = toDoc(row);
  requireWritable(task, student, doc);
  if (!row) throw new HttpError(404, "학생을 찾을 수 없습니다.", "not_found");
  if (task.currentStage < 4) throw new HttpError(403, "선생님이 아직 제출 단계를 열지 않았습니다.", "stage_locked");
  if (doc.stage < 3) throw new HttpError(403, "고쳐쓰기 단계를 거친 뒤 제출할 수 있습니다.", "stage_locked");
  const final = doc.finalText.trim() ? doc.finalText : doc.draftText;
  if (!final.trim()) throw new HttpError(400, "제출할 글이 없습니다.", "empty_text");
  const t = serverElapsedMs(task);
  if (doc.stage !== 4) pushEvent(student.id, task.id, 4, t, "stage", { from: doc.stage, to: 4 });
  pushEvent(student.id, task.id, 4, t, "submit", {});
  Object.assign(row, { stage: 4, finalText: final, reflection, submittedAt: nowIso(), updatedAt: nowIso() });
  save();
}

export async function addAiEvent(task: TaskDTO, studentId: string, stage: Stage, exchange: AiExchange): Promise<number> {
  const t = serverElapsedMs(task);
  pushEvent(studentId, task.id, stage, t, "ai", { exchange: structuredClone(exchange) });
  save();
  return t;
}

/** 체험판은 실제 AI 를 부르지 않는다 */
export async function countRealAiLastDay(): Promise<number> {
  return 0;
}

// ---------- 교사 조회 ----------
export interface StudentBundle {
  student: StudentRecord;
  doc: DocRecord;
}

export async function listStudents(taskId: string): Promise<StudentBundle[]> {
  return db.students
    .filter((s) => s.taskId === taskId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.nickname.localeCompare(b.nickname))
    .map((s) => ({ student: toStudent(s), doc: toDoc(db.docs.find((d) => d.studentId === s.id)) }));
}

export async function eventCounts(taskId: string): Promise<Map<string, { ai: number; away: number; paste: number; maxEventId: number; maxSnapId: number }>> {
  const out = new Map<string, { ai: number; away: number; paste: number; maxEventId: number; maxSnapId: number }>();
  const get = (id: string) => {
    let c = out.get(id);
    if (!c) out.set(id, (c = { ai: 0, away: 0, paste: 0, maxEventId: 0, maxSnapId: 0 }));
    return c;
  };
  for (const e of db.events) {
    if (e.taskId !== taskId) continue;
    const c = get(e.studentId);
    if (e.kind === "ai") c.ai++;
    if (e.kind === "away") c.away++;
    if (e.kind === "paste" || e.kind === "paste_blocked") c.paste++;
    c.maxEventId = Math.max(c.maxEventId, e.id);
  }
  for (const s of db.snaps) if (s.taskId === taskId) get(s.studentId).maxSnapId = Math.max(get(s.studentId).maxSnapId, s.id);
  return out;
}

export async function getStudentInTask(taskId: string, studentId: string): Promise<StudentBundle> {
  if (!isUuid(studentId)) throw new HttpError(404, "학생을 찾을 수 없습니다.", "not_found");
  const s = db.students.find((x) => x.id === studentId && x.taskId === taskId);
  if (!s) throw new HttpError(404, "학생을 찾을 수 없습니다.", "not_found");
  return { student: toStudent(s), doc: toDoc(db.docs.find((d) => d.studentId === s.id)) };
}

export async function getReview(taskId: string, studentId: string): Promise<Review> {
  return toReview(db.reviews.find((r) => r.studentId === studentId && r.taskId === taskId));
}
export async function getReviews(taskId: string): Promise<Map<string, Review>> {
  return new Map(db.reviews.filter((r) => r.taskId === taskId).map((r) => [r.studentId, toReview(r)]));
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
  const cur = await getReview(taskId, studentId);
  const next: ReviewRow = {
    studentId,
    taskId,
    viva: patch.viva !== undefined ? structuredClone(patch.viva) : cur.viva,
    vivaSource: patch.vivaSource !== undefined ? patch.vivaSource : patch.viva === null ? null : cur.vivaSource,
    rubricScores: structuredClone(patch.rubricScores ?? cur.rubricScores),
    teacherNote: patch.teacherNote ?? cur.teacherNote,
    feedback: patch.feedback !== undefined ? structuredClone(patch.feedback) : cur.feedback,
    updatedAt: nowIso(),
  };
  db.reviews = db.reviews.filter((r) => !(r.studentId === studentId && r.taskId === taskId));
  db.reviews.push(next);
  save();
  return getReview(taskId, studentId);
}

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
  submittedAtMs?: number | null;
  review?: Partial<Review> | null;
}

export async function insertSimulatedStudents(task: TaskDTO, sims: SimStudent[], maxT: number): Promise<void> {
  const openedAt = task.openedAt ? new Date(task.openedAt).getTime() : Date.now();
  const clampT = (t: number) => Math.max(0, Math.min(maxT, Math.round(t)));
  for (const s of sims) {
    const id = newId();
    const lastT = Math.max(0, ...s.snapshots.map((x) => clampT(x.tMs)), ...s.events.map((e) => clampT(e.tMs)));
    const submittedAt = s.submitted ? new Date(openedAt + clampT(s.submittedAtMs ?? lastT)).toISOString() : null;
    const created = new Date(openedAt).toISOString();
    db.students.push({
      id,
      taskId: task.id,
      nickname: s.nickname,
      nicknameKey: nicknameKey(s.nickname),
      token: newSecret(),
      consentedAt: created,
      isSimulated: true,
      createdAt: created,
    });
    const stage = (s.submitted ? 4 : Math.max(1, ...s.snapshots.map((x) => x.stage))) as Stage;
    db.docs.push({
      studentId: id,
      taskId: task.id,
      stage,
      planText: s.planText,
      draftText: s.draftText,
      finalText: s.finalText,
      reflection: s.reflection,
      submittedAt,
      updatedAt: new Date(openedAt + lastT).toISOString(),
    });
    for (const x of s.snapshots.slice(-MAX_SNAPSHOTS_PER_STUDENT))
      db.snaps.push({ id: nextId(), studentId: id, taskId: task.id, stage: x.stage, tMs: clampT(x.tMs), text: x.text });
    for (const e of s.events) {
      const { kind, ...rest } = e.data as EventData & Record<string, unknown>;
      let data: Record<string, unknown> = rest;
      if (kind === "ai") data = { exchange: { ...(e.data as { exchange: AiExchange }).exchange, source: "precomputed" } };
      pushEvent(id, task.id, e.stage, clampT(e.tMs), kind, structuredClone(data));
    }
    if (s.review) {
      const r = s.review;
      db.reviews.push({
        studentId: id,
        taskId: task.id,
        viva: r.viva ? structuredClone(r.viva) : null,
        vivaSource: r.viva ? "precomputed" : null,
        rubricScores: structuredClone(r.rubricScores ?? {}),
        teacherNote: r.teacherNote ?? "",
        feedback: r.feedback ? structuredClone({ ...r.feedback, source: "precomputed" as const }) : null,
        updatedAt: nowIso(),
      });
    }
  }
  save();
}
